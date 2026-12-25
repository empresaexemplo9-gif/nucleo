import type { Prisma } from "@prisma/client";
import { getContext, ownerScope, requireContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayStartUtc, monthOf, monthStartUtc } from "@/lib/zoned";
import { serializeActivity } from "@/lib/feed-data";
import { ActivitiesView } from "./activities-view";

// o título da aba segue a nomenclatura escolhida pela empresa (Ajustes → Nomenclatura), como o menu e o cabeçalho
export async function generateMetadata() {
  return { title: (await getContext())?.labels.activity.plural ?? "Atividades" };
}

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<{ when?: string; who?: string; type?: string; view?: string; month?: string }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  const when = sp.when ?? "pending";
  const view = sp.view === "calendar" ? "calendar" : "list";
  // com "apenas os próprios registros", o vendedor vê só as próprias atividades, qualquer que seja o filtro
  const who = ownerScope(ctx).ownerId ? "me" : (sp.who ?? (ctx.role === "SALES" ? "me" : ""));
  // "hoje", "semana" e o mês do calendário seguem o fuso da empresa, não o do servidor
  const tz = ctx.org.timezone;
  const now = new Date();
  const start = dayStartUtc(now, tz);
  const end = dayStartUtc(now, tz, 1);
  const week = dayStartUtc(now, tz, 7);

  let range: Prisma.ActivityWhereInput = {};
  let month: string | null = null;
  if (view === "calendar") {
    const cur = monthOf(now, tz);
    const asked = /^(\d{4})-(\d{1,2})$/.exec(sp.month ?? "");
    const y = asked ? Number(asked[1]) : cur.year;
    const m0 = asked ? Math.min(11, Math.max(0, Number(asked[2]) - 1)) : cur.month0;
    month = `${y}-${String(m0 + 1).padStart(2, "0")}`;
    // a grade mostra até uma semana do mês anterior e do seguinte
    const from = new Date(monthStartUtc(y, m0, tz).getTime() - 7 * 86_400_000);
    const to = new Date(monthStartUtc(y, m0 + 1, tz).getTime() + 14 * 86_400_000);
    range = { dueAt: { gte: from, lt: to } };
  } else {
    range =
      when === "overdue" ? { done: false, dueAt: { lt: now } }
      : when === "today" ? { dueAt: { gte: start, lt: end } }
      : when === "week" ? { done: false, dueAt: { gte: start, lt: week } }
      : when === "done" ? { done: true }
      : when === "all" ? {}
      : { done: false };
  }
  const where: Prisma.ActivityWhereInput = {
    orgId: ctx.org.id,
    ...range,
    ...(who ? { assigneeId: who === "me" ? ctx.user.id : who } : {}),
    ...(sp.type ? { type: sp.type as never } : {}),
  };
  const [list, counts] = await Promise.all([
    db.activity.findMany({
      where,
      orderBy: when === "done" ? { doneAt: "desc" } : [{ dueAt: { sort: "asc", nulls: "last" } }],
      take: 500,
      include: { deal: { select: { id: true, title: true } }, contact: { select: { id: true, name: true } }, company: { select: { id: true, name: true } } },
    }),
    Promise.all([
      db.activity.count({ where: { orgId: ctx.org.id, done: false, dueAt: { lt: now }, ...(who ? { assigneeId: who === "me" ? ctx.user.id : who } : {}) } }),
      db.activity.count({ where: { orgId: ctx.org.id, done: false, dueAt: { gte: start, lt: end }, ...(who ? { assigneeId: who === "me" ? ctx.user.id : who } : {}) } }),
    ]),
  ]);
  return (
    <ActivitiesView
      activities={list.map(serializeActivity)}
      when={when}
      who={who}
      type={sp.type ?? ""}
      view={view}
      month={month}
      counts={{ overdue: counts[0], today: counts[1] }}
    />
  );
}
