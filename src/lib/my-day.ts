import "server-only";
import { db } from "./db";
import { ownerScope, type Ctx } from "./auth";
import { dayStartUtc } from "./zoned";

/**
 * "Meu dia": o que o usuário precisa fazer agora, já em ordem de urgência, sem montar relatório.
 * Tudo vem de regras fixas e explicadas ao lado de cada item (nada de pontuação opaca):
 *   1. atividades atrasadas          4. negócios parados além do prazo da etapa
 *   2. clientes aguardando resposta  5. negócios sem nenhuma próxima atividade
 *   3. atividades de hoje            6. propostas enviadas e sem resposta
 * Sempre só os registros do próprio usuário.
 */
export type DayItem = {
  id: string;
  kind: "overdue" | "waiting" | "today" | "stalled" | "noNext" | "proposal";
  title: string;
  /** Por que o item está na lista, em uma frase */
  reason: string;
  context?: string | null;
  href: string;
  /** Atividade que pode ser concluída com um clique */
  activityId?: string;
  value?: number | null;
};

const LIMIT = 15;
/** Negócio aberto sem atividade agendada só entra na lista depois deste tempo na etapa (recém-criado não é esquecimento). */
const NO_NEXT_AFTER_DAYS = 2;
/** Proposta sem resposta há mais dias que isto entra na lista. */
const PROPOSAL_WAIT_DAYS = 3;

const days = (from: Date, to: Date) => Math.max(0, Math.floor((to.getTime() - from.getTime()) / 86_400_000));
const ago = (n: number) => (n <= 0 ? "hoje" : n === 1 ? "há 1 dia" : `há ${n} dias`);

