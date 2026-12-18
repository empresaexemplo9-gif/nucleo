import { notFound } from "next/navigation";
import { clientDetail } from "@/lib/clients";
import { awaitingSettlement, chargeState } from "@/lib/client-billing";
import { MODULE_TEMPLATES } from "@/lib/module-templates";
import { ROLE_LABELS } from "@/lib/auth";
import { date, dateTime, dayKey, money, toDateInput } from "@/lib/format";
import { utcToLocal, zoned } from "@/lib/zoned";
import { asaasConfig } from "@/lib/asaas";
import { superGuard } from "../../settings/guard";
import { ClientAdmin } from "./client-admin";

export const metadata = { title: "Cliente" };

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await superGuard();
  const d = await clientDetail((await params).id);
  if (!d) notFound();
  const fmt = (v: unknown) => money(Number(v), "BRL", "pt-BR");
  const today = dayKey(new Date());
  const acc = d.org.clientAccount;
  const open = d.charges.filter((c) => c.status === "OPEN");
  // horários de reunião são mostrados no fuso do cliente
  const inTz = (x: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: d.org.timezone, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(x);
  return (
    <ClientAdmin
      org={{ id: d.org.id, name: d.org.name, isPlatform: d.org.id === ctx.org.id, since: date(d.org.createdAt), timezone: d.org.timezone, todayInTz: zoned(new Date(), d.org.timezone).key }}
      account={{
        status: acc?.status ?? "ACTIVE",
        plan: acc?.plan ?? "",
        setupValue: acc ? String(Number(acc.setupValue) || "") : "",
        monthlyValue: acc ? String(Number(acc.monthlyValue) || "") : "",
        contractLabel: acc?.contractLabel ?? "",
        contractSignedAt: toDateInput(acc?.contractSignedAt),
        notes: acc?.notes ?? "",
        document: acc?.document ?? "",
        billingEmail: acc?.billingEmail ?? "",
      }}
      gateway={{ enabled: !!asaasConfig(), sandbox: !!asaasConfig()?.sandbox }}
      users={d.org.memberships.map((m) => ({ name: m.user.name, email: m.user.email, role: ROLE_LABELS[m.role] }))}
      totals={{ open: fmt(open.reduce((s, c) => s + Number(c.amount), 0)), overdue: fmt(open.filter((c) => chargeState(c, today) === "OVERDUE").reduce((s, c) => s + Number(c.amount), 0)), paid: fmt(d.charges.filter((c) => c.status === "PAID" && !awaitingSettlement(c)).reduce((s, c) => s + Number(c.amount), 0)), confirmed: fmt(d.charges.filter(awaitingSettlement).reduce((s, c) => s + Number(c.amount), 0)), hasConfirmed: d.charges.some(awaitingSettlement) }}
      charges={d.charges.map((c) => ({
        id: c.id,
        kind: c.kind,
        description: c.description,
        method: c.method,
        installment: c.installment,
        installments: c.installments,
        amount: Number(c.amount),
        amountLabel: fmt(c.amount),
        due: toDateInput(c.dueAt),
        dueLabel: date(c.dueAt),
        paidLabel: c.paidAt ? date(c.paidAt) : null,
        state: chargeState(c, today),
        paymentUrl: c.paymentUrl ?? "",
        emitted: !!c.gatewayId,
        settled: !awaitingSettlement(c),
        hold: c.gatewayReview ? ("review" as const) : !c.gatewayId && c.gatewayAttemptAt ? ("pending" as const) : null,
        review: c.gatewayReview ?? "",
      }))}
      requests={d.requests.map((r) => ({
        id: r.id,
        type: r.type,
        subject: r.subject,
        status: r.status,
        unread: r.unreadPlatform,
        by: r.createdByName ?? "",
        when: dateTime(r.lastMessageAt),
        preferred: r.preferredAt ? inTz(r.preferredAt) : null,
        scheduled: r.scheduledAt ? inTz(r.scheduledAt) : null,
        scheduledInput: r.scheduledAt ? utcToLocal(r.scheduledAt, d.org.timezone) : "",
        module: r.moduleKey ? (MODULE_TEMPLATES.find((t) => t.key === r.moduleKey)?.name ?? r.moduleKey) : null,
        messages: r.messages.map((m) => ({ id: m.id, fromPlatform: m.fromPlatform, author: m.authorName, body: m.body, when: dateTime(m.createdAt) })),
      }))}
    />
  );
}
