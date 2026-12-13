import { Sparkles } from "lucide-react";
import { hasRole, requireContext } from "@/lib/auth";
import { loadMyDay } from "@/lib/my-day";
import { money } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/ui";
import { DayList } from "./day-list";

export const metadata = { title: "Meu dia" };

export default async function TodayPage() {
  const ctx = await requireContext();
  const { groups, total } = await loadMyDay(ctx);
  const first = ctx.user.name.split(" ")[0];
  return (
    <div className="w-full px-4 pb-16 pt-8 lg:px-8">
      <PageHeader
        eyebrow="Meu dia"
        title={total ? `${first}, ${total === 1 ? "1 coisa pede" : `${total} coisas pedem`} sua atenção` : `${first}, está tudo em dia`}
        description="O que fazer agora, na ordem: atrasos, clientes esperando, agenda de hoje e negócios que esfriaram. Só os seus registros."
      />
      {groups.length ? (
        <DayList
          canComplete={hasRole(ctx, "SALES")}
          groups={groups.map((g) => ({
            ...g,
            items: g.items.map((i) => ({ ...i, valueLabel: i.value ? money(i.value, ctx.org.currency, ctx.org.locale, true) : null })),
          }))}
        />
      ) : (
        <EmptyState icon={<Sparkles />} title="Nada pendente" description="Sem atrasos, sem clientes esperando e sem negócios parados. Bom momento para prospectar." />
      )}
    </div>
  );
}
