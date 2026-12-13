"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hasRole, ownerScope, requireRole, requireFinance, type Ctx } from "@/lib/auth";
import { assertOwned, orgCompanyId, orgContactId, orgDealId, orgMemberId } from "@/lib/tenant";
import { logEvent } from "@/lib/events";
import { moveToTrash, TRASH_DAYS } from "@/lib/trash";
import { eraseTitular } from "@/lib/privacy";
import { findSimilarContacts, mergeContacts } from "@/lib/duplicates";
import { contactKeys } from "@/lib/contact-keys";
import { customFieldsOf, dateOf, fail, moneyOf, numOr, str, tagsOf } from "./helpers";
import type { ActionResult } from "@/components/use-action";
import type { ActivityType } from "@prisma/client";

/** Garante que o registro de módulo pertence à empresa. */
async function orgRecordId(orgId: string, id: string | null) {
  if (!id) return null;
  const r = await db.moduleRecord.findFirst({ where: { id, orgId }, select: { id: true } });
  return r?.id ?? null;
}

/** Com "apenas os próprios registros", o vendedor só mexe nas atividades atribuídas a ele ou criadas por ele. */
function assertOwnActivity(ctx: Ctx, a: { assigneeId: string | null; createdById: string | null }) {
  if (ownerScope(ctx).ownerId && a.assigneeId !== ctx.user.id && a.createdById !== ctx.user.id) throw new Error("Você só pode alterar as próprias atividades");
}

/* ---------------------------- CONTATOS ---------------------------- */

function contactData(fd: FormData) {
  return {
    name: str(fd, "name") ?? "",
    email: str(fd, "email"),
    phone: str(fd, "phone"),
    whatsapp: str(fd, "whatsapp"),
    position: str(fd, "position"),
    companyId: str(fd, "companyId"),
    ownerId: str(fd, "ownerId"),
    source: str(fd, "source"),
    lifecycle: str(fd, "lifecycle") ?? "lead",
    birthday: dateOf(fd, "birthday"),
    tags: tagsOf(fd),
  };
}

