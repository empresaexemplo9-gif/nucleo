import { clientsOverview } from "@/lib/clients";
import { date, money } from "@/lib/format";
import { superGuard } from "../settings/guard";
import { ClientsList } from "./clients-list";

export const metadata = { title: "Clientes" };

/** Clientes da plataforma: contratos assinados, valores, cobranças e solicitações. Só o superadmin (DRAP). */
export default async function ClientsPage() {
  const ctx = await superGuard();
  const { clients, pendingContracts } = await clientsOverview(ctx.org.id);
  const fmt = (v: number) => money(v, "BRL", "pt-BR");
  return (
    <ClientsList
      clients={clients.map((c) => ({ ...c, monthlyLabel: c.monthly ? fmt(c.monthly) : null, openLabel: c.open ? fmt(c.open) : null, overdueLabel: c.overdue ? fmt(c.overdue) : null, signed: c.contractSignedAt ? date(c.contractSignedAt) : null, contractSignedAt: null }))}
      contracts={pendingContracts.map((c) => ({ id: c.id, code: `CTR-${String(c.number).padStart(4, "0")}`, title: c.title, signed: c.completedAt ? date(c.completedAt) : "", company: c.company?.name ?? "", contactName: c.contact?.name ?? "", contactEmail: c.contact?.email ?? "" }))}
      totals={{ mrr: fmt(clients.filter((c) => c.status === "ACTIVE").reduce((s, c) => s + c.monthly, 0)), open: fmt(clients.reduce((s, c) => s + c.open, 0)), overdue: fmt(clients.reduce((s, c) => s + c.overdue, 0)), unread: clients.reduce((s, c) => s + c.unread, 0) }}
    />
  );
}
