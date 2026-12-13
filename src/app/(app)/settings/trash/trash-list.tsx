"use client";
import { RotateCcw, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { purgeTrashItem, restoreTrashItem } from "@/actions/settings";

type Item = { id: string; kind: string; label: string; detail: string | null; by: string | null; when: string; daysLeft: number };

export function TrashList({ items, days, canPurge }: { items: Item[]; days: number; canPurge: boolean }) {
  const { run, pending } = useAction();
  return (
    <Card className="p-5">
      <CardHeader
        icon={<Trash2 />}
        title="Lixeira"
        description={`Negócios, contatos, empresas e registros excluídos ficam aqui por ${days} dias. Restaurar traz de volta as atividades, notas e o histórico.`}
      />
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
              <Badge>{i.kind}</Badge>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{i.label}</p>
                <p className="truncate text-xs text-muted">
                  {i.detail ? `${i.detail} · ` : ""}Excluído por {i.by ?? "usuário removido"} em {i.when}
                </p>
              </div>
              <span className="text-xs text-muted">{i.daysLeft === 0 ? "sai hoje" : i.daysLeft === 1 ? "sai em 1 dia" : `sai em ${i.daysLeft} dias`}</span>
              <Button size="sm" variant="soft" disabled={pending} trail={<RotateCcw className="size-3.5" />} onClick={() => run(() => restoreTrashItem(i.id))}>
                Restaurar
              </Button>
              {canPurge && (
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => confirm(`Excluir “${i.label}” definitivamente? Não será possível restaurar.`) && run(() => purgeTrashItem(i.id))}>
                  Excluir de vez
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<Trash2 />} title="Lixeira vazia" description="Nada foi excluído recentemente." />
      )}
    </Card>
  );
}