export async function saveContact(id: string | null, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const data = contactData(fd);
    if (!data.name) return { ok: false, error: "Informe o nome" };
    const before = id ? await db.contact.findFirst({ where: { id, orgId: ctx.org.id }, select: { ownerId: true } }) : null;
    data.companyId = await orgCompanyId(ctx.org.id, data.companyId);
    data.ownerId = await orgMemberId(ctx.org.id, data.ownerId, before?.ownerId);
    const newCompany = str(fd, "newCompany");
    if (!data.companyId && newCompany) {
      data.companyId = (await db.company.create({ data: { orgId: ctx.org.id, name: newCompany, ownerId: ctx.user.id } })).id;
    }
    if (id) {
      const existing = await db.contact.findFirst({ where: { id, orgId: ctx.org.id } });
      if (!existing) return { ok: false, error: "Contato não encontrado" };
      assertOwned(ctx, existing.ownerId);
      await db.contact.update({
        where: { id },
        data: { ...data, customFields: { ...(existing.customFields as object), ...customFieldsOf(fd) } },
      });
      revalidatePath("/", "layout");
      return { ok: true, id, message: "Contato atualizado" };
    }
    // mesma pessoa já cadastrada (mesmo e-mail ou telefone)? Avisa antes de criar outro cadastro
    if (fd.get("allowDuplicate") !== "1") {
      const similar = await findSimilarContacts(ctx.org.id, data);
      if (similar.length)
        return {
          ok: false,
          error: similar.length === 1 ? `Já existe um contato com este telefone ou e-mail: ${similar[0]!.name}` : `Já existem ${similar.length} contatos com este telefone ou e-mail`,
          duplicates: similar.slice(0, 5).map((s) => ({ id: s.id, name: s.name, detail: [s.email, s.phone ?? s.whatsapp].filter(Boolean).join(" · ") })),
        };
    }
    const c = await db.contact.create({
      data: { ...data, ownerId: data.ownerId ?? ctx.user.id, orgId: ctx.org.id, customFields: customFieldsOf(fd) as object },
    });
    await logEvent({ orgId: ctx.org.id, type: "CONTACT_CREATED", userId: ctx.user.id, contactId: c.id });
    revalidatePath("/", "layout");
    return { ok: true, id: c.id, message: "Contato criado" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteContacts(ids: string[]): Promise<ActionResult> {
  try {
    const ctx = await requireRole("MANAGER");
    const n = await moveToTrash(ctx, "CONTACT", ids);
    revalidatePath("/", "layout");
    return { ok: true, message: `${n} contato(s) na lixeira (${TRASH_DAYS} dias para restaurar)` };
  } catch (e) {
    return fail(e);
  }
}

/**
 * LGPD: apaga de vez o contato e os dados pessoais dele (conversas, mensagens, atividades, notas).
 * Só administradores. Não passa pela lixeira e não pode ser desfeito.
 */
export async function eraseContactData(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const r = await eraseTitular(ctx, id);
    const kept = Object.entries(r.mantido).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`);
    revalidatePath("/", "layout");
    return { ok: true, message: `Dados apagados: cadastro, ${r.apagado.mensagens} mensagem(ns), ${r.apagado.atividades} atividade(s) e ${r.apagado.notas} nota(s).${kept.length ? ` Ficaram sem vínculo: ${kept.join(", ")}.` : ""}` };
  } catch (e) {
    return fail(e);
  }
}

/** Mescla contatos duplicados no contato escolhido (gestores e acima). Os demais vão para a lixeira. */
export async function mergeDuplicateContacts(keepId: string, dropIds: string[]): Promise<ActionResult> {
  try {
    const ctx = await requireRole("MANAGER");
    const r = await mergeContacts(ctx, keepId, dropIds);
    revalidatePath("/", "layout");
    return { ok: true, id: keepId, message: `${r.dropped.length + 1} cadastros viraram um: ${r.keep}` };
  } catch (e) {
    return fail(e);
  }
}

/** Importação de contatos via CSV (colunas: nome, email, telefone, cargo, empresa, origem, etiquetas). */
export async function importContacts(rows: Record<string, string>[]): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const pick = (r: Record<string, string>, ...keys: string[]) => {
      // o apóstrofo inicial é a proteção contra fórmulas da nossa própria exportação: sai na reimportação
      for (const k of Object.keys(r)) if (keys.includes(k.trim().toLowerCase())) return r[k]?.trim().replace(/^'(?=[=+\-@])/, "") || null;
      return null;
    };
    const companyCache = new Map<string, string>();
    // quem já existe (mesmo e-mail ou telefone) não é criado de novo: importar o mesmo arquivo duas vezes não duplica
    const known = new Set((await db.contact.findMany({ where: { orgId: ctx.org.id }, select: { email: true, phone: true, whatsapp: true } })).flatMap(contactKeys));
    let count = 0;
    let skipped = 0;
    for (const r of rows.slice(0, 5000)) {
      const name = pick(r, "nome", "name", "contato");
      if (!name) continue;
      const keys = contactKeys({ email: pick(r, "email", "e-mail"), phone: pick(r, "telefone", "phone", "celular"), whatsapp: pick(r, "whatsapp") });
      if (keys.some((k) => known.has(k))) {
        skipped++;
        continue;
      }
      for (const k of keys) known.add(k);
      let companyId: string | null = null;
      const companyName = pick(r, "empresa", "company", "organização", "organizacao");
      if (companyName) {
        const key = companyName.toLowerCase();
        if (!companyCache.has(key)) {
          const found =
            (await db.company.findFirst({ where: { orgId: ctx.org.id, name: { equals: companyName, mode: "insensitive" } } })) ??
            (await db.company.create({ data: { orgId: ctx.org.id, name: companyName, ownerId: ctx.user.id } }));
          companyCache.set(key, found.id);
        }
        companyId = companyCache.get(key)!;
      }
      await db.contact.create({
        data: {
          orgId: ctx.org.id,
          name,
          email: pick(r, "email", "e-mail"),
          phone: pick(r, "telefone", "phone", "celular"),
          whatsapp: pick(r, "whatsapp"),
          position: pick(r, "cargo", "position", "title"),
          source: pick(r, "origem", "source"),
          tags: (pick(r, "etiquetas", "tags") ?? "").split(/[;,]/).map((s) => s.trim()).filter(Boolean),
          companyId,
          ownerId: ctx.user.id,
        },
      });
      count++;
    }
    revalidatePath("/", "layout");
    return { ok: true, message: `${count} contato(s) importado(s)${skipped ? ` · ${skipped} já existia(m) e foram ignorado(s)` : ""}${rows.length > 5000 ? ` · só as primeiras 5.000 linhas foram lidas` : ""}` };
  } catch (e) {
    return fail(e);
  }
}

/* ---------------------------- EMPRESAS ---------------------------- */

export async function saveCompany(id: string | null, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const data = {
      name: str(fd, "name") ?? "",
      document: str(fd, "document"),
      domain: str(fd, "domain"),
      industry: str(fd, "industry"),
      size: str(fd, "size"),
      phone: str(fd, "phone"),
      email: str(fd, "email"),
      website: str(fd, "website"),
      address: str(fd, "address"),
      city: str(fd, "city"),
      state: str(fd, "state"),
      country: str(fd, "country"),
      ownerId: str(fd, "ownerId"),
      tags: tagsOf(fd),
    };
    if (!data.name) return { ok: false, error: "Informe o nome" };
    const before = id ? await db.company.findFirst({ where: { id, orgId: ctx.org.id }, select: { ownerId: true } }) : null;
    data.ownerId = await orgMemberId(ctx.org.id, data.ownerId, before?.ownerId);
    if (id) {
      const existing = await db.company.findFirst({ where: { id, orgId: ctx.org.id } });
      if (!existing) return { ok: false, error: "Empresa não encontrada" };
      assertOwned(ctx, existing.ownerId);
      await db.company.update({ where: { id }, data: { ...data, customFields: { ...(existing.customFields as object), ...customFieldsOf(fd) } } });
      revalidatePath("/", "layout");
      return { ok: true, id, message: "Empresa atualizada" };
    }
    const c = await db.company.create({
      data: { ...data, ownerId: data.ownerId ?? ctx.user.id, orgId: ctx.org.id, customFields: customFieldsOf(fd) as object },
    });
    await logEvent({ orgId: ctx.org.id, type: "COMPANY_CREATED", userId: ctx.user.id, companyId: c.id });
    revalidatePath("/", "layout");
    return { ok: true, id: c.id, message: "Empresa criada" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteCompanies(ids: string[]): Promise<ActionResult> {
  try {
    const ctx = await requireRole("MANAGER");
    const n = await moveToTrash(ctx, "COMPANY", ids);
    revalidatePath("/", "layout");
    return { ok: true, message: `${n} empresa(s) na lixeira (${TRASH_DAYS} dias para restaurar)` };
  } catch (e) {
    return fail(e);
  }
}

/* ---------------------------- ATIVIDADES ---------------------------- */

export async function saveActivity(id: string | null, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const title = str(fd, "title");
    if (!title) return { ok: false, error: "Informe o assunto" };
    const data = {
      title,
      type: (str(fd, "type") ?? "TASK") as ActivityType,
      description: str(fd, "description"),
      dueAt: dateOf(fd, "dueAt", ctx.org.timezone),
      duration: str(fd, "duration") ? numOr(fd, "duration") : null,
      assigneeId: (await orgMemberId(ctx.org.id, str(fd, "assigneeId"), id ? (await db.activity.findFirst({ where: { id, orgId: ctx.org.id }, select: { assigneeId: true } }))?.assigneeId : null)) ?? ctx.user.id,
      dealId: await orgDealId(ctx, str(fd, "dealId")),
      contactId: await orgContactId(ctx.org.id, str(fd, "contactId")),
      companyId: await orgCompanyId(ctx.org.id, str(fd, "companyId")),
      ...(fd.has("recordId") ? { recordId: await orgRecordId(ctx.org.id, str(fd, "recordId")) } : {}),
    };
    // herda contato/empresa do negócio
    if (data.dealId && (!data.contactId || !data.companyId)) {
      const deal = await db.deal.findFirst({ where: { id: data.dealId, orgId: ctx.org.id } });
      data.contactId ??= deal?.contactId ?? null;
      data.companyId ??= deal?.companyId ?? null;
    }
    if (id) {
      const ex = await db.activity.findFirst({ where: { id, orgId: ctx.org.id } });
      if (!ex) return { ok: false, error: "Atividade não encontrada" };
      assertOwnActivity(ctx, ex);
      await db.activity.update({ where: { id }, data });
    } else {
      await db.activity.create({ data: { ...data, orgId: ctx.org.id, createdById: ctx.user.id } });
    }
    revalidatePath("/", "layout");
    return { ok: true, message: id ? "Atividade atualizada" : "Atividade agendada" };
  } catch (e) {
    return fail(e);
  }
}

export async function toggleActivity(id: string, done: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const a = await db.activity.findFirst({ where: { id, orgId: ctx.org.id } });
    if (!a) return { ok: false, error: "Atividade não encontrada" };
    assertOwnActivity(ctx, a);
    await db.activity.update({ where: { id }, data: { done, doneAt: done ? new Date() : null } });
    if (done)
      await logEvent({ orgId: ctx.org.id, type: "ACTIVITY_DONE", userId: ctx.user.id, dealId: a.dealId, contactId: a.contactId, companyId: a.companyId, data: { title: a.title } });
    revalidatePath("/", "layout");
    return { ok: true, message: done ? "Atividade concluída" : "Atividade reaberta" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteActivity(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const a = await db.activity.findFirst({ where: { id, orgId: ctx.org.id } });
    if (!a) return { ok: false, error: "Atividade não encontrada" };
    assertOwnActivity(ctx, a);
    await db.activity.delete({ where: { id } });
    revalidatePath("/", "layout");
    return { ok: true, message: "Atividade excluída" };
  } catch (e) {
    return fail(e);
  }
}

/* ---------------------------- NOTAS ---------------------------- */

export async function addNote(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const content = str(fd, "content");
    if (!content) return { ok: false, error: "Escreva a nota" };
    // a nota só entra na linha do tempo de registros desta empresa que o usuário pode ver
    const scope = ownerScope(ctx);
    const contactId = str(fd, "contactId");
    const companyId = str(fd, "companyId");
    if (contactId && !(await db.contact.findFirst({ where: { id: contactId, orgId: ctx.org.id, ...scope }, select: { id: true } }))) throw new Error("Contato inválido");
    if (companyId && !(await db.company.findFirst({ where: { id: companyId, orgId: ctx.org.id, ...scope }, select: { id: true } }))) throw new Error("Empresa inválida");
    await db.note.create({
      data: {
        orgId: ctx.org.id,
        content,
        authorId: ctx.user.id,
        dealId: await orgDealId(ctx, str(fd, "dealId")),
        contactId,
        companyId,
        recordId: await orgRecordId(ctx.org.id, str(fd, "recordId")),
      },
    });
    revalidatePath("/", "layout");
    return { ok: true, message: "Nota adicionada" };
  } catch (e) {
    return fail(e);
  }
}

export async function togglePinNote(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const n = await db.note.findFirst({ where: { id, orgId: ctx.org.id } });
    if (!n) return { ok: false, error: "Nota não encontrada" };
    await db.note.update({ where: { id }, data: { pinned: !n.pinned } });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteNote(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const n = await db.note.findFirst({ where: { id, orgId: ctx.org.id } });
    if (!n) return { ok: false, error: "Nota não encontrada" };
    // quem escreveu, ou gestores e acima
    if (n.authorId !== ctx.user.id && !hasRole(ctx, "MANAGER")) return { ok: false, error: "Só quem escreveu a nota ou um gestor pode excluí-la" };
    await db.note.delete({ where: { id } });
    revalidatePath("/", "layout");
    return { ok: true, message: "Nota excluída" };
  } catch (e) {
    return fail(e);
  }
}

/* ---------------------------- PRODUTOS ---------------------------- */

export async function saveProduct(id: string | null, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireFinance();
    const data = {
      name: str(fd, "name") ?? "",
      sku: str(fd, "sku"),
      description: str(fd, "description"),
      unit: str(fd, "unit"),
      price: moneyOf(fd, "price"),
      active: fd.get("active") !== "false",
      details: str(fd, "details"),
      billing: str(fd, "billing") === "RECURRING" ? "RECURRING" : "ONE_TIME",
      interval: str(fd, "billing") === "RECURRING" ? (["MONTHLY", "QUARTERLY", "SEMIANNUAL", "YEARLY"].includes(str(fd, "interval") ?? "") ? str(fd, "interval") : "MONTHLY") : null,
      setupFee: moneyOf(fd, "setupFee"),
      trackStock: fd.get("trackStock") === "on",
      minStock: numOr(fd, "minStock", 0),
      leadTimeDays: Math.max(0, Math.round(numOr(fd, "leadTimeDays", 7))),
    };
    if (!data.name) return { ok: false, error: "Informe o nome" };
    if (id) await db.product.updateMany({ where: { id, orgId: ctx.org.id }, data });
    else await db.product.create({ data: { ...data, orgId: ctx.org.id } });
    revalidatePath("/products");
    return { ok: true, message: "Produto salvo" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireFinance();
    await db.product.deleteMany({ where: { id, orgId: ctx.org.id } });
    revalidatePath("/products");
    return { ok: true, message: "Produto excluído" };
  } catch (e) {
    return fail(e);
  }
}
