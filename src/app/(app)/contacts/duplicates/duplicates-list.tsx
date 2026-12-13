"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Merge, Users } from "lucide-react";
import { Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { mergeDuplicateContacts } from "@/actions/crm";

type C = { id: string; name: string; email: string | null; phone: string | null; company: string | null; created: string; deals: number; history: number };

export function DuplicatesList({ groups }: { groups: C[][] }) {
  return (
    <div className="w-full px-4 pb-16 pt-8 lg:px-8">
      <PageHeader
        eyebrow="Relacionamento"
        title="Contatos duplicados"
        description="Cadastros com o mesmo telefone ou e-mail. Escolha qual manter: negócios, conversas e histórico dos outros passam para ele, e os demais vão para a lixeira por 30 dias."
        actions={
          <Link href="/contacts">
            <Button variant="secondary"><ArrowLeft className="size-4" /> Contatos</Button>
          </Link>
        }
      />
      {groups.length ? (
        <div className="space-y-4">
          {groups.map((g) => (
            <Group key={g.map((c) => c.id).join("-")} contacts={g} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<Users />} title="Nenhum duplicado encontrado" description="Não há contatos com o mesmo telefone ou e-mail." />
      )}
    </div>
  );
}

function Group({ contacts }: { contacts: C[] }) {
  const { run, pending } = useAction();
  const [keep, setKeep] = useState(contacts[0]!.id);
  // por padrão todos entram na mescla; desmarque quem for outra pessoa (ex.: telefone compartilhado da empresa)
  const [out, setOut] = useState<Set<string>>(new Set());
  const merging = contacts.filter((c) => c.id !== keep && !out.has(c.id));
  const name = `manter-${contacts[0]!.id}`;
  return (
    <Card className="p-5">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase text-muted">
              <th className="py-2 pr-3 font-medium">Manter</th>
              <th className="py-2 pr-3 font-medium">Nome</th>
              <th className="py-2 pr-3 font-medium">E-mail</th>
              <th className="py-2 pr-3 font-medium">Telefone</th>
              <th className="py-2 pr-3 font-medium">Empresa</th>
              <th className="py-2 pr-3 font-medium">Negócios</th>
              <th className="py-2 pr-3 font-medium">Histórico</th>
              <th className="py-2 pr-3 font-medium">Criado em</th>
              <th className="py-2 font-medium">Mesclar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {contacts.map((c) => (
              <tr key={c.id} className={c.id === keep ? "bg-tint" : undefined}>
                <td className="py-2 pr-3">
                  <input type="radio" name={name} checked={keep === c.id} onChange={() => setKeep(c.id)} aria-label={`Manter ${c.name}`} className="accent-[var(--accent)]" />
                </td>
                <td className="py-2 pr-3 font-medium">
                  <Link href={`/contacts/${c.id}`} className="hover:underline">{c.name}</Link>
                </td>
                <td className="py-2 pr-3 text-muted">{c.email ?? "—"}</td>
                <td className="py-2 pr-3 text-muted">{c.phone ?? "—"}</td>
                <td className="py-2 pr-3 text-muted">{c.company ?? "—"}</td>
                <td className="py-2 pr-3">{c.deals}</td>
                <td className="py-2 pr-3">{c.history}</td>
                <td className="py-2 pr-3 text-muted">{c.created}</td>
                <td className="py-2">
                  {c.id === keep ? (
                    <span className="text-xs text-muted">fica</span>
                  ) : (
                    <input
                      type="checkbox"
                      checked={!out.has(c.id)}
                      onChange={(e) => setOut((s) => { const n = new Set(s); if (e.target.checked) n.delete(c.id); else n.add(c.id); return n; })}
                      aria-label={`Mesclar ${c.name}`}
                      className="accent-[var(--accent)]"
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex justify-end">
        <Button
          size="sm"
          disabled={pending || !merging.length}
          trail={<Merge className="size-3.5" />}
          onClick={() =>
            confirm(`Mesclar ${merging.length + 1} cadastros em “${contacts.find((c) => c.id === keep)!.name}”? Os outros vão para a lixeira.`) &&
            run(() => mergeDuplicateContacts(keep, merging.map((c) => c.id)))
          }
        >
          Mesclar {merging.length + 1} em um
        </Button>
      </div>
    </Card>
  );
}
