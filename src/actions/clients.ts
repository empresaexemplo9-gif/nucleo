"use server";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPassword, requireRole, requireSuperadmin } from "@/lib/auth";
import { setupOrganization } from "@/lib/defaults";
import { slugify } from "@/lib/format";
import { audit } from "@/lib/audit";
import { isSuperadminEmail } from "@/lib/superadmin";
import { createResetToken } from "@/lib/password-reset";
import { localToUtc } from "@/lib/zoned";
import { customerUpgradeTemplate } from "@/lib/module-catalog";
import { ACCOUNT_STATUS, CHARGE_KINDS, CHARGE_METHODS, MAX_INSTALLMENTS, monthlyDueDates, REQUEST_STATUS, REQUEST_TYPES, splitInstallments, validDocument } from "@/lib/client-billing";
import { asaas, AsaasError, asaasEnabled } from "@/lib/asaas";
import { emitOpenCharges, linkReviewedCharge, pushChargeEdit } from "@/lib/client-gateway";
import { dateOf, fail, moneyOf, str } from "./helpers";
import type { ActionResult } from "@/components/use-action";

const done = (message: string, id?: string): ActionResult => {
  revalidatePath("/", "layout");
  return { ok: true, message, id };
};
const noon = (day: string) => new Date(`${day}T12:00:00Z`);
/** Tentativa de emissão sem resultado conhecido, ou marcada para revisão: nada muda até conferir no Asaas. */
const gatewayHold = (c: { gatewayId: string | null; gatewayAttemptAt: Date | null; gatewayReview: string | null }) =>
  c.gatewayReview ? "Esta cobrança está marcada para revisão no Asaas. Resolva a revisão antes de alterar." : !c.gatewayId && c.gatewayAttemptAt ? "A emissão desta cobrança no Asaas está em verificação. Use Emitir para conferir antes de alterar." : null;
/** Apagar no Asaas o que já não existe lá é sucesso. */
async function deleteRemote(id: string) {
  try {
    await asaas.deletePayment(id);
  } catch (e) {
    if (!(e instanceof AsaasError && e.status === 404)) throw e;
  }
}

/* ====================================================================== */
/* Lado da DRAP (superadmin): clientes, valores, parcelas e solicitações   */
/* ====================================================================== */

/** Cadastra uma empresa cliente (depois do contrato assinado) com o primeiro usuário, já com a conta de cliente. */
export async function createClient(fd: FormData): Promise<ActionResult & { accessLink?: string }> {
  try {
    const ctx = await requireSuperadmin();
    const company = str(fd, "company");
    const ownerName = str(fd, "ownerName");
    const email = str(fd, "email")?.toLowerCase();
    if (!company || !ownerName || !email) return { ok: false, error: "Informe a empresa, o nome e o e-mail do responsável" };
    if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: "E-mail inválido" };
    if (isSuperadminEmail(email)) return { ok: false, error: "Este e-mail não pode ser usado para um cliente." };
    const status = str(fd, "status") === "PENDING" ? "PENDING" : "ACTIVE";
    // contrato assinado de origem: precisa ser da empresa em que o superadmin está (a da DRAP)
    const contractId = str(fd, "contractId");
    const contract = contractId ? await db.contract.findFirst({ where: { id: contractId, orgId: ctx.org.id, status: "SIGNED" } }) : null;
    if (contractId && !contract) return { ok: false, error: "Contrato assinado não encontrado" };
    if (contract && (await db.clientAccount.findFirst({ where: { contractId: contract.id }, select: { id: true } }))) return { ok: false, error: "Este contrato já deu origem a um cliente" };

    const base = slugify(company) || "cliente";
    let slug = base;
    for (let i = 2; await db.organization.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;
    const result = await db.$transaction(
      async (tx) => {
        const org = await tx.organization.create({ data: { name: company, slug, settings: { segment: str(fd, "segment") } } });
        // o responsável define a própria senha pelo link de acesso; até lá a conta não tem senha utilizável
        const existing = await tx.user.findUnique({ where: { email } });
        const user = existing ?? (await tx.user.create({ data: { name: ownerName, email, passwordHash: await hashPassword(randomBytes(24).toString("hex")) } }));
        await tx.membership.create({ data: { userId: user.id, orgId: org.id, role: "OWNER" } });
        await setupOrganization(tx, org.id);
        await tx.clientAccount.create({
          data: {
            orgId: org.id,
            status,
            contractId: contract?.id ?? null,
            contractLabel: contract ? `CTR-${String(contract.number).padStart(4, "0")} · ${contract.title}`.slice(0, 200) : str(fd, "contractLabel"),
            contractSignedAt: contract?.completedAt ?? dateOf(fd, "contractSignedAt"),
            plan: str(fd, "plan"),
            setupValue: moneyOf(fd, "setupValue"),
            monthlyValue: moneyOf(fd, "monthlyValue"),
          },
        });
        return { org, user, isNew: !existing };
      },
      { timeout: 30000, maxWait: 10000 },
    );
    await audit(ctx, { action: "CLIENT_CREATE", entity: "CLIENT", entityId: result.org.id, label: company, data: { status, contrato: contract?.id ?? null } });
    revalidatePath("/", "layout");
    // quem já tinha conta entra com a senha que já usa: gerar um link aqui trocaria a senha de uma conta existente
    if (!result.isNew) return { ok: true, id: result.org.id, message: `Cliente ${company} criado. ${ownerName} já tinha conta e entra com a senha atual.` };
    const token = await createResetToken(result.user.id, ctx.user.id);
    return { ok: true, id: result.org.id, message: `Cliente ${company} criado`, accessLink: `/reset/${token}` };
  } catch (e) {
    return fail(e);
  }
}

