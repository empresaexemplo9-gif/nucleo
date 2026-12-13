"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, Check, FileText, Hourglass, MessageCircle, Route } from "lucide-react";
import { Badge, Card, CardHeader } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { toggleActivity } from "@/actions/crm";
import type { DayItem } from "@/lib/my-day";

type Item = DayItem & { valueLabel: string | null };
type Group = { key: DayItem["kind"]; title: string; hint: string; total: number; items: Item[] };

const LOOK: Record<DayItem["kind"], { icon: React.ReactNode; color: string }> = {
  overdue: { icon: <AlertTriangle />, color: "var(--err)" },
  waiting: { icon: <MessageCircle />, color: "var(--warn)" },
  today: { icon: <CalendarClock />, color: "var(--accent)" },
  stalled: { icon: <Hourglass />, color: "var(--warn)" },
  noNext: { icon: <Route />, color: "var(--muted)" },
  proposal: { icon: <FileText />, color: "var(--accent)" },
};

export function DayList({ groups, canComplete }: { groups: Group[]; canComplete: boolean }) {
  const { run, pending } = useAction();
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {groups.map((g) => (
        <Card key={g.key} className="p-5">
          <CardHeader icon={LOOK[g.key].icon} title={g.title} description={g.hint} action={<Badge color={LOOK[g.key].color} dot>{g.total}</Badge>} />
          <ul className="divide-y divide-line">
            {g.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2.5">
                {canComplete && i.activityId && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => toggleActivity(i.activityId!, true))}
                    aria-label={`Concluir: ${i.title}`}
                    title="Marcar como concluída"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full border border-line-strong text-muted/40 transition hover:border-[var(--ok)] hover:text-[var(--ok)] disabled:opacity-50"
                  >
                    <Check className="size-3.5" />
                  </button>
                )}
                <Link href={i.href} className="group min-w-0 flex-1">
                  <p className="truncate text-sm font-medium group-hover:underline">{i.title}</p>
                  <p className="truncate text-xs text-muted">
                    {i.reason}
                    {i.context ? ` · ${i.context}` : ""}
                  </p>
                </Link>
                {i.valueLabel && <span className="shrink-0 text-xs font-medium text-muted">{i.valueLabel}</span>}
                <Link href={i.href} aria-label={`Abrir: ${i.title}`} className="shrink-0 rounded p-1 text-muted hover:bg-surface-2 hover:text-fg">
                  <ArrowRight className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
          {g.total > g.items.length && <p className="pt-2 text-xs text-muted">Mostrando {g.items.length} de {g.total}.</p>}
        </Card>
      ))}
    </div>
  );
}
