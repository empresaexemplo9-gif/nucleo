import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { audit } from "./audit";
import { moveToTrash } from "./trash";
import { contactKeys, groupByKeys } from "./contact-keys";
import { phoneKey } from "./whatsapp/phone";

type Actor = { org: { id: string }; user: { id: string; name: string } };
type Probe = { email?: string | null; phone?: string | null; whatsapp?: string | null };

/** Contatos da empresa que parecem ser a mesma pessoa (mesmo e-mail ou mesmo telefone). */
export async function findSimilarContacts(orgId: string, probe: Probe, exceptId?: string) {
  const wanted = new Set(contactKeys(probe));
  if (!wanted.size) return [];
  const email = probe.email?.trim();
  const tails = [...new Set([phoneKey(probe.phone), phoneKey(probe.whatsapp)].filter((k): k is string => !!k).map((k) => k.slice(-8)))];
  // candidatos pelo banco (e-mail igual ou telefone com os mesmos 8 dígitos finais); a confirmação é pela chave completa
  const byEmail = email ? await db.contact.findMany({ where: { orgId, email: { equals: email, mode: "insensitive" } }, select: { id: true, name: true, email: true, phone: true, whatsapp: true }, take: 20 }) : [];
  const byPhone: typeof byEmail = [];
  for (const tail of tails) {
    byPhone.push(
      ...(await db.$queryRaw<typeof byEmail>`
        SELECT id, name, email, phone, whatsapp FROM "Contact"
        WHERE "orgId" = ${orgId}
          AND (regexp_replace(coalesce(whatsapp, ''), '\\D', '', 'g') LIKE ${"%" + tail}
            OR regexp_replace(coalesce(phone, ''), '\\D', '', 'g') LIKE ${"%" + tail})
        ORDER BY "createdAt" ASC LIMIT 20`),
    );
  }
  const seen = new Set<string>();
  return [...byEmail, ...byPhone].filter((c) => c.id !== exceptId && !seen.has(c.id) && seen.add(c.id) && contactKeys(c).some((k) => wanted.has(k)));
}

/** Grupos de possíveis duplicados da empresa (até `limit` grupos, olhando os 20 mil contatos mais antigos). */
export async function duplicateGroups(orgId: string, limit = 100) {
  const contacts = await db.contact.findMany({
    where: { orgId, OR: [{ email: { not: null } }, { phone: { not: null } }, { whatsapp: { not: null } }] },
    orderBy: { createdAt: "asc" },
    take: 20000,
    select: { id: true, name: true, email: true, phone: true, whatsapp: true, createdAt: true, company: { select: { name: true } }, _count: { select: { deals: true, activities: true, notes: true } } },
  });
  return groupByKeys(contacts, contactKeys).slice(0, limit);
}

const TABLES = ["deal", "activity", "note", "timelineEvent", "moduleRecord", "proposal", "order", "contract", "whatsappConversation"] as const;

/**
 * Mescla contatos duplicados em um só. Tudo o que apontava para os descartados (negócios, atividades, notas,
 * histórico, registros, propostas, pedidos, contratos, conversas) passa a apontar para o mantido; os campos
 * vazios do mantido são preenchidos com os dos descartados e as etiquetas são somadas.
 * Os descartados vão para a lixeira (30 dias), e a auditoria guarda o que cada um tinha.
 */
export async function mergeContacts(actor: Actor, keepId: string, dropIds: string[]) {
  const orgId = actor.org.id;
  const ids = [...new Set(dropIds)].filter((id) => id !== keepId);
  if (!ids.length) throw new Error("Escolha ao menos um contato para mesclar");
  const result = await db.$transaction(
    async (tx) => {
      const keep = await tx.contact.findFirst({ where: { id: keepId, orgId } });
      const drops = await tx.contact.findMany({ where: { id: { in: ids }, orgId }, orderBy: { createdAt: "asc" } });
      if (!keep || drops.length !== ids.length) throw new Error("Contato não encontrado");
      const dropSet = drops.map((d) => d.id);

      // campos de módulo do tipo "contato" guardam o id dentro dos dados do registro: precisam ser trocados também
      const records = await tx.moduleRecord.findMany({ where: { orgId, contactId: { in: dropSet } }, select: { id: true, data: true } });
      for (const r of records) {
        const data = { ...((r.data ?? {}) as Record<string, unknown>) };
        let changed = false;
        for (const [k, v] of Object.entries(data)) {
          if (typeof v !== "string" || !dropSet.includes(v)) continue;
          data[k] = keepId;
          changed = true;
        }
        if (changed) await tx.moduleRecord.update({ where: { id: r.id }, data: { data: data as Prisma.InputJsonObject } });
      }
      const moved: Record<string, number> = {};
      for (const t of TABLES) {
        const table = (tx as unknown as Record<string, { updateMany: (a: object) => Promise<{ count: number }> }>)[t]!;
        moved[t] = (await table.updateMany({ where: { orgId, contactId: { in: dropSet } }, data: { contactId: keepId } })).count;
      }

      // o mantido ganha o que lhe faltava; o que ele já tinha prevalece
      const first = <K extends "email" | "phone" | "whatsapp" | "position" | "companyId" | "ownerId" | "source" | "birthday">(k: K) => keep[k] ?? drops.find((d) => d[k] != null)?.[k] ?? null;
      const customFields = drops.reduceRight<Record<string, unknown>>((acc, d) => ({ ...acc, ...((d.customFields ?? {}) as object) }), {});
      await tx.contact.update({
        where: { id: keepId },
        data: {
          email: first("email"),
          phone: first("phone"),
          whatsapp: first("whatsapp"),
          position: first("position"),
          companyId: first("companyId"),
          ownerId: first("ownerId"),
          source: first("source"),
          birthday: first("birthday"),
          tags: [...new Set([...keep.tags, ...drops.flatMap((d) => d.tags)])],
          customFields: { ...customFields, ...((keep.customFields ?? {}) as object) } as Prisma.InputJsonObject,
          // cliente em qualquer cadastro continua cliente
          lifecycle: keep.lifecycle === "customer" || drops.some((d) => d.lifecycle === "customer") ? "customer" : keep.lifecycle,
        },
      });
      await audit(actor, { action: "MERGE", entity: "CONTACT", entityId: keepId, label: keep.name, data: { mesclados: drops.map((d) => ({ id: d.id, nome: d.name, email: d.email, telefone: d.phone ?? d.whatsapp })), movidos: moved } }, tx);
      return { keep: keep.name, dropped: dropSet, moved };
    },
    { timeout: 30000, maxWait: 10000 },
  );
  // já sem vínculos: vão para a lixeira só como cadastro, para o caso de a mescla ter sido um engano
  await moveToTrash(actor, "CONTACT", result.dropped);
  return result;
}