/** Dados comerciais e situação do acesso do cliente. Suspender ou deixar pendente bloqueia a entrada de toda a equipe dele. */
export async function saveClientAccount(orgId: string, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    const org = await db.organization.findUnique({ where: { id: orgId }, select: { id: true, name: true, clientAccount: { select: { status: true } } } });
    if (!org) return { ok: false, error: "Cliente não encontrado" };
    if (orgId === ctx.org.id && !ctx.visiting && str(fd, "status") !== "ACTIVE") return { ok: false, error: "Você não pode suspender a empresa em que está trabalhando." };
    const status = str(fd, "status") ?? "ACTIVE";
    if (!ACCOUNT_STATUS[status]) return { ok: false, error: "Situação inválida" };
    const rawDoc = str(fd, "document");
    const document = rawDoc ? validDocument(rawDoc) : null;
    if (rawDoc && !document) return { ok: false, error: "CPF ou CNPJ inválido" };
    const billingEmail = str(fd, "billingEmail")?.toLowerCase() ?? null;
    if (billingEmail && !/^\S+@\S+\.\S+$/.test(billingEmail)) return { ok: false, error: "E-mail de cobrança inválido" };
    const data = {
      status,
      document,
      billingEmail,
      plan: str(fd, "plan"),
      setupValue: moneyOf(fd, "setupValue"),
      monthlyValue: moneyOf(fd, "monthlyValue"),
      contractLabel: str(fd, "contractLabel"),
      contractSignedAt: dateOf(fd, "contractSignedAt"),
      notes: str(fd, "notes")?.slice(0, 4000) ?? null,
    };
    const saved = await db.clientAccount.upsert({ where: { orgId }, update: data, create: { ...data, orgId } });
    // cliente já cadastrado no gateway: o documento e o e-mail novos valem para as próximas cobranças
    if (saved.gatewayCustomerId && document && asaasEnabled()) await asaas.updateCustomer(saved.gatewayCustomerId, { name: org.name, cpfCnpj: document, email: billingEmail });
    const before = org.clientAccount?.status ?? "ACTIVE";
    if (before !== status) await audit(ctx, { action: "CLIENT_STATUS", entity: "CLIENT", entityId: orgId, label: org.name, data: { de: before, para: status } });
    return done(before !== status ? `Acesso de ${org.name}: ${ACCOUNT_STATUS[status]!.toLowerCase()}` : "Dados do cliente salvos");
  } catch (e) {
    return fail(e);
  }
}

/**
 * Lança cobranças: um valor dividido em parcelas (boleto, cartão ou Pix) ou N mensalidades de mesmo valor.
 * Depois de lançadas, cada parcela pode ser editada, baixada ou cancelada individualmente.
 */
