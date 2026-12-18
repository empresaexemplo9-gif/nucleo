import { redirect } from "next/navigation";
import { hasRole, requireContext } from "@/lib/auth";
import { clientArea } from "@/lib/clients";
import { chargeState } from "@/lib/client-billing";
import { MODULE_TEMPLATES } from "@/lib/module-templates";
import { date, dateTime, dayKey, money } from "@/lib/format";
import { CentralClient } from "./central-client";

export const metadata = { title: "Central do cliente" };

/** Área do cliente: fala com a DRAP, agenda reunião, pede suporte e upgrades e acompanha as próprias cobranças. */
export default async function CentralPage() {
  const ctx = await requireContext();
  // o canal com a DRAP é dos administradores da empresa
  if (!hasRole(ctx, "ADMIN")) redirect("/");
  const d = await clientArea(ctx.org.id);
  const fmt = (v: unknown) => money(Number(v), "BRL", "pt-BR");
  const today = dayKey(new Date());
  const installed = new Set(d.installed);
  return (
    <CentralClient
      account={d.account ? { plan: d.account.plan, monthly: Number(d.account.monthlyValue) ? fmt(d.account.monthlyValue) : null, contract: d.account.contractLabel, signedAt: d.account.contractSignedAt ? date(d.account.contractSignedAt) : null } : null}
      charges={d.charges.map((c) => ({
        id: c.id,
        description: c.description + (c.installments > 1 ? ` · ${c.installment}/${c.installments}` : ""),
        method: c.method,
        amount: fmt(c.amount),
        due: date(c.dueAt),
        paid: c.paidAt ? date(c.paidAt) : null,
        state: chargeState(c, today),
        paymentUrl: c.paymentUrl,
      }))}
      modules={MODULE_TEMPLATES.filter((t) => !installed.has(t.key)).map((t) => ({ key: t.key, name: t.name }))}
      requests={d.requests.map((r) => ({
        id: r.id,
        type: r.type,
        subject: r.subject,
        status: r.status,
        unread: r.unreadClient,
        when: dateTime(r.lastMessageAt),
        preferred: r.preferredAt ? dateTime(r.preferredAt) : null,
        scheduled: r.scheduledAt ? dateTime(r.scheduledAt) : null,
        messages: r.messages.map((m) => ({ id: m.id, fromPlatform: m.fromPlatform, author: m.authorName, body: m.body, when: dateTime(m.createdAt) })),
      }))}
    />
  );
}
