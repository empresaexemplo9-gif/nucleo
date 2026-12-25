import type { Prisma } from "@prisma/client";
import { getContext, requireContext, ownerScope, requireFeature } from "@/lib/auth";
import { db } from "@/lib/db";
import { CompaniesTable } from "./companies-table";

// o título da aba segue a nomenclatura escolhida pela empresa (Ajustes → Nomenclatura), como o menu e o cabeçalho
export async function generateMetadata() {
  return { title: (await getContext())?.labels.company.plural ?? "Empresas" };
}
const PAGE = 50;

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ q?: string; owner?: string; tag?: string; page?: string }> }) {
  const ctx = await requireContext();
  requireFeature(ctx, "companies");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const ci = (v: string) => ({ contains: v, mode: "insensitive" as const });
  const where: Prisma.CompanyWhereInput = {
    orgId: ctx.org.id,
    ...(sp.owner ? { ownerId: sp.owner === "me" ? ctx.user.id : sp.owner } : {}),
    // por último: a visibilidade "apenas os próprios registros" nunca é sobrescrita pelo filtro de responsável
    ...ownerScope(ctx),
    ...(sp.tag ? { tags: { has: sp.tag } } : {}),
    ...(sp.q ? { OR: [{ name: ci(sp.q) }, { document: ci(sp.q) }, { domain: ci(sp.q) }, { city: ci(sp.q) }] } : {}),
  };
  const [total, companies] = await Promise.all([
    db.company.count({ where }),
    db.company.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { _count: { select: { contacts: true, deals: { where: { status: "OPEN" } } } } },
    }),
  ]);
  return (
    <CompaniesTable
      rows={companies.map((c) => ({
        id: c.id,
        name: c.name,
        industry: c.industry,
        city: [c.city, c.state].filter(Boolean).join(" / ") || null,
        phone: c.phone,
        ownerId: c.ownerId,
        tags: c.tags,
        contacts: c._count.contacts,
        openDeals: c._count.deals,
      }))}
      total={total}
      page={page}
      pageSize={PAGE}
      filters={{ q: sp.q ?? "", owner: sp.owner ?? "", tag: sp.tag ?? "" }}
    />
  );
}