export async function generateCharges(orgId: string, fd: FormData): Promise<ActionResult> {
  try {
    await requireSuperadmin();
    if (!(await db.organization.findUnique({ where: { id: orgId }, select: { id: true } }))) return { ok: false, error: "Cliente não encontrado" };
    const kind = str(fd, "kind") ?? "OTHER";
    const method = str(fd, "method") ?? "BOLETO";
    if (!CHARGE_KINDS[kind] || !CHARGE_METHODS[method]) return { ok: false, error: "Tipo ou forma de pagamento inválidos" };
    const description = str(fd, "description")?.slice(0, 160) || CHARGE_KINDS[kind]!;
    const count = Math.floor(Number(str(fd, "installments") ?? "1"));
    const max = kind === "MONTHLY" ? 36 : MAX_INSTALLMENTS[method]!;
    if (!Number.isFinite(count) || count < 1 || count > max) return { ok: false, error: `Informe de 1 a ${max} ${kind === "MONTHLY" ? "mensalidades" : `parcelas para ${CHARGE_METHODS[method]!.toLowerCase()}`}` };
    const value = moneyOf(fd, "amount");
    if (!(value > 0) || value > 100_000_000) return { ok: false, error: "Informe um valor maior que zero" };
    const first = str(fd, "firstDue");
    const dues = first ? monthlyDueDates(first, count) : [];
    if (dues.length !== count) return { ok: false, error: "Informe a data do primeiro vencimento" };
    // mensalidade: o valor informado é o de cada mês; nos demais, é o total a dividir
    const amounts = kind === "MONTHLY" ? Array.from({ length: count }, () => Math.round(value * 100) / 100) : splitInstallments(value, count);
    const groupId = randomBytes(8).toString("hex");
    const paymentUrl = str(fd, "paymentUrl");
    if (paymentUrl && !/^https:\/\//i.test(paymentUrl)) return { ok: false, error: "O link de pagamento deve começar com https://" };
    await db.clientCharge.createMany({
      data: amounts.map((amount, i) => ({ orgId, kind, description, method, installment: i + 1, installments: count, amount, dueAt: noon(dues[i]!), groupId, paymentUrl: count === 1 ? paymentUrl : null })),
    });
    return done(count === 1 ? "Cobrança lançada" : `${count} ${kind === "MONTHLY" ? "mensalidades lançadas" : "parcelas lançadas"}`);
  } catch (e) {
    return fail(e);
  }
}

/** Edita uma parcela: valor, vencimento, forma, descrição e link de pagamento. */
export async function saveCharge(id: string, fd: FormData): Promise<ActionResult> {
  try {
    await requireSuperadmin();
    const c = await db.clientCharge.findUnique({ where: { id } });
    if (!c) return { ok: false, error: "Cobrança não encontrada" };
    const amount = moneyOf(fd, "amount");
    const due = str(fd, "dueAt");
    const method = str(fd, "method") ?? c.method;
    const paymentUrl = str(fd, "paymentUrl");
    if (!(amount > 0)) return { ok: false, error: "Informe um valor maior que zero" };
    if (!due || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { ok: false, error: "Informe o vencimento" };
    if (!CHARGE_METHODS[method]) return { ok: false, error: "Forma de pagamento inválida" };
    if (paymentUrl && !/^https:\/\//i.test(paymentUrl)) return { ok: false, error: "O link de pagamento deve começar com https://" };
    const description = str(fd, "description")?.slice(0, 160) || c.description;
    const hold = gatewayHold(c);
    if (hold) return { ok: false, error: hold };
    if (c.gatewayId) {
      if (c.status !== "OPEN") return { ok: false, error: "Só cobranças em aberto podem ser alteradas depois de emitidas." };
      if (method !== c.method) return { ok: false, error: "Para trocar a forma de pagamento de uma cobrança emitida, cancele e lance outra." };
      // primeiro o gateway: se ele recusar, nada muda aqui
      await pushChargeEdit(c.gatewayId, { method, amount, dueAt: noon(due), description, installment: c.installment, installments: c.installments });
    }
    // o link de uma cobrança emitida é o do gateway
    await db.clientCharge.update({ where: { id }, data: { amount, dueAt: noon(due), method, description, ...(c.gatewayId ? {} : { paymentUrl }) } });
    return done("Cobrança atualizada");
  } catch (e) {
    return fail(e);
  }
}

/** Dá baixa, reabre ou cancela uma parcela. */
export async function setChargeStatus(id: string, status: "PAID" | "OPEN" | "CANCELED", paidOn?: string): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    const c = await db.clientCharge.findUnique({ where: { id }, include: { org: { select: { name: true } } } });
    if (!c) return { ok: false, error: "Cobrança não encontrada" };
    if (!["PAID", "OPEN", "CANCELED"].includes(status)) return { ok: false, error: "Situação inválida" };
    const paidAt = status === "PAID" ? (paidOn && /^\d{4}-\d{2}-\d{2}$/.test(paidOn) ? noon(paidOn) : new Date()) : null;
    const hold = gatewayHold(c);
    if (hold) return { ok: false, error: hold };
    let unlink = {};
    if (c.gatewayId) {
      if (c.status === "PAID" && status !== "PAID") return { ok: false, error: "Esta cobrança foi paga pelo Asaas. Para desfazer, estorne por lá: a situação volta sozinha." };
      // baixa manual (recebeu por fora) e cancelamento também valem no gateway, para o cliente não pagar em dobro
      if (status === "PAID" && c.status !== "PAID") await asaas.receiveInCash(c.gatewayId, { paymentDate: paidAt!.toISOString().slice(0, 10), value: Number(c.amount) });
      if (status === "CANCELED" && c.status === "OPEN") {
        await deleteRemote(c.gatewayId);
        unlink = { gatewayId: null, gatewayStatus: "DELETED", paymentUrl: null };
      }
    }
    // baixa feita aqui é dinheiro recebido por fora: já conta como liquidado
    await db.clientCharge.update({ where: { id }, data: { status, paidAt, settledAt: paidAt, ...unlink } });
    await audit(ctx, { action: "CLIENT_CHARGE", entity: "CLIENT", entityId: c.orgId, label: `${c.org.name} · ${c.description} ${c.installment}/${c.installments}`, data: { de: c.status, para: status, valor: Number(c.amount) } });
    return done(status === "PAID" ? "Pagamento registrado" : status === "CANCELED" ? "Cobrança cancelada" : "Cobrança reaberta");
  } catch (e) {
    return fail(e);
  }
}

/** Exclui uma cobrança lançada por engano (paga não pode ser excluída: reabra antes). */
export async function deleteCharge(id: string): Promise<ActionResult> {
  try {
    await requireSuperadmin();
    const c = await db.clientCharge.findUnique({ where: { id } });
    if (!c) return { ok: false, error: "Cobrança não encontrada" };
    if (c.status === "PAID") return { ok: false, error: "Cobrança paga não pode ser excluída. Reabra antes, se foi lançada por engano." };
    const hold = gatewayHold(c);
    if (hold) return { ok: false, error: hold };
    if (c.gatewayId) await deleteRemote(c.gatewayId);
    await db.clientCharge.delete({ where: { id } });
    return done("Cobrança excluída");
  } catch (e) {
    return fail(e);
  }
}

/** Emite no Asaas (boleto, Pix ou cartão) as cobranças em aberto do cliente, ou só uma delas. */
export async function emitCharges(orgId: string, chargeId?: string): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    if (!asaasEnabled()) return { ok: false, error: "O gateway de pagamento ainda não foi configurado (ASAAS_API_KEY)." };
    const org = await db.organization.findUnique({ where: { id: orgId }, select: { name: true } });
    if (!org) return { ok: false, error: "Cliente não encontrado" };
    if (chargeId && !(await db.clientCharge.findFirst({ where: { id: chargeId, orgId }, select: { id: true } }))) return { ok: false, error: "Cobrança não encontrada" };
    const r = await emitOpenCharges(orgId, chargeId);
    const extra = [r.waiting ? `${r.waiting} em verificação` : "", r.review ? `${r.review} para revisar no Asaas` : ""].filter(Boolean).join("; ");
    if (!r.emitted) return { ok: false, error: extra ? `Nenhuma cobrança nova emitida (${extra}).` : "Não há cobrança em aberto para emitir." };
    await audit(ctx, { action: "CLIENT_CHARGE", entity: "CLIENT", entityId: orgId, label: `${org.name} · emissão no Asaas`, data: { cobrancas: r.emitted, emVerificacao: r.waiting, revisao: r.review } });
    return done(`${r.emitted === 1 ? "Cobrança emitida no Asaas" : `${r.emitted} cobranças emitidas no Asaas`}${extra ? ` · ${extra}` : ""}`);
  } catch (e) {
    revalidatePath("/", "layout"); // o que saiu antes da falha já aparece como emitido
    return fail(e);
  }
}

