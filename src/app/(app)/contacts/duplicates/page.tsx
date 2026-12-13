import { redirect } from "next/navigation";
import { hasRole, requireContext } from "@/lib/auth";
import { duplicateGroups } from "@/lib/duplicates";
import { date } from "@/lib/format";
import { DuplicatesList } from "./duplicates-list";

export const metadata = { title: "Contatos duplicados" };

/** Mais completo primeiro (mais negócios e histórico, depois o mais antigo): é a sugestão de qual manter. */
const weight = (c: { _count: { deals: number; activities: number; notes: number }; email: string | null; phone: string | null }) => c._count.deals * 10 + c._count.activities + c._count.notes + (c.email ? 1 : 0) + (c.phone ? 1 : 0);

export default async function DuplicatesPage() {
  const ctx = await requireContext();
  if (!hasRole(ctx, "MANAGER")) redirect("/contacts");
  const groups = await duplicateGroups(ctx.org.id);
  return (
    <DuplicatesList
      groups={groups.map((g) =>
        [...g]
          .sort((a, b) => weight(b) - weight(a))
          .map((c) => ({
            id: c.id,
            name: c.name,
            email: c.email,
            phone: c.phone ?? c.whatsapp,
            company: c.company?.name ?? null,
            created: date(c.createdAt),
            deals: c._count.deals,
            history: c._count.activities + c._count.notes,
          })),
      )}
    />
  );
}
