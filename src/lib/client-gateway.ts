import "server-only";
import { randomUUID } from "crypto";
import type { ClientCharge } from "@prisma/client";
import { db } from "./db";
import { asaas, AsaasError, BILLING_TYPE, type AsaasPayment } from "./asaas";
import { chargeTransition, validDocument, type GatewayEffect } from "./client-billing";

const day = (d: Date) => d.toISOString().slice(0, 10);
/** O gateway não emite com vencimento passado: parcela atrasada sai com vencimento hoje (a nossa data não muda). */
const dueForGateway = (d: Date) => (day(d) < day(new Date()) ? day(new Date()) : day(d));
const label = (c: { description: string; installment: number; installments: number }) => (c.installments > 1 ? `${c.description} · ${c.installment}/${c.installments}` : c.description);
const cents = (v: unknown) => Math.round(Number(v) * 100);
const link = (p: AsaasPayment) => p.invoiceUrl ?? p.bankSlipUrl ?? null;

/**
 * Depois deste tempo sem que o gateway conheça a cobrança, uma tentativa sem resposta é dada como não realizada.
 * Antes disso o pedido ainda pode estar em andamento do lado de lá, e a cobrança fica "em verificação".
 */
export const ATTEMPT_GRACE_MS = 15 * 60_000;

const REVIEW = {
  ambiguous: "Há mais de uma cobrança no Asaas para esta referência. Confira por lá e vincule a correta ou libere uma nova emissão.",
  mismatch: "A cobrança encontrada no Asaas não bate com esta (valor ou cliente). Confira por lá antes de emitir de novo.",
  partial: "O parcelamento existe no Asaas, mas esta parcela não foi encontrada nele. Confira por lá.",
  noInstallment: "O Asaas criou a cobrança sem identificar o parcelamento. Confira as parcelas por lá.",
};

/**
 * Garante o cadastro do cliente no gateway (exige CPF/CNPJ) e devolve o identificador dele.
 * Uma trava por empresa impede dois cadastros em tentativas simultâneas; antes de criar, procura um já existente.
 */
