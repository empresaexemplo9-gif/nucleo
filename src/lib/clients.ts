import "server-only";
import { db } from "./db";

/** Visão da DRAP sobre todos os clientes: situação, valores em aberto e solicitações sem resposta. */
export async function clientsOverview(platformOrgId: string) {
  const now = new Date();
  const [orgs, charges, unread, contracts] = await Promise.all([
    db.organization.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, createdAt: true, clientAccount: true, _count: { select: { memberships: { where: { active: true } } } } } }),
    db.clientCharge.findMany({ where: { status: "OPEN" }, select: { orgId: true, amount: true, dueAt: true } }),
    db.clientRequest.groupBy({ by: ["orgId"], where: { unreadPlatform: true }, _count: { _all: true } }),
    // contratos assinados na empresa da DRAP que ainda não viraram cliente
    db.contract.findMany({
      where: { orgId: platformOrgId, status: "SIGNED" },
      orderBy: { completedAt: "desc" },
      take: 50,
      select: { id: true, number: true, title: true, completedAt: true, company: { select: { name: true } }, contact: { select: { name: true, email: true } } },
    }),
  ]);
  const used = new Set(orgs.map((o) => o.clientAccount?.contractId).filter(Boolean));
  return {
    clients: orgs.map((o) => {
      const mine = charges.filter((c) => c.orgId === o.id);
      const overdue = mine.filter((c) => c.dueAt < now);
      return {
        id: o.id,
        name: o.name,
        isPlatform: o.id === platformOrgId,
        status: o.clientAccount?.status ?? "ACTIVE",
        hasAccount: !!o.clientAccount,
        plan: o.clientAccount?.plan ?? null,
        monthly: Number(o.clientAccount?.monthlyValue ?? 0),
        contractSignedAt: o.clientAccount?.contractSignedAt ?? null,
        users: o._count.memberships,
        open: mine.reduce((s, c) => s + Number(c.amount), 0),
        overdue: overdue.reduce((s, c) => s + Number(c.amount), 0),
        overdueCount: overdue.length,
        unread: unread.find((u) => u.orgId === o.id)?._count._all ?? 0,
      };
    }),
    pendingContracts: contracts.filter((c) => !used.has(c.id)),
  };
}

/** Tudo sobre um cliente, para a ficha da DRAP. */
export async function clientDetail(orgId: string) {
  const org = await db.organization.findUnique({
    where: { id: orgId },
    select: {
      id: true,
      name: true,
      timezone: true,
      createdAt: true,
      clientAccount: true,
      memberships: { where: { active: true }, select: { role: true, user: { select: { name: true, email: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!org) return null;
  const [charges, requests] = await Promise.all([
    db.clientCharge.findMany({ where: { orgId }, orderBy: [{ dueAt: "asc" }, { installment: "asc" }], take: 500 }),
    db.clientRequest.findMany({ where: { orgId }, orderBy: { lastMessageAt: "desc" }, take: 100, include: { messages: { orderBy: { createdAt: "asc" } } } }),
  ]);
  return { org, charges, requests };
}

/** O que o próprio cliente vê: o plano, as cobranças não canceladas e as conversas com a DRAP. */
export async function clientArea(orgId: string) {
  const [account, charges, requests, installed] = await Promise.all([
    db.clientAccount.findUnique({ where: { orgId }, select: { plan: true, monthlyValue: true, contractLabel: true, contractSignedAt: true } }),
    db.clientCharge.findMany({ where: { orgId, status: { not: "CANCELED" } }, orderBy: [{ dueAt: "asc" }, { installment: "asc" }], take: 300 }),
    db.clientRequest.findMany({ where: { orgId }, orderBy: { lastMessageAt: "desc" }, take: 100, include: { messages: { orderBy: { createdAt: "asc" } } } }),
    db.customModule.findMany({ where: { orgId }, select: { templateKey: true } }),
  ]);
  return { account, charges, requests, installed: installed.map((m) => m.templateKey).filter((k): k is string => !!k) };
}