/**
 * Resolve uma cobrança em revisão, depois de conferir no Asaas: vincula à cobrança certa de lá (informando o
 * identificador) ou libera uma nova emissão (quando é certo que não existe cobrança válida por lá).
 */
export async function resolveGatewayReview(chargeId: string, paymentId?: string): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    const c = await db.clientCharge.findUnique({ where: { id: chargeId }, include: { org: { select: { name: true } } } });
    if (!c || (!c.gatewayReview && !(c.gatewayAttemptAt && !c.gatewayId))) return { ok: false, error: "Esta cobrança não está em revisão." };
    const pid = paymentId?.trim();
    if (c.gatewayId) {
      // cobrança já vinculada, marcada por contestação ou estorno parcial: a revisão só tira o alerta
      if (pid) return { ok: false, error: "Esta cobrança já está vinculada ao Asaas." };
      await db.clientCharge.update({ where: { id: chargeId }, data: { gatewayReview: null } });
    } else if (pid) {
      if (!/^pay_[A-Za-z0-9]+$/.test(pid)) return { ok: false, error: "Identificador de cobrança do Asaas inválido (começa com pay_)." };
      await linkReviewedCharge(chargeId, pid);
    } else {
      await db.clientCharge.update({ where: { id: chargeId }, data: { gatewayReview: null, gatewayAttemptAt: null, gatewayAttemptKey: null, gatewayInstallmentId: null } });
    }
    await audit(ctx, { action: "CLIENT_CHARGE", entity: "CLIENT", entityId: c.orgId, label: `${c.org.name} · ${c.description} ${c.installment}/${c.installments}`, data: { revisaoAsaas: pid ? `vinculada a ${pid}` : c.gatewayId ? "alerta conferido" : "liberada para nova emissão" } });
    return done(pid ? "Cobrança vinculada à do Asaas" : c.gatewayId ? "Revisão concluída" : "Liberada para nova emissão");
  } catch (e) {
    return fail(e);
  }
}

