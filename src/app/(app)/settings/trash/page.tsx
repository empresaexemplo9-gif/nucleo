import { db } from "@/lib/db";
import { hasRole } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { TRASH_DAYS, TRASH_LABELS, type TrashEntity } from "@/lib/trash";
import { guard } from "../guard";
import { TrashList } from "./trash-list";

export const metadata = { title: "Lixeira" };

const daysUntil = (d: Date) => Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86_400_000));

export default async function TrashPage() {
  const ctx = await guard("MANAGER");
  const items = await db.trashItem.findMany({ where: { orgId: ctx.org.id }, orderBy: { deletedAt: "desc" }, take: 200, select: { id: true, entity: true, label: true, detail: true, deletedByName: true, deletedAt: true, expiresAt: true } });
  return (
    <TrashList
      days={TRASH_DAYS}
      canPurge={hasRole(ctx, "ADMIN")}
      items={items.map((i) => ({
        id: i.id,
        kind: TRASH_LABELS[i.entity as TrashEntity] ?? i.entity,
        label: i.label,
        detail: i.detail,
        by: i.deletedByName,
        when: dateTime(i.deletedAt),
        daysLeft: daysUntil(i.expiresAt),
      }))}
    />
  );
}