async function ensureCustomer(orgId: string) {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`gateway-customer:${orgId}`}))`;
      const org = await tx.organization.findUnique({ where: { id: orgId }, select: { name: true, clientAccount: true, memberships: { where: { role: "OWNER", active: true }, take: 1, select: { user: { select: { email: true } } } } } });
      if (!org) throw new AsaasError("Cliente não encontrado");
      const acc = org.clientAccount;
      if (acc?.gatewayCustomerId) return acc.gatewayCustomerId;
      const cpfCnpj = validDocument(acc?.document);
      if (!cpfCnpj) throw new AsaasError("Informe o CPF ou CNPJ do cliente na aba Contrato e acesso antes de emitir.");
      // um cadastro anterior pode ter sido criado sem que a resposta chegasse aqui
      const found = (await asaas.findCustomers(orgId)).data.filter((c) => !c.deleted && (c.cpfCnpj ?? "").replace(/\D/g, "") === cpfCnpj);
      if (found.length > 1) throw new AsaasError("Há mais de um cadastro deste cliente no Asaas. Unifique por lá antes de emitir.");
      const id = found[0]?.id ?? (await asaas.createCustomer({ name: org.name, cpfCnpj, email: acc?.billingEmail ?? org.memberships[0]?.user.email, externalReference: orgId })).id;
      await tx.clientAccount.upsert({ where: { orgId }, update: { gatewayCustomerId: id }, create: { orgId, gatewayCustomerId: id } });
      return id;
    },
    { timeout: 60_000, maxWait: 15_000 },
  );
}

const linked = (p: AsaasPayment) => ({ gatewayId: p.id, gatewayStatus: p.status ?? "PENDING", paymentUrl: link(p), gatewayAttemptAt: null, gatewayReview: null });
const flag = (ids: string[], reason: string) => db.clientCharge.updateMany({ where: { id: { in: ids }, gatewayId: null }, data: { gatewayReview: reason } });
const release = (ids: string[]) => db.clientCharge.updateMany({ where: { id: { in: ids }, gatewayId: null }, data: { gatewayAttemptAt: null, gatewayAttemptKey: null } });

/** Liga cada parcela à cobrança de mesmo número no parcelamento. Parcela que não voltou continua sem vínculo. */
async function linkInstallments(group: ClientCharge[], payments: AsaasPayment[]) {
  const byNumber = new Map<number, AsaasPayment>();
  for (const p of payments) if (!p.deleted && p.installmentNumber) byNumber.set(p.installmentNumber, p);
  const sorted = [...group].sort((a, b) => a.installment - b.installment);
  let done = 0;
  for (const [i, c] of sorted.entries()) {
    const p = byNumber.get(i + 1);
    if (!p) continue;
    // o gateway divide o total do jeito dele: o valor de cada parcela passa a ser o que ele cobra
    await db.clientCharge.update({ where: { id: c.id }, data: { ...linked(p), ...(p.value ? { amount: p.value } : {}) } });
    done += 1;
  }
  return done;
}

/**
 * Confere no gateway as tentativas que ficaram sem resposta (ou cuja gravação falhou) antes de qualquer nova emissão.
 * Só libera para emitir de novo quando é certo que nada foi criado; na dúvida, marca para revisão.
 */
export async function reconcilePending(orgId: string, customer: string) {
  const pending = await db.clientCharge.findMany({ where: { orgId, gatewayId: null, gatewayAttemptAt: { not: null }, gatewayReview: null }, orderBy: { installment: "asc" } });
  const out = { linked: 0, released: 0, waiting: 0, review: 0 };
  const seen = new Set<string>();
  for (const c of pending) {
    if (seen.has(c.id)) continue;
    const isGroup = c.method === "CARD" && c.installments > 1 && !!c.groupId;
    const unit = isGroup ? pending.filter((x) => x.groupId === c.groupId && x.method === "CARD") : [c];
    for (const x of unit) seen.add(x.id);
    const ids = unit.map((x) => x.id);
    const old = unit.every((x) => Date.now() - x.gatewayAttemptAt!.getTime() > ATTEMPT_GRACE_MS);

    // parcelamento já conhecido: só falta ligar as parcelas que não voltaram na primeira resposta
    const known = unit.find((x) => x.gatewayInstallmentId)?.gatewayInstallmentId;
    if (known) {
      const n = await linkInstallments(await wholeGroup(c), (await asaas.installmentPayments(known)).data);
      out.linked += n;
      const left = await db.clientCharge.count({ where: { id: { in: ids }, gatewayId: null } });
      if (left && old) out.review += (await flag(ids, REVIEW.partial)).count;
      else out.waiting += left;
      continue;
    }

    const found = (await asaas.findPayments(customer, isGroup ? c.groupId! : c.id)).data.filter((p) => !p.deleted);
    if (!found.length) {
      if (old) out.released += (await release(ids)).count;
      else out.waiting += ids.length;
      continue;
    }
    if (!isGroup) {
      const p = found[0]!;
      if (found.length > 1) out.review += (await flag(ids, REVIEW.ambiguous)).count;
      else if ((p.customer && p.customer !== customer) || (p.value != null && cents(p.value) !== cents(c.amount))) out.review += (await flag(ids, REVIEW.mismatch)).count;
      else {
        await db.clientCharge.update({ where: { id: c.id }, data: linked(p) });
        out.linked += 1;
      }
      continue;
    }
    const installments = new Set(found.map((p) => p.installment ?? ""));
    const numbers = new Set(found.map((p) => p.installmentNumber));
    if (installments.size !== 1 || installments.has("") || found.length !== c.installments || numbers.size !== found.length) {
      out.review += (await flag(ids, REVIEW.ambiguous)).count;
      continue;
    }
    await db.clientCharge.updateMany({ where: { id: { in: ids } }, data: { gatewayInstallmentId: [...installments][0]! } });
    out.linked += await linkInstallments(await wholeGroup(c), found);
  }
  return out;
}

const wholeGroup = (c: ClientCharge) => db.clientCharge.findMany({ where: { orgId: c.orgId, groupId: c.groupId, method: "CARD" }, orderBy: { installment: "asc" } });

/**
 * Registra a tentativa ANTES de chamar o gateway. Só quem consegue marcar todas as cobranças da unidade segue:
 * duas emissões simultâneas não emitem a mesma cobrança.
 */
async function claim(ids: string[]) {
  const key = randomUUID();
  const ok = await db.$transaction(async (tx) => {
    const n = await tx.clientCharge.updateMany({ where: { id: { in: ids }, status: "OPEN", gatewayId: null, gatewayAttemptAt: null, gatewayReview: null }, data: { gatewayAttemptAt: new Date(), gatewayAttemptKey: key } });
    if (n.count === ids.length) return true;
    await tx.clientCharge.updateMany({ where: { id: { in: ids }, gatewayAttemptKey: key }, data: { gatewayAttemptAt: null, gatewayAttemptKey: null } });
    return false;
  });
  return ok ? key : null;
}

/** Recusa certa do gateway: nada foi criado, a tentativa é desfeita. Resultado incerto: a marca fica, para conferir depois. */
async function failed(ids: string[], key: string, e: unknown): Promise<never> {
  if (e instanceof AsaasError && !e.uncertain) {
    await db.clientCharge.updateMany({ where: { id: { in: ids }, gatewayAttemptKey: key, gatewayId: null }, data: { gatewayAttemptAt: null, gatewayAttemptKey: null } });
    throw e;
  }
  throw new AsaasError("O Asaas não confirmou a emissão. A cobrança ficou em verificação e não será emitida de novo antes de conferir por lá.", true);
}

/**
 * Emite no gateway as cobranças em aberto do cliente que ainda não foram emitidas.
 * Cartão parcelado sai como um parcelamento só (o cliente paga uma vez e o cartão é cobrado mês a mês);
 * boleto e Pix saem uma cobrança por parcela, respeitando valores e vencimentos editados.
 */
export async function emitOpenCharges(orgId: string, only?: string) {
  const customer = await ensureCustomer(orgId);
  const reconciled = await reconcilePending(orgId, customer);
  const onlyGroup = only ? ((await db.clientCharge.findUnique({ where: { id: only }, select: { groupId: true } }))?.groupId ?? "-") : null;
  const pending = await db.clientCharge.findMany({
    where: { orgId, status: "OPEN", gatewayId: null, gatewayAttemptAt: null, gatewayReview: null, ...(only ? { OR: [{ id: only }, { groupId: onlyGroup }] } : {}) },
    orderBy: [{ dueAt: "asc" }, { installment: "asc" }],
  });
  let emitted = reconciled.linked;
  const handled = new Set<string>();
  for (const c of pending) {
    if (handled.has(c.id)) continue;
    const group = c.method === "CARD" && c.installments > 1 && c.groupId ? pending.filter((x) => x.groupId === c.groupId && x.method === "CARD") : [];
    // parcelamento no cartão só quando o grupo inteiro ainda está em aberto e sem emissão
    if (group.length === c.installments && group.length > 1) {
      for (const x of group) handled.add(x.id);
      const ids = group.map((x) => x.id);
      const key = await claim(ids);
      if (!key) continue; // outra emissão está cuidando destas parcelas
      const total = group.reduce((s, x) => s + cents(x.amount), 0) / 100;
      let first: AsaasPayment;
      try {
        first = await asaas.createInstallments({ customer, billingType: "CREDIT_CARD", installmentCount: group.length, totalValue: total, dueDate: dueForGateway(group[0]!.dueAt), description: c.description, externalReference: c.groupId! });
        if (!first?.id) throw new AsaasError("resposta sem identificador", true);
      } catch (e) {
        await failed(ids, key, e);
        throw e;
      }
      // a partir daqui a cobrança existe no gateway: qualquer falha deixa a tentativa marcada para conferência
      if (!first.installment) {
        await flag(ids, REVIEW.noInstallment);
        continue;
      }
      await db.clientCharge.updateMany({ where: { id: { in: ids } }, data: { gatewayInstallmentId: first.installment } });
      let payments: AsaasPayment[] = [first];
      try {
        payments = (await asaas.installmentPayments(first.installment)).data;
      } catch {
        /* a lista falhou: liga só a parcela que voltou na resposta; as outras ficam em verificação */
      }
      emitted += await linkInstallments(group, payments.length ? payments : [first]);
      continue;
    }
    if (only && c.id !== only) continue;
    const key = await claim([c.id]);
    if (!key) continue;
    let p: AsaasPayment;
    try {
      p = await asaas.createPayment({ customer, billingType: BILLING_TYPE[c.method] ?? "BOLETO", value: Number(c.amount), dueDate: dueForGateway(c.dueAt), description: label(c), externalReference: c.id });
      if (!p?.id) throw new AsaasError("resposta sem identificador", true);
    } catch (e) {
      await failed([c.id], key, e);
      throw e;
    }
    await db.clientCharge.update({ where: { id: c.id }, data: linked(p) });
    emitted += 1;
  }
  const waiting = await db.clientCharge.count({ where: { orgId, gatewayId: null, gatewayAttemptAt: { not: null }, gatewayReview: null } });
  const review = await db.clientCharge.count({ where: { orgId, gatewayReview: { not: null } } });
  return { emitted, waiting, review, released: reconciled.released };
}

/** Leva ao gateway a edição de uma cobrança já emitida. */
export async function pushChargeEdit(gatewayId: string, c: { method: string; amount: number; dueAt: Date; description: string; installment: number; installments: number }) {
  await asaas.updatePayment(gatewayId, { billingType: BILLING_TYPE[c.method] ?? "BOLETO", value: c.amount, dueDate: dueForGateway(c.dueAt), description: label(c) });
}

/** Vincula manualmente uma cobrança em revisão a uma cobrança conferida no Asaas (mesmo cliente e mesmo valor). */
export async function linkReviewedCharge(chargeId: string, paymentId: string) {
  const c = await db.clientCharge.findUnique({ where: { id: chargeId }, include: { org: { select: { clientAccount: { select: { gatewayCustomerId: true } } } } } });
  if (!c || c.gatewayId) throw new AsaasError("Cobrança não encontrada ou já vinculada.");
  if (await db.clientCharge.findFirst({ where: { gatewayId: paymentId }, select: { id: true } })) throw new AsaasError("Essa cobrança do Asaas já está vinculada a outra parcela.");
  const p = await asaas.getPayment(paymentId);
  if (p.deleted) throw new AsaasError("Essa cobrança foi apagada no Asaas.");
  if (!p.customer || p.customer !== c.org.clientAccount?.gatewayCustomerId) throw new AsaasError("Essa cobrança do Asaas é de outro cliente.");
  if (p.value == null || cents(p.value) !== cents(c.amount)) throw new AsaasError("O valor da cobrança no Asaas é diferente do desta parcela.");
  await db.clientCharge.update({ where: { id: c.id }, data: { ...linked(p), gatewayInstallmentId: p.installment ?? c.gatewayInstallmentId } });
}

export type GatewayNotice = { id?: string; event: string; dateCreated?: string; payment: AsaasPayment };

/**
 * Aviso do gateway sobre uma cobrança. A mesma entrega (mesmo identificador de evento) é processada uma vez só;
 * avisos fora de ordem não desfazem uma situação mais recente; "confirmado" não é tratado como dinheiro recebido.
 */
export async function applyGatewayEvent(notice: GatewayNotice, effect: GatewayEffect) {
  const eventAt = typeof notice.dateCreated === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(notice.dateCreated) ? notice.dateCreated.slice(0, 19) : null;
  const payment = notice.payment;
  return db.$transaction(async (tx) => {
    // a linha fica travada até o fim: dois avisos da mesma cobrança são aplicados um depois do outro
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "ClientCharge" WHERE "gatewayId" = ${payment.id} FOR UPDATE`;
    if (rows.length !== 1) return rows.length ? "ambígua" : "ignorada";
    if (notice.id) {
      const fresh = await tx.gatewayEvent.createMany({ data: [{ id: notice.id.slice(0, 190), paymentId: payment.id, event: notice.event }], skipDuplicates: true });
      if (!fresh.count) return "repetida";
    }
    const charge = await tx.clientCharge.findUniqueOrThrow({ where: { id: rows[0]!.id } });
    const reversed = ["REFUNDED", "RECEIVED_IN_CASH_UNDONE"].includes(charge.gatewayStatus ?? "");
    const t = chargeTransition({ status: charge.status, settled: !!charge.settledAt, gatewayEventAt: charge.gatewayEventAt, reversed }, effect, eventAt);
    if (t.kind === "ignore") return "ignorada";
    const paidOn = payment.clientPaymentDate ?? payment.paymentDate;
    const when = paidOn && /^\d{4}-\d{2}-\d{2}/.test(paidOn) ? new Date(`${paidOn.slice(0, 10)}T12:00:00Z`) : new Date();
    const status = payment.status ?? notice.event.replace(/^PAYMENT_/, "");
    const stamp = eventAt ? { gatewayEventAt: eventAt } : {};
    const data =
      t.kind === "note"
        ? // situação informativa (vencida, visualizada): não sobrescreve a de uma cobrança já paga
          // nem apaga a marca de um estorno
          charge.status === "PAID" || reversed ? {} : { gatewayStatus: status }
        : t.kind === "review"
          ? { gatewayReview: t.reason }
          : t.kind === "pay"
            ? { status: "PAID", paidAt: when, settledAt: t.settle ? when : null, gatewayStatus: status, ...stamp }
            : t.kind === "settle"
              ? { settledAt: when, gatewayStatus: status, ...stamp }
              : t.kind === "reopen"
                ? { status: "OPEN", paidAt: null, settledAt: null, gatewayStatus: notice.event === "PAYMENT_REFUNDED" ? "REFUNDED" : "RECEIVED_IN_CASH_UNDONE", ...stamp }
                : { gatewayId: null, paymentUrl: null, gatewayStatus: "DELETED", gatewayAttemptAt: null, gatewayAttemptKey: null, ...stamp };
    if (Object.keys(data).length) await tx.clientCharge.update({ where: { id: charge.id }, data });
    return t.kind;
  });
}
