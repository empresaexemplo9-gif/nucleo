import "server-only";
import { db } from "./db";
import { dayKeyOffset, zoned } from "./zoned";

/**
 * Medição de uso. Registra apenas QUE a pessoa usou o sistema no dia (e quantas páginas abriu), nunca o que fez.
 * A visita do superadmin a uma empresa cliente não conta: inflaria a adoção da empresa.
 */
export async function trackUsage(ctx: { org: { id: string; timezone: string }; user: { id: string }; visiting: boolean }) {
  if (ctx.visiting) return;
  const day = zoned(new Date(), ctx.org.timezone).key;
  try {
    await db.usageDay.upsert({
      where: { orgId_userId_day: { orgId: ctx.org.id, userId: ctx.user.id, day } },
      create: { orgId: ctx.org.id, userId: ctx.user.id, day },
      update: { views: { increment: 1 }, lastAt: new Date() },
    });
  } catch (e) {
    // a medição nunca pode atrapalhar o uso
    console.error("Falha ao registrar uso", e);
  }
}

export type OrgUsage = {
  id: string;
  name: string;
  createdAt: Date;
  /** Usuários com acesso ativo (a base da adoção) */
  seats: number;
  /** Dos usuários que AINDA têm acesso, quantos usaram nos últimos 7 dias (o numerador da adoção) */
  active7: number;
  /** Histórico: quem usou nos últimos 30 dias, inclusive quem já perdeu o acesso */
  active30: number;
  /** Histórico: quem usou em cada uma das últimas 4 semanas (da mais antiga à atual), inclusive quem já perdeu o acesso */
  weeks: number[];
  lastAt: Date | null;
  deals7: number;
  messages7: number;
  /** active7 ÷ seats, de 0 a 100; null quando a empresa não tem usuários */
  adoption: number | null;
};

/** Uso de todas as empresas (visão da plataforma). Os dias seguem o fuso de cada empresa. */
export async function platformUsage(): Promise<OrgUsage[]> {
  const now = new Date();
  const since30 = new Date(now.getTime() - 31 * 86_400_000);
  const since7 = new Date(now.getTime() - 7 * 86_400_000);
  const [orgs, seats, usage, deals, messages] = await Promise.all([
    db.organization.findMany({ select: { id: true, name: true, timezone: true, createdAt: true }, orderBy: { name: "asc" } }),
    db.membership.findMany({ where: { active: true }, select: { orgId: true, userId: true } }),
    db.usageDay.findMany({ where: { lastAt: { gte: since30 } }, select: { orgId: true, userId: true, day: true, lastAt: true } }),
    db.deal.groupBy({ by: ["orgId"], where: { createdAt: { gte: since7 } }, _count: { _all: true } }),
    db.whatsappMessage.groupBy({ by: ["orgId"], where: { direction: "OUT", createdAt: { gte: since7 } }, _count: { _all: true } }),
  ]);
  const count = (rows: { orgId: string; _count: { _all: number } }[], id: string) => rows.find((r) => r.orgId === id)?._count._all ?? 0;
  return orgs.map((o) => {
    const rows = usage.filter((u) => u.orgId === o.id);
    // janela de N dias terminando hoje, no fuso da empresa (as chaves AAAA-MM-DD comparam como texto)
    const users = (fromDaysAgo: number, toDaysAgo: number) => {
      const from = dayKeyOffset(now, o.timezone, -fromDaysAgo);
      const to = dayKeyOffset(now, o.timezone, -toDaysAgo);
      return new Set(rows.filter((r) => r.day >= from && r.day <= to).map((r) => r.userId));
    };
    // A adoção compara grandezas iguais: só entra no numerador quem está na base (acesso ativo hoje).
    // Quem usou e foi desativado continua no histórico (semanas, 30 dias), mas não infla a adoção.
    const access = new Set(seats.filter((m) => m.orgId === o.id).map((m) => m.userId));
    const s = access.size;
    const active7 = [...users(6, 0)].filter((id) => access.has(id)).length;
    return {
      id: o.id,
      name: o.name,
      createdAt: o.createdAt,
      seats: s,
      active7,
      active30: users(29, 0).size,
      weeks: [users(27, 21).size, users(20, 14).size, users(13, 7).size, users(6, 0).size],
      lastAt: rows.reduce<Date | null>((m, r) => (!m || r.lastAt > m ? r.lastAt : m), null),
      deals7: count(deals, o.id),
      messages7: count(messages, o.id),
      adoption: s ? Math.round((active7 / s) * 100) : null,
    };
  });
}
