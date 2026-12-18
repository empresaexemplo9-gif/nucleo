"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CalendarClock, Check, ExternalLink, Send, MessagesSquare, Pencil, Receipt, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, PageHeader, Select, StatCard, Tabs, Textarea } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { RequestThread, type ThreadMessage } from "@/components/request-thread";
import { answerClientRequest, deleteCharge, emitCharges, generateCharges, resolveGatewayReview, markRequestSeen, saveCharge, saveClientAccount, setChargeStatus } from "@/actions/clients";
import { ACCOUNT_STATUS, CHARGE_KINDS, CHARGE_METHODS, CHARGE_STATE, MAX_INSTALLMENTS, REQUEST_STATUS, REQUEST_TYPES, splitInstallments } from "@/lib/client-billing";

type Charge = { id: string; kind: string; description: string; method: string; installment: number; installments: number; amount: number; amountLabel: string; due: string; dueLabel: string; paidLabel: string | null; state: string; paymentUrl: string; emitted: boolean; settled: boolean; hold: "review" | "pending" | null; review: string };
type Gateway = { enabled: boolean; sandbox: boolean };
type Req = { id: string; type: string; subject: string; status: string; unread: boolean; by: string; when: string; preferred: string | null; scheduled: string | null; scheduledInput: string; module: string | null; messages: ThreadMessage[] };
type Account = { status: string; plan: string; setupValue: string; monthlyValue: string; contractLabel: string; contractSignedAt: string; notes: string; document: string; billingEmail: string };

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function ClientAdmin({ org, account, gateway, users, totals, charges, requests }: { gateway: Gateway; org: { id: string; name: string; isPlatform: boolean; since: string; timezone: string; todayInTz: string }; account: Account; users: { name: string; email: string; role: string }[]; totals: { open: string; overdue: string; paid: string; confirmed: string; hasConfirmed: boolean }; charges: Charge[]; requests: Req[] }) {
  const unread = requests.filter((r) => r.unread).length;
  const [tab, setTab] = useState<"billing" | "requests" | "access">(unread ? "requests" : "billing");
  return (
    <div className="w-full px-4 pb-16 pt-8 lg:px-8">
      <PageHeader
        eyebrow="Plataforma · Cliente"
        title={org.name}
        description={`Na plataforma desde ${org.since}${account.plan ? ` · plano ${account.plan}` : ""}`}
        actions={<Link href="/clients"><Button variant="secondary"><ArrowLeft className="size-4" /> Clientes</Button></Link>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ value: "billing", label: "Valores e parcelas" }, { value: "requests", label: `Solicitações${unread ? ` · ${unread}` : ""}` }, { value: "access", label: "Contrato e acesso" }]} />
        <Badge color={account.status === "ACTIVE" ? "var(--ok)" : account.status === "PENDING" ? "var(--warn)" : "var(--err)"} dot>{ACCOUNT_STATUS[account.status]}</Badge>
      </div>
      {tab === "billing" && <Billing orgId={org.id} totals={totals} charges={charges} today={org.todayInTz} gateway={gateway} hasDocument={!!account.document} />}
      {tab === "requests" && <Requests requests={requests} />}
      {tab === "access" && <Access org={org} account={account} users={users} />}
    </div>
  );
}

/* ------------------------------ Valores e parcelas ------------------------------ */

