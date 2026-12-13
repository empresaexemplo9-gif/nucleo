import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { monthOf, monthStartUtc } from "./zoned";

export type Period = "month" | "last_month" | "quarter" | "year" | "30d" | "90d";

export const PERIODS: Record<Period, string> = {
  month: "Este mês",
  last_month: "Mês passado",
  quarter: "Este trimestre",
  year: "Este ano",
  "30d": "Últimos 30 dias",
  "90d": "Últimos 90 dias",
};

export function periodRange(p: Period, timeZone: string): { from: Date; to: Date } {
  // meses, trimestres e anos viram à meia-noite do fuso da empresa, não do servidor (UTC)
  const { year: y, month0: m } = monthOf(new Date(), timeZone);
  const at = (yy: number, mm: number) => monthStartUtc(yy, mm, timeZone);
  switch (p) {
    case "last_month":
      return { from: at(y, m - 1), to: at(y, m) };
    case "quarter":
      return { from: at(y, Math.floor(m / 3) * 3), to: at(y, Math.floor(m / 3) * 3 + 3) };
    case "year":
      return { from: at(y, 0), to: at(y + 1, 0) };
    case "30d":
      return { from: new Date(Date.now() - 30 * 86400000), to: new Date(Date.now() + 1000) };
    case "90d":
      return { from: new Date(Date.now() - 90 * 86400000), to: new Date(Date.now() + 1000) };
    default:
      return { from: at(y, m), to: at(y, m + 1) };
  }
}

/** Os últimos N meses (no fuso da empresa), do mais antigo ao atual. */
function lastMonths(months: number, timeZone: string) {
  const { year, month0 } = monthOf(new Date(), timeZone);
  return Array.from({ length: months }, (_, i) => {
    const from = monthStartUtc(year, month0 - months + 1 + i, timeZone);
    return { from, to: monthStartUtc(year, month0 - months + 2 + i, timeZone) };
  });
}
const within = (d: Date, m: { from: Date; to: Date }) => d >= m.from && d < m.to;

/** Receita ganha por mês (últimos N meses). */
export async function wonByMonth(where: Prisma.DealWhereInput, months: number, timeZone: string) {
  const buckets = lastMonths(months, timeZone);
  const deals = await db.deal.findMany({ where: { ...where, status: "WON", closedAt: { gte: buckets[0]!.from } }, select: { value: true, closedAt: true } });
  return buckets.map((m) => {
    const list = deals.filter((x) => within(x.closedAt!, m));
    return {
      name: new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone }).format(m.from).replace(".", ""),
      value: list.reduce((s, x) => s + Number(x.value), 0),
      count: list.length,
    };
  });
}

/** Período imediatamente anterior, com a mesma duração (para comparação). */
export function previousRange(p: Period, timeZone: string): { from: Date; to: Date } {
  const { from, to } = periodRange(p, timeZone);
  const { year, month0 } = monthOf(from, timeZone);
  if (p === "month" || p === "last_month") return { from: monthStartUtc(year, month0 - 1, timeZone), to: from };
  if (p === "quarter") return { from: monthStartUtc(year, month0 - 3, timeZone), to: from };
  if (p === "year") return { from: monthStartUtc(year - 1, 0, timeZone), to: from };
  const len = to.getTime() - from.getTime();
  return { from: new Date(from.getTime() - len), to: from };
}

export function delta(cur: number, prev: number) {
  if (!prev) return cur ? 100 : null;
  return ((cur - prev) / prev) * 100;
}

/** Séries mensais (últimos N meses) para mini-gráficos. */
export async function monthlySeries(where: Prisma.DealWhereInput, months: number, timeZone: string) {
  const buckets = lastMonths(months, timeZone);
  const from = buckets[0]!.from;
  const [closed, created] = await Promise.all([
    db.deal.findMany({ where: { ...where, status: { in: ["WON", "LOST"] }, closedAt: { gte: from } }, select: { value: true, status: true, closedAt: true } }),
    db.deal.findMany({ where: { ...where, createdAt: { gte: from } }, select: { createdAt: true } }),
  ]);
  return buckets.map((m) => {
    const won = closed.filter((d) => d.status === "WON" && within(d.closedAt!, m));
    const lost = closed.filter((d) => d.status === "LOST" && within(d.closedAt!, m)).length;
    const wonValue = won.reduce((s, d) => s + Number(d.value), 0);
    return {
      won: wonValue,
      wonCount: won.length,
      ticket: won.length ? wonValue / won.length : 0,
      rate: won.length + lost ? (won.length / (won.length + lost)) * 100 : 0,
      created: created.filter((d) => within(d.createdAt, m)).length,
    };
  });
}
