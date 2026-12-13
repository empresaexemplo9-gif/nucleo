import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { audit } from "./audit";

/**
 * Lixeira. Excluir um negócio, contato, empresa ou registro de módulo guarda um instantâneo dele e de tudo
 * o que o banco apagaria junto (atividades, notas, histórico, produtos, checklist) e só então apaga.
 * Restaurar recria tudo com os mesmos identificadores e religa o que tinha ficado solto
 * (ex.: os negócios de um contato excluído voltam a apontar para ele).
 *
 * Nenhuma consulta do sistema precisa saber da lixeira: o que está nela simplesmente não existe nas tabelas.
 */
export type TrashEntity = "DEAL" | "CONTACT" | "COMPANY" | "RECORD";
export const TRASH_DAYS = 30;
export const TRASH_LABELS: Record<TrashEntity, string> = { DEAL: "Negócio", CONTACT: "Contato", COMPANY: "Empresa", RECORD: "Registro" };

type Tx = Prisma.TransactionClient;
type Row = Record<string, unknown>;
type Actor = { org: { id: string }; user: { id: string; name: string } };

const FK: Record<TrashEntity, "dealId" | "contactId" | "companyId" | "recordId"> = { DEAL: "dealId", CONTACT: "contactId", COMPANY: "companyId", RECORD: "recordId" };

/** Tabelas que apenas "soltam" o vínculo quando o registro é excluído: na restauração, o vínculo volta. */
const BACKLINKS: Record<TrashEntity, ("deal" | "contact" | "moduleRecord" | "proposal" | "order" | "contract" | "whatsappConversation")[]> = {
  DEAL: ["proposal", "order", "contract"],
  CONTACT: ["deal", "moduleRecord", "proposal", "order", "contract", "whatsappConversation"],
  COMPANY: ["contact", "deal", "moduleRecord", "proposal", "order", "contract"],
  RECORD: [],
};

/** Acesso genérico às tabelas do Prisma usadas aqui (os nomes são fixos, nunca vêm do usuário). */
type Table = { findMany: (a: object) => Promise<Row[]>; findFirst: (a: object) => Promise<Row | null>; createMany: (a: object) => Promise<unknown>; updateMany: (a: object) => Promise<unknown>; deleteMany: (a: object) => Promise<unknown>; create: (a: object) => Promise<Row> };
const table = (tx: Tx, name: string) => (tx as unknown as Record<string, Table>)[name]!;
const MAIN: Record<TrashEntity, string> = { DEAL: "deal", CONTACT: "contact", COMPANY: "company", RECORD: "moduleRecord" };

/** Datas e decimais viram texto; o Prisma aceita os dois formatos de volta. */
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
/** Campos nulos saem: na recriação o banco aplica o padrão (e campos JSON não aceitam `null` direto). */
const compact = (r: Row) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null));

type Snapshot = {
  row: Row;
  activities: Row[];
  notes: Row[];
  events: Row[];
  dealProducts?: Row[];
  checklist?: Row[];
  fileIds?: string[];
  backlinks: Record<string, string[]>;
};

