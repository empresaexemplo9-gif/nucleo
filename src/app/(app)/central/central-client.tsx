"use client";
import { useState } from "react";
import { Boxes, CalendarClock, ExternalLink, LifeBuoy, MessageSquare, MessagesSquare, Receipt, Sparkles } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, PageHeader, Select, Tabs, Textarea } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { RequestThread, type ThreadMessage } from "@/components/request-thread";
import { createClientRequest, replyClientRequest, updateMyClientRequest } from "@/actions/clients";
import { CHARGE_METHODS, CHARGE_STATE, REQUEST_STATUS, REQUEST_TYPES } from "@/lib/client-billing";

type Req = { id: string; type: string; subject: string; status: string; unread: boolean; when: string; preferred: string | null; scheduled: string | null; messages: ThreadMessage[] };
type Charge = { id: string; description: string; method: string; amount: string; due: string; paid: string | null; state: string; paymentUrl: string | null };

const KINDS = [
  { type: "MESSAGE", icon: MessageSquare, title: "Enviar mensagem", text: "Fale com a equipe da DRAP." },
  { type: "MEETING", icon: CalendarClock, title: "Agendar reunião", text: "Sugira um dia e horário." },
  { type: "SUPPORT", icon: LifeBuoy, title: "Pedir suporte", text: "Dúvida ou algo que não funciona." },
  { type: "UPGRADE", icon: Boxes, title: "Upgrade de módulo", text: "Peça um módulo adicional à DRAP." },
  { type: "CUSTOM", icon: Sparkles, title: "Módulo personalizado", text: "Peça algo feito sob medida." },
] as const;

const PLACEHOLDER: Record<string, string> = {
  MESSAGE: "Escreva sua mensagem…",
  MEETING: "Sobre o que você quer conversar?",
  SUPPORT: "O que aconteceu? Em qual tela? O que você esperava que acontecesse?",
  UPGRADE: "Como você pretende usar este módulo? Quando gostaria de começar?",
  CUSTOM: "Descreva o que o módulo precisa controlar, quem vai usar e quais informações são importantes.",
};