/** Resposta da DRAP a uma solicitação, com mudança opcional de situação e confirmação de horário. */
export async function answerClientRequest(id: string, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    const r = await db.clientRequest.findUnique({ where: { id }, include: { org: { select: { timezone: true } } } });
    if (!r) return { ok: false, error: "Solicitação não encontrada" };
    const body = str(fd, "body")?.slice(0, 4000);
    const status = str(fd, "status");
    if (status && !REQUEST_STATUS[status]) return { ok: false, error: "Situação inválida" };
    const when = str(fd, "scheduledAt");
    const parsed = when ? localToUtc(when, r.org.timezone) : undefined;
    if (when && !parsed) return { ok: false, error: "Data e hora inválidas" };
    // o formulário reenvia o horário já confirmado: só conta como mudança se for outro
    const scheduledAt = parsed && parsed.getTime() !== r.scheduledAt?.getTime() ? parsed : undefined;
    if (!body && !status && !scheduledAt) return { ok: false, error: "Escreva uma resposta ou mude a situação" };
    await db.$transaction(async (tx) => {
      if (body) await tx.clientRequestMessage.create({ data: { requestId: id, fromPlatform: true, authorId: ctx.user.id, authorName: ctx.user.name, body } });
      await tx.clientRequest.update({
        where: { id },
        data: {
          status: status ?? (scheduledAt ? "SCHEDULED" : body && r.status === "OPEN" ? "ANSWERED" : r.status),
          ...(scheduledAt ? { scheduledAt } : {}),
          unreadPlatform: false,
          ...(body || scheduledAt || status ? { unreadClient: true, lastMessageAt: new Date() } : {}),
        },
      });
    });
    return done("Resposta enviada ao cliente");
  } catch (e) {
    return fail(e);
  }
}

/** A DRAP abriu a solicitação: deixa de constar como não lida. */
export async function markRequestSeen(id: string): Promise<ActionResult> {
  try {
    await requireSuperadmin();
    await db.clientRequest.updateMany({ where: { id }, data: { unreadPlatform: false } });
    return done("");
  } catch (e) {
    return fail(e);
  }
}