/** Move registros para a lixeira. Devolve quantos foram movidos. Só mexe em registros da empresa de `actor`. */
export async function moveToTrash(actor: Actor, entity: TrashEntity, ids: string[], opts: { where?: object } = {}) {
  const orgId = actor.org.id;
  const fk = FK[entity];
  let moved = 0;
  for (const id of [...new Set(ids)]) {
    const ok = await db.$transaction(
      async (tx) => {
        const row = await table(tx, MAIN[entity]).findFirst({ where: { id, orgId, ...(opts.where ?? {}) }, ...(entity === "RECORD" ? { include: { module: { select: { name: true, prefix: true } } } } : {}) });
        if (!row) return false;
        const mod = (row.module ?? null) as { name: string; prefix: string } | null;
        delete row.module;
        const snap: Snapshot = {
          row: plain(row),
          activities: plain(await tx.activity.findMany({ where: { orgId, [fk]: id } })),
          notes: plain(await tx.note.findMany({ where: { orgId, [fk]: id } })),
          events: plain(await tx.timelineEvent.findMany({ where: { orgId, [fk]: id } })),
          backlinks: {},
        };
        if (entity === "DEAL") {
          snap.dealProducts = plain(await tx.dealProduct.findMany({ where: { dealId: id } }));
          snap.checklist = plain(await tx.dealChecklistItem.findMany({ where: { dealId: id } }));
        }
        if (entity === "RECORD") {
          // anexos não entram no instantâneo (são arquivos): ficam soltos até a restauração ou a exclusão definitiva
          snap.fileIds = (await tx.storedFile.findMany({ where: { recordId: id }, select: { id: true } })).map((f) => f.id);
          await tx.storedFile.updateMany({ where: { recordId: id }, data: { recordId: null } });
        }
        for (const t of BACKLINKS[entity]) snap.backlinks[t] = (await table(tx, t).findMany({ where: { orgId, [fk]: id }, select: { id: true } })).map((r) => r.id as string);

        const label = String(row.title ?? row.name ?? "Sem nome").slice(0, 200);
        const detail = entity === "RECORD" ? (mod ? `${mod.name} · ${mod.prefix}-${String(row.number).padStart(4, "0")}` : null) : entity === "CONTACT" ? ((row.email ?? row.phone ?? null) as string | null) : entity === "COMPANY" ? ((row.document ?? row.city ?? null) as string | null) : null;
        await tx.trashItem.create({
          data: { orgId, entity, entityId: id, label, detail, snapshot: snap as unknown as Prisma.InputJsonObject, deletedById: actor.user.id, deletedByName: actor.user.name, expiresAt: new Date(Date.now() + TRASH_DAYS * 86_400_000) },
        });
        await audit(actor, { action: "DELETE", entity, entityId: id, label }, tx);
        await table(tx, MAIN[entity]).deleteMany({ where: { id, orgId } });
        return true;
      },
      { timeout: 30000, maxWait: 10000 },
    );
    if (ok) moved++;
  }
  return moved;
}

/** Devolve o id se o registro ainda existe nesta empresa; senão null (o vínculo é descartado). */
async function alive(tx: Tx, name: string, id: unknown, orgId: string | null) {
  if (typeof id !== "string" || !id) return null;
  const r = await table(tx, name).findFirst({ where: { id, ...(orgId ? { orgId } : {}) }, select: { id: true } });
  return r ? id : null;
}
async function aliveUser(tx: Tx, id: unknown) {
  if (typeof id !== "string" || !id) return null;
  return (await tx.user.findUnique({ where: { id }, select: { id: true } })) ? id : null;
}

