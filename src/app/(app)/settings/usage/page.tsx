import { Activity } from "lucide-react";
import { relative } from "@/lib/format";
import { platformUsage } from "@/lib/usage";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui";
import { superGuard } from "../guard";

export const metadata = { title: "Uso das empresas" };

const tone = (pct: number | null) => (pct == null ? undefined : pct >= 60 ? "var(--ok)" : pct >= 30 ? "var(--warn)" : "var(--err)");

/** Visão da plataforma: quanto cada empresa cliente está usando o sistema. Só para o superadmin. */
export default async function UsagePage() {
  await superGuard();
  const orgs = (await platformUsage()).sort((a, b) => (a.adoption ?? -1) - (b.adoption ?? -1));
  const seats = orgs.reduce((s, o) => s + o.seats, 0);
  const active = orgs.reduce((s, o) => s + o.active7, 0);
  return (
    <Card className="p-5">
      <CardHeader
        icon={<Activity />}
        title="Uso das empresas"
        description={`Adoção = usuários que abriram o sistema nos últimos 7 dias ÷ usuários com acesso. Na plataforma: ${active} de ${seats} (${seats ? Math.round((active / seats) * 100) : 0}%). As empresas com menor adoção aparecem primeiro.`}
      />
      {orgs.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase text-muted">
                <th className="py-2 pr-4 font-medium">Empresa</th>
                <th className="py-2 pr-4 font-medium">Adoção (7 dias)</th>
                <th className="py-2 pr-4 font-medium" title="Usuários ativos em cada uma das últimas 4 semanas">4 semanas</th>
                <th className="py-2 pr-4 font-medium">Ativos em 30 dias</th>
                <th className="py-2 pr-4 font-medium">Negócios criados (7 dias)</th>
                <th className="py-2 pr-4 font-medium">WhatsApp enviados (7 dias)</th>
                <th className="py-2 font-medium">Último acesso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orgs.map((o) => (
                <tr key={o.id}>
                  <td className="py-2 pr-4 font-medium">{o.name}</td>
                  <td className="py-2 pr-4">
                    <Badge color={tone(o.adoption)} dot>
                      {o.adoption == null ? "sem usuários" : `${o.adoption}% · ${o.active7} de ${o.seats}`}
                    </Badge>
                  </td>
                  <td className="py-2 pr-4 font-mono text-xs text-muted">{o.weeks.join(" → ")}</td>
                  <td className="py-2 pr-4">{o.active30}</td>
                  <td className="py-2 pr-4">{o.deals7}</td>
                  <td className="py-2 pr-4">{o.messages7}</td>
                  <td className="py-2 text-muted">{o.lastAt ? relative(o.lastAt) : "sem registro"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={<Activity />} title="Nenhuma empresa cadastrada" />
      )}
      <p className="mt-3 text-xs text-muted">A medição começou em 17/12/2026: antes dessa data não há registro, então as semanas anteriores aparecem como zero. Visitas do superadmin não contam.</p>
    </Card>
  );
}