export async function loadMyDay(ctx: Ctx) {
  const orgId = ctx.org.id;
  const me = ctx.user.id;
  const tz = ctx.org.timezone;
  const now = new Date();
  const dayStart = dayStartUtc(now, tz);
  const dayEnd = dayStartUtc(now, tz, 1);
  const m = ctx.settings.modules;
  const time = (d: Date) => new Intl.DateTimeFormat(ctx.org.locale, { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d);
  const link = (a: { dealId: string | null; contactId: string | null; companyId: string | null }) => (a.dealId ? `/deals/${a.dealId}` : a.contactId ? `/contacts/${a.contactId}` : a.companyId ? `/companies/${a.companyId}` : "/activities");
  const actInclude = { deal: { select: { title: true } }, contact: { select: { name: true } }, company: { select: { name: true } } } as const;

  const [overdue, today, waiting, openDeals, proposals] = await Promise.all([
    m.activities
      ? db.activity.findMany({ where: { orgId, assigneeId: me, done: false, dueAt: { lt: dayStart } }, orderBy: { dueAt: "asc" }, take: LIMIT, include: actInclude })
      : [],
    m.activities
      ? db.activity.findMany({ where: { orgId, assigneeId: me, done: false, dueAt: { gte: dayStart, lt: dayEnd } }, orderBy: { dueAt: "asc" }, take: LIMIT, include: actInclude })
      : [],
    // cliente escreveu e ninguém respondeu: conversas dos meus contatos (ou sem dono, para quem vê tudo)
    m.whatsapp
      ? db.whatsappConversation.findMany({
          where: { orgId, unread: { gt: 0 }, optedOut: false, OR: [{ contact: { ownerId: me } }, ...(ownerScope(ctx).ownerId ? [] : [{ contactId: null }, { contact: { ownerId: null } }])] },
          orderBy: { lastInboundAt: "asc" },
          take: LIMIT,
          include: { contact: { select: { name: true } } },
        })
      : [],
    db.deal.findMany({
      where: { orgId, ownerId: me, status: "OPEN" },
      orderBy: { stageChangedAt: "asc" },
      take: 300,
      select: { id: true, title: true, value: true, stageChangedAt: true, stage: { select: { name: true, rottingDays: true } }, company: { select: { name: true } }, contact: { select: { name: true } }, activities: { where: { done: false }, select: { id: true }, take: 1 } },
    }),
    m.proposals
      ? db.proposal.findMany({
          where: { orgId, ownerId: me, status: { in: ["SENT", "VIEWED"] }, sentAt: { lt: new Date(now.getTime() - PROPOSAL_WAIT_DAYS * 86_400_000) }, OR: [{ validUntil: null }, { validUntil: { gte: now } }] },
          orderBy: { sentAt: "asc" },
          take: LIMIT,
          select: { id: true, title: true, status: true, sentAt: true, viewedAt: true, totalOnce: true, totalMonthly: true, contact: { select: { name: true } }, company: { select: { name: true } } },
        })
      : [],
  ]);

  const who = (x: { company?: { name: string } | null; contact?: { name: string } | null; deal?: { title: string } | null }) => x.deal?.title ?? x.company?.name ?? x.contact?.name ?? null;
  const stalled = openDeals.filter((d) => d.stage.rottingDays != null && days(d.stageChangedAt, now) > d.stage.rottingDays);
  const stalledIds = new Set(stalled.map((d) => d.id));
  const noNext = m.activities ? openDeals.filter((d) => !d.activities.length && !stalledIds.has(d.id) && days(d.stageChangedAt, now) >= NO_NEXT_AFTER_DAYS) : [];

  const groups: { key: DayItem["kind"]; title: string; hint: string; items: DayItem[]; total: number }[] = [
    {
      key: "overdue",
      title: "Atrasadas",
      hint: "Combinadas para antes de hoje e ainda abertas",
      total: overdue.length,
      items: overdue.map((a) => ({ id: a.id, kind: "overdue", title: a.title, reason: days(a.dueAt!, dayStart) === 0 ? "Venceu ontem" : `Venceu há ${days(a.dueAt!, dayStart) + 1} dias`, context: who(a), href: link(a), activityId: a.id })),
    },
    {
      key: "waiting",
      title: "Clientes aguardando resposta",
      hint: "Escreveram no WhatsApp e ainda não tiveram retorno",
      total: waiting.length,
      items: waiting.map((c) => ({
        id: c.id,
        kind: "waiting",
        title: c.contact?.name ?? c.name ?? c.phone,
        reason: c.lastInboundAt ? `Escreveu ${ago(days(c.lastInboundAt, now))}${days(c.lastInboundAt, now) === 0 ? ` às ${time(c.lastInboundAt)}` : ""} · ${c.unread} mensagem(ns)` : `${c.unread} mensagem(ns) sem resposta`,
        context: c.lastPreview,
        href: `/whatsapp?c=${c.id}`,
      })),
    },
    {
      key: "today",
      title: "Para hoje",
      hint: "Sua agenda do dia",
      total: today.length,
      items: today.map((a) => ({ id: a.id, kind: "today", title: a.title, reason: a.dueAt! < now ? `Era às ${time(a.dueAt!)}` : `Às ${time(a.dueAt!)}`, context: who(a), href: link(a), activityId: a.id })),
    },
    {
      key: "stalled",
      title: "Negócios parados",
      hint: "Passaram do prazo da etapa sem avançar",
      total: stalled.length,
      items: stalled.slice(0, LIMIT).map((d) => ({ id: d.id, kind: "stalled", title: d.title, reason: `${days(d.stageChangedAt, now)} dias em “${d.stage.name}” (limite: ${d.stage.rottingDays})`, context: who(d), href: `/deals/${d.id}`, value: Number(d.value) })),
    },
    {
      key: "noNext",
      title: "Sem próximo passo",
      hint: `Negócios há ${NO_NEXT_AFTER_DAYS} dias ou mais na etapa, sem atividade agendada`,
      total: noNext.length,
      items: noNext.slice(0, LIMIT).map((d) => ({ id: d.id, kind: "noNext", title: d.title, reason: `Em “${d.stage.name}” ${ago(days(d.stageChangedAt, now))}, sem atividade pendente`, context: who(d), href: `/deals/${d.id}`, value: Number(d.value) })),
    },
    {
      key: "proposal",
      title: "Propostas sem resposta",
      hint: `Enviadas há mais de ${PROPOSAL_WAIT_DAYS} dias`,
      total: proposals.length,
      items: proposals.map((p) => ({
        id: p.id,
        kind: "proposal",
        title: p.title,
        reason: p.viewedAt ? `Cliente abriu ${ago(days(p.viewedAt, now))} e não respondeu` : `Enviada ${ago(days(p.sentAt!, now))}, ainda não aberta`,
        context: who(p),
        href: `/proposals/${p.id}`,
        value: Number(p.totalOnce) + Number(p.totalMonthly),
      })),
    },
  ];
  const visible = groups.filter((g) => g.items.length);
  return { groups: visible, total: visible.reduce((s, g) => s + g.total, 0) };
}