/** Restaura um item da lixeira. Lança erro com mensagem para o usuário quando não é possível. */
export async function restoreFromTrash(actor: Actor, trashId: string) {
  const orgId = actor.org.id;
  return db.$transaction(
    async (tx) => {
      const item = await tx.trashItem.findFirst({ where: { id: trashId, orgId } });
      if (!item) throw new Error("Item não encontrado na lixeira");
      const entity = item.entity as TrashEntity;
      const snap = item.snapshot as unknown as Snapshot;
      const row = { ...snap.row };
      if (await table(tx, MAIN[entity]).findFirst({ where: { id: item.entityId }, select: { id: true } })) throw new Error("Este registro já foi restaurado");

      // vínculos do registro principal: o que deixou de existir desde a exclusão é descartado
      for (const k of ["ownerId", "assigneeId", "createdById", "transferFromId", "transferById"]) if (k in row) row[k] = await aliveUser(tx, row[k]);
      if ("contactId" in row) row.contactId = await alive(tx, "contact", row.contactId, orgId);
      if ("companyId" in row) row.companyId = await alive(tx, "company", row.companyId, orgId);
      if (entity === "DEAL") {
        const stage = await tx.stage.findFirst({ where: { id: String(row.stageId), pipeline: { orgId } } });
        if (!stage) {
          // a etapa (ou o funil) foi removida: volta para a primeira etapa aberta do funil padrão
          const fallback = await tx.stage.findFirst({ where: { type: "OPEN", pipeline: { orgId } }, orderBy: [{ pipeline: { isDefault: "desc" } }, { position: "asc" }] });
          if (!fallback) throw new Error("Não há funil com etapa aberta para receber o negócio");
          Object.assign(row, { stageId: fallback.id, pipelineId: fallback.pipelineId, status: "OPEN", closedAt: null });
        }
      }
      if (entity === "RECORD") {
        if (!(await alive(tx, "customModule", row.moduleId, orgId))) throw new Error("O módulo deste registro foi excluído; não é possível restaurar");
        row.statusId = typeof row.statusId === "string" && (await tx.moduleStatus.findFirst({ where: { id: row.statusId, moduleId: String(row.moduleId) }, select: { id: true } })) ? row.statusId : null;
      }
      await table(tx, MAIN[entity]).create({ data: compact(row) });

      // filhos: cada um pode apontar também para outros registros, que podem não existir mais
      const fix = async (r: Row) => {
        const c = { ...r };
        for (const [k, name] of [["dealId", "deal"], ["contactId", "contact"], ["companyId", "company"], ["recordId", "moduleRecord"]] as const) if (k in c && c[k] !== item.entityId) c[k] = await alive(tx, name, c[k], orgId);
        for (const k of ["assigneeId", "createdById", "authorId", "userId", "doneById"]) if (k in c) c[k] = await aliveUser(tx, c[k]);
        if ("productId" in c && !(await alive(tx, "product", c.productId, orgId))) return null;
        if ("stageId" in c) c.stageId = c.stageId && (await tx.stage.findFirst({ where: { id: String(c.stageId) }, select: { id: true } })) ? c.stageId : null;
        return compact(c);
      };
      const put = async (name: string, rows: Row[] | undefined) => {
        const data = (await Promise.all((rows ?? []).map(fix))).filter((r): r is Row => !!r);
        if (data.length) await table(tx, name).createMany({ data, skipDuplicates: true });
      };
      await put("activity", snap.activities);
      await put("note", snap.notes);
      await put("timelineEvent", snap.events);
      await put("dealProduct", snap.dealProducts);
      await put("dealChecklistItem", snap.checklist);
      if (snap.fileIds?.length) await tx.storedFile.updateMany({ where: { id: { in: snap.fileIds }, orgId, recordId: null }, data: { recordId: item.entityId } });
      // religa só o que continua solto (se alguém já vinculou a outro registro, respeita)
      const fk = FK[entity];
      for (const [name, ids] of Object.entries(snap.backlinks ?? {})) if (ids.length) await table(tx, name).updateMany({ where: { id: { in: ids }, orgId, [fk]: null }, data: { [fk]: item.entityId } });

      await tx.trashItem.delete({ where: { id: item.id } });
      await audit(actor, { action: "RESTORE", entity, entityId: item.entityId, label: item.label }, tx);
      return { entity, entityId: item.entityId, label: item.label };
    },
    { timeout: 30000, maxWait: 10000 },
  );
}

/** Remove de vez um item (e os anexos que tinham ficado soltos). */
async function purge(tx: Tx, item: { id: string; orgId: string; snapshot: unknown }) {
  const files = (item.snapshot as Snapshot).fileIds ?? [];
  if (files.length) await tx.storedFile.deleteMany({ where: { id: { in: files }, orgId: item.orgId, recordId: null } });
  await tx.trashItem.delete({ where: { id: item.id } });
}

export async function purgeFromTrash(actor: Actor, trashId: string) {
  return db.$transaction(async (tx) => {
    const item = await tx.trashItem.findFirst({ where: { id: trashId, orgId: actor.org.id } });
    if (!item) throw new Error("Item não encontrado na lixeira");
    await purge(tx, item);
    await audit(actor, { action: "PURGE", entity: item.entity, entityId: item.entityId, label: item.label }, tx);
    return item.label;
  });
}

/** Chamado pelo agendador: apaga de vez o que passou do prazo. */
export async function purgeExpiredTrash(limit = 200) {
  const expired = await db.trashItem.findMany({ where: { expiresAt: { lt: new Date() } }, take: limit, select: { id: true, orgId: true, snapshot: true } });
  for (const item of expired) await db.$transaction((tx) => purge(tx, item)).catch((e) => console.error("Falha ao limpar a lixeira", e));
  return expired.length;
}