/* ====================================================================== */
/* Lado do cliente: administradores da própria empresa falam com a DRAP    */
/* ====================================================================== */

/** Nova solicitação do cliente: mensagem, reunião, suporte, upgrade de módulo ou módulo personalizado. */
export async function createClientRequest(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const type = str(fd, "type") ?? "MESSAGE";
    if (!REQUEST_TYPES[type]) return { ok: false, error: "Tipo de solicitação inválido" };
    const body = str(fd, "body")?.slice(0, 4000);
    if (!body) return { ok: false, error: "Descreva o que você precisa" };
    let subject = str(fd, "subject")?.slice(0, 160);
    let moduleKey: string | null = null;
    if (type === "UPGRADE") {
      const tpl = customerUpgradeTemplate(str(fd, "moduleKey") ?? undefined);
      if (!tpl) return { ok: false, error: "Módulo indisponível para pedido direto. Fale com a DRAP para avaliação." };
      if (await db.customModule.findFirst({ where: { orgId: ctx.org.id, templateKey: tpl.key }, select: { id: true } })) return { ok: false, error: `O módulo ${tpl.name} já está instalado` };
      moduleKey = tpl.key;
      subject = `Upgrade: ${tpl.name}`;
    }
    const when = str(fd, "preferredAt");
    const preferredAt = type === "MEETING" && when ? localToUtc(when, ctx.org.timezone) : null;
    if (type === "MEETING" && !preferredAt) return { ok: false, error: "Sugira uma data e um horário para a reunião" };
    if (preferredAt && preferredAt.getTime() < Date.now()) return { ok: false, error: "Escolha um horário no futuro" };
    // limite simples contra envio em massa: 20 solicitações por dia por empresa
    if ((await db.clientRequest.count({ where: { orgId: ctx.org.id, createdAt: { gte: new Date(Date.now() - 86_400_000) } } })) >= 20) return { ok: false, error: "Muitas solicitações hoje. Use uma conversa já aberta." };
    const r = await db.clientRequest.create({
      data: {
        orgId: ctx.org.id,
        type,
        subject: subject || REQUEST_TYPES[type]!,
        preferredAt,
        moduleKey,
        createdById: ctx.user.id,
        createdByName: ctx.user.name,
        messages: { create: { fromPlatform: false, authorId: ctx.user.id, authorName: ctx.user.name, body } },
      },
    });
    return done("Enviado à DRAP. A resposta aparece aqui.", r.id);
  } catch (e) {
    return fail(e);
  }
}

/** Resposta do cliente numa solicitação da própria empresa. */
export async function replyClientRequest(id: string, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const r = await db.clientRequest.findFirst({ where: { id, orgId: ctx.org.id } });
    if (!r) return { ok: false, error: "Solicitação não encontrada" };
    if (r.status === "CANCELED") return { ok: false, error: "Esta solicitação foi cancelada" };
    const body = str(fd, "body")?.slice(0, 4000);
    if (!body) return { ok: false, error: "Escreva a mensagem" };
    await db.$transaction([
      db.clientRequestMessage.create({ data: { requestId: id, fromPlatform: false, authorId: ctx.user.id, authorName: ctx.user.name, body } }),
      db.clientRequest.update({ where: { id }, data: { status: r.status === "DONE" || r.status === "ANSWERED" ? "OPEN" : r.status, unreadPlatform: true, unreadClient: false, lastMessageAt: new Date() } }),
    ]);
    return done("Mensagem enviada");
  } catch (e) {
    return fail(e);
  }
}

/** O cliente abriu a solicitação (marca como lida) ou a cancelou. */
export async function updateMyClientRequest(id: string, action: "seen" | "cancel"): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const data = action === "cancel" ? { status: "CANCELED", unreadPlatform: true, unreadClient: false } : { unreadClient: false };
    const n = await db.clientRequest.updateMany({ where: { id, orgId: ctx.org.id, ...(action === "cancel" ? { status: { notIn: ["DONE", "CANCELED"] } } : {}) }, data });
    if (!n.count) return { ok: false, error: "Solicitação não encontrada" };
    return done(action === "cancel" ? "Solicitação cancelada" : "");
  } catch (e) {
    return fail(e);
  }
}
