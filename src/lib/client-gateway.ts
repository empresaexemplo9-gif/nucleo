import "server-only";
import { db } from "./db";
import { asaas, AsaasError, BILLING_TYPE, type AsaasPayment } from "./asaas";
import { validDocument } from "./client-billing";

const day = (d: Date) => d.toISOString().slice(0, 10);
/** O gateway não emite com vencimento passado: parcela atrasada sai com vencimento hoje (a nossa data não muda). */
const dueForGateway = (d: Date) => (day(d) < day(new Date()) ? day(new Date()) : day(d));
const label = (c: { description: string; installment: number; installments: number }) => (c.installments > 1 ? `${c.description} · ${c.installment}/${c.installments}` : c.description);

/** Garante o cadastro do cliente no gateway (exige CPF/CNPJ) e devolve o identificador dele. */
async function ensureCustomer(orgId: string) {
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { name: true, clientAccount: true, memberships: { where: { role: "OWNER", active: true }, take: 1, select: { user: { select: { email: true } } } } } });
  if (!org) throw new AsaasError("Cliente não encontrado");
  const acc = org.clientAccount;
  if (acc?.gatewayCustomerId) return acc.gatewayCustomerId;
  const cpfCnpj = validDocument(acc?.document);
  if (!cpfCnpj) throw new AsaasError("Informe o CPF ou CNPJ do cliente na aba Contrato e acesso antes de emitir.");
  const created = await asaas.createCustomer({ name: org.name, cpfCnpj, email: acc?.billingEmail ?? org.memberships[0]?.user.email, externalReference: orgId });
  await db.clientAccount.upsert({ where: { orgId }, update: { gatewayCustomerId: created.id }, create: { orgId, gatewayCustomerId: created.id } });
  return created.id;
}

const link = (p: AsaasPayment) => p.invoiceUrl ?? p.bankSlipUrl ?? null;

/**
 * Emite no gateway as cobranças em aberto do cliente que ainda não foram emitidas.
 * Cartão parcelado sai como um parcelamento só (o cliente paga uma vez e o cartão é cobrado mês a mês);
 * boleto e Pix saem uma cobrança por parcela, respeitando valores e vencimentos editados.
 * Cada cobrança é gravada assim que o gateway responde: se algo falhar no meio, o que já saiu não é emitido de novo.
 */
export async function emitOpenCharges(orgId: string, only?: string) {
  const pending = await db.clientCharge.findMany({ where: { orgId, status: "OPEN", gatewayId: null, ...(only ? { OR: [{ id: only }, { groupId: (await db.clientCharge.findUnique({ where: { id: only }, select: { groupId: true } }))?.groupId ?? "-" }] } : {}) }, orderBy: [{ dueAt: "asc" }, { installment: "asc" }] });
  if (!pending.length) return { emitted: 0 };
  const customer = await ensureCustomer(orgId);
  let emitted = 0;
  const handled = new Set<string>();
  for (const c of pending) {
    if (handled.has(c.id)) continue;
    const group = c.method === "CARD" && c.installments > 1 && c.groupId ? pending.filter((x) => x.groupId === c.groupId && x.method === "CARD") : [];
    // parcelamento no cartão só quando o grupo inteiro ainda está em aberto e sem emissão
    if (group.length === c.installments && group.length > 1) {
      const total = Math.round(group.reduce((s, x) => s + Number(x.amount) * 100, 0)) / 100;
      const first = await asaas.createInstallments({ customer, billingType: "CREDIT_CARD", installmentCount: group.length, totalValue: total, dueDate: dueForGateway(group[0]!.dueAt), description: c.description, externalReference: c.groupId! });
      const all = first.installment ? (await asaas.installmentPayments(first.installment)).data : [first];
      const byNumber = new Map(all.map((p) => [p.installmentNumber ?? 1, p]));
      const sorted = [...group].sort((a, b) => a.installment - b.installment);
      await db.$transaction(
        sorted.map((x, i) => {
          const p = byNumber.get(i + 1) ?? first;
          // o gateway divide o total do jeito dele: o valor de cada parcela passa a ser o que ele cobra
          return db.clientCharge.update({ where: { id: x.id }, data: { gatewayId: p.id, gatewayStatus: p.status ?? "PENDING", paymentUrl: link(p) ?? link(first), ...(p.value ? { amount: p.value } : {}) } });
        }),
      );
      for (const x of group) handled.add(x.id);
      emitted += group.length;
      continue;
    }
    if (only && c.id !== only) continue;
    const p = await asaas.createPayment({ customer, billingType: BILLING_TYPE[c.method] ?? "BOLETO", value: Number(c.amount), dueDate: dueForGateway(c.dueAt), description: label(c), externalReference: c.id });
    await db.clientCharge.update({ where: { id: c.id }, data: { gatewayId: p.id, gatewayStatus: p.status ?? "PENDING", paymentUrl: link(p) } });
    emitted += 1;
  }
  return { emitted };
}

/** Leva ao gateway a edição de uma cobrança já emitida. */
export async function pushChargeEdit(gatewayId: string, c: { method: string; amount: number; dueAt: Date; description: string; installment: number; installments: number }) {
  await asaas.updatePayment(gatewayId, { billingType: BILLING_TYPE[c.method] ?? "BOLETO", value: c.amount, dueDate: dueForGateway(c.dueAt), description: label(c) });
}

/** Aviso do gateway sobre uma cobrança: dá baixa, reabre ou solta o vínculo. Repetir o mesmo aviso não muda nada. */
export async function applyGatewayEvent(event: string, payment: AsaasPayment, effect: "paid" | "reopen" | "unlink" | "none") {
  const charge = await db.clientCharge.findFirst({ where: { gatewayId: payment.id } });
  if (!charge) return "ignorada";
  const paidOn = payment.clientPaymentDate ?? payment.paymentDate;
  const data =
    effect === "paid"
      ? charge.status === "PAID" ? {} : { status: "PAID", paidAt: paidOn && /^\d{4}-\d{2}-\d{2}/.test(paidOn) ? new Date(`${paidOn.slice(0, 10)}T12:00:00Z`) : new Date() }
      : effect === "reopen"
        ? charge.status === "PAID" ? { status: "OPEN", paidAt: null } : {}
        : effect === "unlink"
          ? { gatewayId: null, paymentUrl: null }
          : {};
  await db.clientCharge.update({ where: { id: charge.id }, data: { ...data, gatewayStatus: effect === "unlink" ? "DELETED" : (payment.status ?? event) } });
  return effect;
}