export function CentralClient({ account, charges, modules, requests }: { account: { plan: string | null; monthly: string | null; contract: string | null; signedAt: string | null } | null; charges: Charge[]; modules: { key: string; name: string }[]; requests: Req[] }) {
  const unread = requests.filter((r) => r.unread).length;
  const [tab, setTab] = useState<"requests" | "billing">("requests");
  const [creating, setCreating] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(requests.find((r) => r.unread)?.id ?? null);
  const { run, pending } = useAction();
  return (
    <div className="w-full px-4 pb-16 pt-8 lg:px-8">
      <PageHeader eyebrow="DRAP" title="Central do cliente" description="Seu canal direto com a DRAP: mensagens, reuniões, suporte, upgrades e as cobranças do seu contrato." />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {KINDS.map((k) => (
          <button key={k.type} type="button" onClick={() => setCreating(k.type)} className="rounded-[var(--radius)] border border-line bg-surface p-4 text-left transition hover:border-line-strong focus-visible:outline-2">
            <k.icon className="mb-2 size-5 text-accent-text" />
            <p className="text-sm font-semibold">{k.title}</p>
            <p className="mt-0.5 text-xs text-muted">{k.text}</p>
          </button>
        ))}
      </div>
      <div className="mb-4">
        <Tabs value={tab} onChange={setTab} items={[{ value: "requests", label: `Conversas e solicitações${unread ? ` · ${unread}` : ""}` }, { value: "billing", label: "Financeiro" }]} />
      </div>

      {tab === "requests" &&
        (requests.length ? (
          <div className="space-y-3">
            {requests.map((r) => {
              const open = openId === r.id;
              const closed = r.status === "CANCELED";
              return (
                <Card key={r.id} className="p-5">
                  <button type="button" className="flex w-full flex-wrap items-center gap-2 text-left" aria-expanded={open} onClick={() => { setOpenId(open ? null : r.id); if (!open && r.unread) run(() => updateMyClientRequest(r.id, "seen")); }}>
                    <Badge>{REQUEST_TYPES[r.type]}</Badge>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.subject}</span>
                    {r.unread && <Badge color="var(--warn)" dot>resposta nova</Badge>}
                    <Badge color={r.status === "DONE" ? "var(--ok)" : r.status === "SCHEDULED" ? "var(--accent)" : undefined}>{REQUEST_STATUS[r.status]}</Badge>
                    <span className="text-xs text-muted">{r.when}</span>
                  </button>
                  {open && (
                    <div className="mt-4 space-y-4">
                      {(r.preferred || r.scheduled) && (
                        <p className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] bg-surface-2 p-3 text-sm">
                          <CalendarClock className="size-4 text-muted" />
                          {r.scheduled ? <span>Reunião confirmada para <b>{r.scheduled}</b></span> : <span>Horário sugerido: <b>{r.preferred}</b> · aguardando confirmação da DRAP</span>}
                        </p>
                      )}
                      <RequestThread messages={r.messages} side="client" />
                      {!closed && (
                        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; run(() => replyClientRequest(r.id, new FormData(form)), { onSuccess: () => form.reset() }); }}>
                          <Textarea name="body" required placeholder="Responder…" className="min-h-20" aria-label="Sua resposta" />
                          <div className="flex flex-wrap justify-end gap-2">
                            {r.status !== "DONE" && <Button type="button" variant="ghost" disabled={pending} onClick={() => confirm("Cancelar esta solicitação?") && run(() => updateMyClientRequest(r.id, "cancel"))}>Cancelar solicitação</Button>}
                            <Button loading={pending}>Enviar</Button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="p-5"><EmptyState icon={<MessagesSquare />} title="Nenhuma conversa ainda" description="Use os atalhos acima para falar com a DRAP. As respostas aparecem aqui." /></Card>
        ))}

      {tab === "billing" && (
        <div className="space-y-4">
          {account && (account.plan || account.monthly || account.contract) && (
            <Card className="flex flex-wrap gap-x-8 gap-y-2 p-5 text-sm">
              {account.plan && <p><span className="text-muted">Plano</span><br /><b>{account.plan}</b></p>}
              {account.monthly && <p><span className="text-muted">Mensalidade</span><br /><b>{account.monthly}</b></p>}
              {account.contract && <p><span className="text-muted">Contrato</span><br /><b>{account.contract}</b>{account.signedAt ? ` · assinado em ${account.signedAt}` : ""}</p>}
            </Card>
          )}
          <Card className="p-5">
            <CardHeader icon={<Receipt />} title="Cobranças" description="Parcelas e mensalidades do seu contrato com a DRAP." />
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
                      <th className="py-2 font-medium"><span className="sr-only">Pagar</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {charges.map((c) => (
                      <tr key={c.id}>
                        <td className="whitespace-nowrap py-2 pr-4">{c.due}</td>
                        <td className="py-2 pr-4">{c.description}</td>
                        <td className="py-2 pr-4 text-muted">{CHARGE_METHODS[c.method]}</td>
                        <td className="whitespace-nowrap py-2 pr-4 font-medium">{c.amount}</td>
                        <td className="py-2 pr-4"><Badge color={CHARGE_STATE[c.state]!.color} dot>{CHARGE_STATE[c.state]!.label}{c.paid ? ` em ${c.paid}` : ""}</Badge></td>
                        <td className="py-2 text-right">{c.paymentUrl && c.state !== "PAID" && <a href={c.paymentUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent-text hover:underline">Pagar <ExternalLink className="size-3.5" /></a>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={<Receipt />} title="Nenhuma cobrança" description="Quando a DRAP lançar parcelas ou mensalidades, elas aparecem aqui." />
            )}
          </Card>
        </div>
      )}

      <Modal open={!!creating} onClose={() => setCreating(null)} title={KINDS.find((k) => k.type === creating)?.title ?? ""}>
        {creating && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              run(() => createClientRequest(fd), { onSuccess: (r) => { setCreating(null); setTab("requests"); if (r.id) setOpenId(r.id); } });
            }}
          >
            <input type="hidden" name="type" value={creating} />
            {creating === "UPGRADE" ? (
              modules.length ? (
                <Field label="Módulo *"><Select name="moduleKey" required defaultValue=""><option value="" disabled>Escolha…</option>{modules.map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}</Select></Field>
              ) : (
                <p className="text-sm text-muted">Não há módulos disponíveis para pedido direto. Para avaliar outra necessidade, fale com a DRAP.</p>
              )
            ) : (
              <Field label="Assunto"><Input name="subject" maxLength={160} placeholder={creating === "CUSTOM" ? "Nome do módulo que você imagina" : "Em poucas palavras"} /></Field>
            )}
            {creating === "UPGRADE" && modules.length > 0 && <p className="text-sm text-muted">O pedido não instala o módulo nem gera cobrança.</p>}
            {creating === "MEETING" && <Field label="Data e horário sugeridos *"><Input name="preferredAt" type="datetime-local" required /></Field>}
            <Field label={creating === "MESSAGE" ? "Mensagem *" : "Detalhes *"}><Textarea name="body" required maxLength={4000} className="min-h-28" placeholder={PLACEHOLDER[creating]} /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setCreating(null)}>Cancelar</Button>
              <Button loading={pending} disabled={creating === "UPGRADE" && !modules.length}>Enviar à DRAP</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