function Billing({ orgId, totals, charges, today, gateway, hasDocument }: { gateway: Gateway; hasDocument: boolean; orgId: string; totals: { open: string; overdue: string; paid: string; confirmed: string; hasConfirmed: boolean }; charges: Charge[]; today: string }) {
  const { run, pending } = useAction();
  const [editing, setEditing] = useState<Charge | null>(null);
  const [kind, setKind] = useState("SETUP");
  const [method, setMethod] = useState("BOLETO");
  const [amount, setAmount] = useState("");
  const [count, setCount] = useState("1");
  const pendingEmit = charges.filter((c) => !c.emitted && !c.hold && (c.state === "OPEN" || c.state === "OVERDUE")).length;
  const held = charges.filter((c) => c.hold === "pending" && (c.state === "OPEN" || c.state === "OVERDUE")).length;
  const resolve = (c: Charge) => {
    if (c.emitted) return confirm(`${c.review}\n\nJá conferiu no Asaas? O alerta será retirado.`) && run(() => resolveGatewayReview(c.id));
    const id = prompt(`${c.review || "A emissão ficou sem confirmação."}\n\nConfira no Asaas. Se a cobrança existe por lá, cole o identificador (pay_…) para vincular.\nSe NÃO existe, deixe em branco para liberar uma nova emissão.`);
    if (id === null) return;
    if (!id.trim() && !confirm("Confirma que não existe cobrança válida no Asaas para esta parcela? Uma nova poderá ser emitida.")) return;
    run(() => resolveGatewayReview(c.id, id.trim() || undefined));
  };
  const monthly = kind === "MONTHLY";
  const max = monthly ? 36 : MAX_INSTALLMENTS[method]!;
  const value = Number(amount.replace(/\./g, "").replace(",", ".")) || 0;
  const n = Math.min(max, Math.max(1, Number(count) || 1));
  const preview = value > 0 ? (monthly ? `${n} mensalidade(s) de ${brl(value)} · total ${brl(value * n)}` : n === 1 ? `1 cobrança de ${brl(value)}` : `${n}x: ${[...new Set(splitInstallments(value, n))].map(brl).join(" e a última de ")}`) : "";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="A receber" value={totals.open} />
        <StatCard label="Em atraso" value={totals.overdue} />
        <StatCard label="Recebido" value={totals.paid} sub={totals.hasConfirmed ? `+ ${totals.confirmed} pago, a liquidar` : undefined} />
      </div>
      <Card className="p-5">
        <CardHeader icon={<Receipt />} title="Lançar cobrança" description="Divida um valor em parcelas no boleto, no cartão ou no Pix, ou lance várias mensalidades de uma vez. Cada parcela pode ser ajustada depois." />
        <form
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            run(() => generateCharges(orgId, new FormData(form)), { onSuccess: () => { setAmount(""); form.reset(); setKind("SETUP"); setMethod("BOLETO"); setCount("1"); } });
          }}
        >
          <Field label="Tipo">
            <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(CHARGE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </Field>
          <Field label="Forma de pagamento">
            <Select name="method" value={method} onChange={(e) => setMethod(e.target.value)}>{Object.entries(CHARGE_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </Field>
          <Field label={monthly ? "Valor de cada mensalidade (R$) *" : "Valor total (R$) *"}><Input name="amount" inputMode="decimal" required placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label={monthly ? "Quantos meses *" : "Parcelas *"} hint={`até ${max}`}><Input name="installments" type="number" min={1} max={max} required value={count} onChange={(e) => setCount(e.target.value)} /></Field>
          <Field label="Primeiro vencimento *"><Input name="firstDue" type="date" required defaultValue={today} /></Field>
          <Field label="Descrição" className="xl:col-span-2"><Input name="description" placeholder={CHARGE_KINDS[kind]} maxLength={160} /></Field>
          {n === 1 && <Field label="Link de pagamento"><Input name="paymentUrl" type="url" placeholder="https://…" /></Field>}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 xl:col-span-4">
            <p className="text-sm text-muted" aria-live="polite">{preview}</p>
            <Button loading={pending}>Lançar</Button>
          </div>
        </form>
      </Card>
      <Card className="p-5">
        <CardHeader
          icon={<Receipt />}
          title={`Cobranças · ${charges.length}`}
          description={
            !gateway.enabled
              ? "Asaas não configurado: o controle é manual (cole o link de pagamento e dê baixa por aqui)."
              : !hasDocument
                ? "Para emitir no Asaas, informe o CPF ou CNPJ do cliente na aba Contrato e acesso."
                : `Asaas conectado${gateway.sandbox ? " em ambiente de testes" : ""}: emita boleto, Pix ou cartão e a baixa chega sozinha quando o cliente paga.`
          }
          action={gateway.enabled && pendingEmit + held > 0 ? <Button size="sm" disabled={pending || !hasDocument} onClick={() => run(() => emitCharges(orgId))}><Send className="size-3.5" /> {pendingEmit ? `Emitir ${pendingEmit} no Asaas` : `Conferir ${held} no Asaas`}</Button> : undefined}
        />
        {charges.length ? (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase text-muted">
                  <th className="py-2 pr-4 font-medium">Vencimento</th>
                  <th className="py-2 pr-4 font-medium">Descrição</th>
                  <th className="py-2 pr-4 font-medium">Forma</th>
                  <th className="py-2 pr-4 font-medium">Valor</th>
                  <th className="py-2 pr-4 font-medium">Situação</th>
                  <th className="py-2 font-medium"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {charges.map((c) => (
                  <tr key={c.id} className={c.state === "CANCELED" ? "opacity-60" : undefined}>
                    <td className="whitespace-nowrap py-2 pr-4">{c.dueLabel}</td>
                    <td className="py-2 pr-4">
                      {c.description}{c.installments > 1 ? ` · ${c.installment}/${c.installments}` : ""}
                      <span className="ml-2 text-xs text-muted">{CHARGE_KINDS[c.kind]}</span>
                      {c.emitted && <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted">Asaas</span>}
                      {c.hold === "pending" && <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--warn)]" title="A emissão não foi confirmada pelo Asaas. Não será emitida de novo antes de conferir.">em verificação</span>}
                      {c.hold === "review" && <button type="button" className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--err)] underline" title={c.review} disabled={pending} onClick={() => resolve(c)}>revisar no Asaas</button>}
                      {c.paymentUrl && <a href={c.paymentUrl} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-xs text-accent-text hover:underline">link <ExternalLink className="size-3" /></a>}
                    </td>
                    <td className="py-2 pr-4 text-muted">{CHARGE_METHODS[c.method]}</td>
                    <td className="whitespace-nowrap py-2 pr-4 font-medium">{c.amountLabel}</td>
                    <td className="py-2 pr-4"><Badge color={CHARGE_STATE[c.state]!.color} dot>{CHARGE_STATE[c.state]!.label}{c.paidLabel ? ` em ${c.paidLabel}` : ""}{c.state === "PAID" && !c.settled ? " · a liquidar" : ""}</Badge></td>
                    <td className="whitespace-nowrap py-2 text-right">
                      {!c.hold && (c.state === "OPEN" || c.state === "OVERDUE") && <Button size="sm" variant="soft" disabled={pending} onClick={() => run(() => setChargeStatus(c.id, "PAID"))}><Check className="size-3.5" /> Dar baixa</Button>}
                      {(c.state === "PAID" || c.state === "CANCELED") && <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setChargeStatus(c.id, "OPEN"))}><RotateCcw className="size-3.5" /> Reabrir</Button>}
                      {gateway.enabled && hasDocument && !c.emitted && !c.hold && (c.state === "OPEN" || c.state === "OVERDUE") && <Button size="icon" variant="ghost" aria-label="Emitir no Asaas" title="Emitir no Asaas" disabled={pending} onClick={() => run(() => emitCharges(orgId, c.id))}><Send className="size-3.5" /></Button>}
                      <Button size="icon" variant="ghost" aria-label="Editar cobrança" onClick={() => setEditing(c)}><Pencil className="size-3.5" /></Button>
                      {(c.state === "OPEN" || c.state === "OVERDUE") && <Button size="icon" variant="ghost" aria-label="Cancelar cobrança" title="Cancelar" disabled={pending} onClick={() => confirm("Cancelar esta cobrança? Ela continua no histórico.") && run(() => setChargeStatus(c.id, "CANCELED"))}><X className="size-3.5" /></Button>}
                      {c.state !== "PAID" && <Button size="icon" variant="ghost" aria-label="Excluir cobrança" title="Excluir" disabled={pending} onClick={() => confirm("Excluir esta cobrança de vez?") && run(() => deleteCharge(c.id))}><Trash2 className="size-3.5" /></Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Receipt />} title="Nenhuma cobrança lançada" description="Lance a implantação parcelada ou as mensalidades acima." />
        )}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Editar cobrança">
        {editing && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); run(() => saveCharge(editing.id, fd), { onSuccess: () => setEditing(null) }); }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Descrição" className="sm:col-span-2"><Input name="description" defaultValue={editing.description} maxLength={160} /></Field>
              <Field label="Valor (R$) *"><Input name="amount" inputMode="decimal" required defaultValue={editing.amount.toFixed(2).replace(".", ",")} /></Field>
              <Field label="Vencimento *"><Input name="dueAt" type="date" required defaultValue={editing.due} /></Field>
              {editing.emitted ? (
                <p className="text-xs text-muted sm:col-span-2">Cobrança emitida no Asaas: valor, vencimento e descrição são atualizados lá também. Para trocar a forma de pagamento, cancele e lance outra.</p>
              ) : (
                <>
                  <Field label="Forma de pagamento"><Select name="method" defaultValue={editing.method}>{Object.entries(CHARGE_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
                  <Field label="Link de pagamento"><Input name="paymentUrl" type="url" defaultValue={editing.paymentUrl} placeholder="https://…" /></Field>
                </>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>
              <Button loading={pending}>Salvar</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ------------------------------ Solicitações ------------------------------ */

function Requests({ requests }: { requests: Req[] }) {
  const { run, pending } = useAction();
  const [openId, setOpenId] = useState<string | null>(requests.find((r) => r.unread)?.id ?? requests[0]?.id ?? null);
  if (!requests.length) return <Card className="p-5"><EmptyState icon={<MessagesSquare />} title="Nenhuma solicitação" description="As mensagens, pedidos de reunião, suporte e upgrade deste cliente aparecem aqui." /></Card>;
  return (
    <div className="space-y-3">
      {requests.map((r) => {
        const open = openId === r.id;
        return (
          <Card key={r.id} className="p-5">
            <button type="button" className="flex w-full flex-wrap items-center gap-2 text-left" aria-expanded={open} onClick={() => { setOpenId(open ? null : r.id); if (!open && r.unread) run(() => markRequestSeen(r.id)); }}>
              <Badge>{REQUEST_TYPES[r.type]}</Badge>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.subject}</span>
              {r.unread && <Badge color="var(--warn)" dot>nova</Badge>}
              <Badge color={r.status === "OPEN" ? "var(--warn)" : r.status === "DONE" ? "var(--ok)" : undefined}>{REQUEST_STATUS[r.status]}</Badge>
              <span className="text-xs text-muted">{r.by} · {r.when}</span>
            </button>
            {open && (
              <div className="mt-4 space-y-4">
                {(r.preferred || r.module) && (
                  <p className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] bg-surface-2 p-3 text-sm">
                    <CalendarClock className="size-4 text-muted" />
                    {r.module && <span>Módulo pedido: <b>{r.module}</b></span>}
                    {r.preferred && <span>Horário sugerido pelo cliente: <b>{r.preferred}</b></span>}
                    {r.scheduled && <span>· Confirmado para <b>{r.scheduled}</b></span>}
                  </p>
                )}
                <RequestThread messages={r.messages} side="platform" />
                <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; run(() => answerClientRequest(r.id, new FormData(form)), { onSuccess: () => form.reset() }); }}>
                  <Textarea name="body" placeholder="Responder ao cliente…" className="min-h-20" aria-label="Resposta" />
                  <div className="flex flex-wrap items-end gap-3">
                    {r.type === "MEETING" && <Field label="Confirmar reunião para"><Input name="scheduledAt" type="datetime-local" defaultValue={r.scheduledInput} /></Field>}
                    <Field label="Situação">
                      <Select name="status" defaultValue="">
                        <option value="">Manter / automática</option>
                        {Object.entries(REQUEST_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </Select>
                    </Field>
                    <Button loading={pending}>Enviar</Button>
                  </div>
                </form>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------ Contrato e acesso ------------------------------ */

function Access({ org, account, users }: { org: { id: string; name: string; isPlatform: boolean }; account: Account; users: { name: string; email: string; role: string }[] }) {
  const { run, pending } = useAction();
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
      <Card className="p-5">
        <CardHeader icon={<ShieldCheck />} title="Contrato e acesso" description="Só clientes com acesso ativo entram no sistema. Suspender bloqueia toda a equipe do cliente, sem apagar nada." />
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const st = String(fd.get("status")); if (st !== "ACTIVE" && account.status === "ACTIVE" && !confirm(`Bloquear o acesso de toda a equipe de ${org.name}?`)) return; run(() => saveClientAccount(org.id, fd)); }}>
          <Field label="Acesso do cliente">
            <Select name="status" defaultValue={account.status} disabled={org.isPlatform}>
              {Object.entries(ACCOUNT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          {org.isPlatform && <input type="hidden" name="status" value="ACTIVE" />}
          <Field label="Plano"><Input name="plan" defaultValue={account.plan} placeholder="Ex.: Profissional" /></Field>
          <Field label="Identificação do contrato"><Input name="contractLabel" defaultValue={account.contractLabel} placeholder="Número ou título" /></Field>
          <Field label="Contrato assinado em"><Input name="contractSignedAt" type="date" defaultValue={account.contractSignedAt} /></Field>
          <Field label="CPF ou CNPJ" hint="necessário para emitir boleto, Pix e cartão"><Input name="document" inputMode="numeric" defaultValue={account.document} placeholder="00.000.000/0000-00" /></Field>
          <Field label="E-mail de cobrança" hint="se vazio, usa o do responsável"><Input name="billingEmail" type="email" defaultValue={account.billingEmail} /></Field>
          <Field label="Valor de implantação (R$)"><Input name="setupValue" inputMode="decimal" defaultValue={account.setupValue ? Number(account.setupValue).toFixed(2).replace(".", ",") : ""} placeholder="0,00" /></Field>
          <Field label="Mensalidade (R$)"><Input name="monthlyValue" inputMode="decimal" defaultValue={account.monthlyValue ? Number(account.monthlyValue).toFixed(2).replace(".", ",") : ""} placeholder="0,00" /></Field>
          <Field label="Observações internas (o cliente não vê)" className="sm:col-span-2"><Textarea name="notes" defaultValue={account.notes} className="min-h-20" /></Field>
          <div className="flex justify-end sm:col-span-2"><Button loading={pending}>Salvar</Button></div>
        </form>
        {org.isPlatform && <p className="mt-2 text-xs text-muted">Esta é a empresa em que você está trabalhando; o acesso dela não pode ser suspenso por aqui.</p>}
      </Card>
      <Card className="h-fit p-5">
        <CardHeader title={`Usuários com acesso · ${users.length}`} />
        <ul className="divide-y divide-line">
          {users.map((u) => (
            <li key={u.email} className="py-2">
              <p className="text-sm font-medium">{u.name}</p>
              <p className="text-xs text-muted">{u.email} · {u.role}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Para gerenciar os usuários, entre na empresa do cliente pelo seletor de empresas e abra Ajustes → Usuários.</p>
      </Card>
    </div>
  );
}
