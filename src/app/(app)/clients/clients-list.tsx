"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, FileSignature, Plus, Users } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, PageHeader, Select, StatCard } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { createClient } from "@/actions/clients";
import { ACCOUNT_STATUS } from "@/lib/client-billing";

type Client = { id: string; name: string; isPlatform: boolean; status: string; hasAccount: boolean; plan: string | null; users: number; monthlyLabel: string | null; openLabel: string | null; overdueLabel: string | null; overdueCount: number; unread: number; signed: string | null };
type Contract = { id: string; code: string; title: string; signed: string; company: string; contactName: string; contactEmail: string };

const STATUS_COLOR: Record<string, string> = { ACTIVE: "var(--ok)", PENDING: "var(--warn)", SUSPENDED: "var(--err)" };

export function ClientsList({ clients, contracts, totals }: { clients: Client[]; contracts: Contract[]; totals: { mrr: string; open: string; overdue: string; unread: number } }) {
  const [creating, setCreating] = useState<Contract | "new" | null>(null);
  return (
    <div className="w-full px-4 pb-16 pt-8 lg:px-8">
      <PageHeader
        eyebrow="Plataforma"
        title="Clientes"
        description="Empresas que usam a plataforma: contrato, valores, parcelas, acesso e solicitações. Visível só para a equipe da DRAP."
        actions={<Button onClick={() => setCreating("new")}><Plus className="size-4" /> Novo cliente</Button>}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Mensalidades ativas" value={totals.mrr} />
        <StatCard label="A receber" value={totals.open} />
        <StatCard label="Em atraso" value={totals.overdue} />
        <StatCard label="Solicitações sem resposta" value={String(totals.unread)} />
      </div>

      {contracts.length > 0 && (
        <Card className="mb-4 p-5">
          <CardHeader icon={<FileSignature />} title="Contratos assinados aguardando cadastro" description="Assinados nesta empresa e ainda sem cliente criado na plataforma." />
          <ul className="divide-y divide-line">
            {contracts.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.code} · {c.title}</p>
                  <p className="truncate text-xs text-muted">{[c.company, c.contactName, c.signed && `assinado em ${c.signed}`].filter(Boolean).join(" · ")}</p>
                </div>
                <Button size="sm" variant="soft" onClick={() => setCreating(c)}>Criar acesso do cliente</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-5">
        <CardHeader icon={<Users />} title={`Clientes · ${clients.length}`} />
        {clients.length ? (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase text-muted">
                  <th className="py-2 pr-4 font-medium">Empresa</th>
                  <th className="py-2 pr-4 font-medium">Acesso</th>
                  <th className="py-2 pr-4 font-medium">Plano</th>
                  <th className="py-2 pr-4 font-medium">Mensalidade</th>
                  <th className="py-2 pr-4 font-medium">A receber</th>
                  <th className="py-2 pr-4 font-medium">Em atraso</th>
                  <th className="py-2 pr-4 font-medium">Usuários</th>
                  <th className="py-2 font-medium"><span className="sr-only">Abrir</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4">
                      <Link href={`/clients/${c.id}`} className="font-medium hover:underline">{c.name}</Link>
                      {c.isPlatform && <span className="ml-2 text-xs text-muted">(esta empresa)</span>}
                      {c.unread > 0 && <Badge className="ml-2" color="var(--warn)" dot>{c.unread} sem resposta</Badge>}
                      <p className="text-xs text-muted">{c.signed ? `Contrato assinado em ${c.signed}` : c.hasAccount ? "Sem data de contrato" : "Sem dados comerciais"}</p>
                    </td>
                    <td className="py-2.5 pr-4"><Badge color={STATUS_COLOR[c.status]} dot>{ACCOUNT_STATUS[c.status] ?? c.status}</Badge></td>
                    <td className="py-2.5 pr-4 text-muted">{c.plan ?? "—"}</td>
                    <td className="py-2.5 pr-4">{c.monthlyLabel ?? "—"}</td>
                    <td className="py-2.5 pr-4">{c.openLabel ?? "—"}</td>
                    <td className="py-2.5 pr-4">{c.overdueLabel ? <span className="text-err">{c.overdueLabel} · {c.overdueCount}</span> : "—"}</td>
                    <td className="py-2.5 pr-4">{c.users}</td>
                    <td className="py-2.5 text-right">
                      <Link href={`/clients/${c.id}`} aria-label={`Abrir ${c.name}`} className="inline-flex rounded p-1 text-muted hover:bg-surface-2 hover:text-fg"><ArrowRight className="size-4" /></Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Users />} title="Nenhum cliente ainda" description="Cadastre o primeiro cliente depois do contrato assinado." />
        )}
      </Card>

      <Modal open={!!creating} onClose={() => setCreating(null)} title="Novo cliente">
        {creating && <NewClient contract={creating === "new" ? null : creating} onDone={() => setCreating(null)} />}
      </Modal>
    </div>
  );
}

function NewClient({ contract, onDone }: { contract: Contract | null; onDone: () => void }) {
  const { run, pending } = useAction();
  const [link, setLink] = useState<string | null>(null);
  if (link)
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium">Cliente criado. Envie este link ao responsável para ele criar a senha:</p>
        <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Link de primeiro acesso" />
        <p className="text-xs text-muted">O link vale por 60 minutos e só pode ser usado uma vez. Depois disso, gere outro em Ajustes → Usuários, dentro da empresa do cliente.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigator.clipboard.writeText(link)}>Copiar link</Button>
          <Button onClick={onDone}>Concluir</Button>
        </div>
      </div>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(async () => {
          const r = await createClient(fd);
          if (r.ok && r.accessLink) setLink(`${location.origin}${r.accessLink}`);
          else if (r.ok) onDone();
          return r;
        });
      }}
    >
      {contract && (
        <>
          <input type="hidden" name="contractId" value={contract.id} />
          <p className="rounded-[var(--radius-sm)] bg-surface-2 p-3 text-sm">Contrato de origem: <b>{contract.code}</b> · {contract.title}{contract.signed ? ` · assinado em ${contract.signed}` : ""}</p>
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Empresa do cliente *" className="sm:col-span-2"><Input name="company" required defaultValue={contract?.company} autoFocus /></Field>
        <Field label="Responsável *"><Input name="ownerName" required defaultValue={contract?.contactName} /></Field>
        <Field label="E-mail do responsável *"><Input name="email" type="email" required defaultValue={contract?.contactEmail} /></Field>
        <Field label="Plano"><Input name="plan" placeholder="Ex.: Profissional" /></Field>
        <Field label="Acesso">
          <Select name="status" defaultValue="ACTIVE">
            <option value="ACTIVE">Liberar agora</option>
            <option value="PENDING">Deixar aguardando liberação</option>
          </Select>
        </Field>
        <Field label="Valor de implantação (R$)"><Input name="setupValue" inputMode="decimal" placeholder="0,00" /></Field>
        <Field label="Mensalidade (R$)"><Input name="monthlyValue" inputMode="decimal" placeholder="0,00" /></Field>
        {!contract && <Field label="Contrato assinado em"><Input name="contractSignedAt" type="date" /></Field>}
        {!contract && <Field label="Identificação do contrato"><Input name="contractLabel" placeholder="Número ou título" /></Field>}
      </div>
      <p className="text-xs text-muted">As parcelas e mensalidades são lançadas na ficha do cliente, depois de criar.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button>
        <Button loading={pending}>Criar cliente</Button>
      </div>
    </form>
  );
}
