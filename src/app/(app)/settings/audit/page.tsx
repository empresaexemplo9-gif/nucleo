import { ScrollText } from "lucide-react";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from "@/lib/audit";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui";
import { guard } from "../guard";

export const metadata = { title: "Auditoria" };

/** Resumo legível dos detalhes gravados (mudança de perfil, linhas exportadas…). */
function summary(data: unknown) {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.linhas === "number") return `${d.linhas} linha(s)`;
  if (d.de && d.para) {
    const a = d.de as Record<string, unknown>;
    const b = d.para as Record<string, unknown>;
    const parts = [];
    if (a.perfil !== b.perfil) parts.push(`perfil: ${String(a.perfil)} → ${String(b.perfil)}`);
    if (a.ativo !== b.ativo) parts.push(b.ativo ? "reativado" : "desativado");
    return parts.join(" · ") || null;
  }
  if (typeof d.superadmin === "boolean") return d.superadmin ? "concedido" : "retirado";
  return null;
}

export default async function AuditPage() {
  const ctx = await guard("ADMIN");
  const logs = await db.auditLog.findMany({ where: { orgId: ctx.org.id }, orderBy: { createdAt: "desc" }, take: 300 });
  return (
    <Card className="p-5">
      <CardHeader icon={<ScrollText />} title="Auditoria" description="Exclusões, restaurações, exportações e mudanças de acesso. Mostra os 300 registros mais recentes." />
      {logs.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase text-muted">
                <th className="py-2 pr-4 font-medium">Quando</th>
                <th className="py-2 pr-4 font-medium">Quem</th>
                <th className="py-2 pr-4 font-medium">O quê</th>
                <th className="py-2 pr-4 font-medium">Registro</th>
                <th className="py-2 font-medium">Detalhe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap py-2 pr-4 text-muted">{dateTime(l.createdAt)}</td>
                  <td className="py-2 pr-4">{l.userName ?? "—"}</td>
                  <td className="py-2 pr-4">
                    <Badge color={l.action === "DELETE" || l.action === "PURGE" ? "var(--err)" : l.action === "RESTORE" ? "var(--ok)" : undefined}>{AUDIT_ACTIONS[l.action] ?? l.action}</Badge>
                  </td>
                  <td className="py-2 pr-4">
                    <span className="text-muted">{AUDIT_ENTITIES[l.entity] ?? l.entity}</span>
                    {l.label ? ` · ${l.label}` : ""}
                  </td>
                  <td className="py-2 text-muted">{summary(l.data) ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={<ScrollText />} title="Nada registrado ainda" description="As próximas exclusões, exportações e mudanças de acesso aparecem aqui." />
      )}
    </Card>
  );
}
