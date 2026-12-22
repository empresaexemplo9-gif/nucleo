import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { contactKeys } from "./contact-keys";
import { managers, notify } from "./notify";
import { applyStageChecklist } from "./checklist";
import { normalizePhone, phoneKey } from "./whatsapp/phone";

/**
 * Entrada de leads vindos de fora (site/portfólio), usada por POST /api/public/leads.
 * Cada envio vira: contato (reaproveitado pelo e-mail ou telefone, ou criado como lead), uma nota com o que a
 * pessoa escreveu, um negócio no funil padrão (se o contato não tiver nenhum em aberto) e um aviso aos gestores.
 * O identificador do envio (`externalId`) impede que a mesma entrada seja gravada duas vezes.
 */

export type LeadInput = {
  externalId: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  company: string | null;
  interest: string | null;
  message: string | null;
  /** De onde veio: campanha, página de entrada etc. (texto livre do site). */
  source: string | null;
  /** Outros meios de contato: instagram, telegram, linkedin, site… */
  channels: Record<string, string>;
  createDeal: boolean;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CHANNEL_KEY = /^[a-z][a-z0-9_-]{1,29}$/;
const CHANNEL_LABELS: Record<string, string> = { instagram: "Instagram", telegram: "Telegram", linkedin: "LinkedIn", facebook: "Facebook", tiktok: "TikTok", x: "X (Twitter)", twitter: "X (Twitter)", site: "Site", skype: "Skype", discord: "Discord", signal: "Signal" };

function text(v: unknown, max: number) {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
}

/** Valida e limpa o corpo recebido. Exige ao menos um meio de contato utilizável. */
export function parseLead(body: unknown): { ok: true; lead: LeadInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Envie um objeto JSON." };
  const b = body as Record<string, unknown>;
  const email = text(b.email, 254)?.toLowerCase() ?? null;
  if (email && !EMAIL.test(email)) return { ok: false, error: "E-mail inválido." };
  const channels: Record<string, string> = {};
  if (b.channels && typeof b.channels === "object" && !Array.isArray(b.channels)) {
    for (const [k, v] of Object.entries(b.channels as Record<string, unknown>).slice(0, 12)) {
      const key = k.trim().toLowerCase();
      const value = text(v, 200);
      if (CHANNEL_KEY.test(key) && value) channels[key] = value;
    }
  }
  const lead: LeadInput = {
    externalId: text(b.externalId, 120),
    name: text(b.name, 120),
    email,
    phone: text(b.phone, 40),
    whatsapp: text(b.whatsapp, 40),
    company: text(b.company, 120),
    interest: text(b.interest, 120),
    message: text(b.message, 4000),
    source: text(b.source, 300),
    channels,
    createDeal: b.createDeal !== false,
  };
  const hasDigits = [lead.phone, lead.whatsapp].some((p) => (p ?? "").replace(/\D/g, "").length >= 8);
  if (!lead.email && !hasDigits && !Object.keys(channels).length) return { ok: false, error: "Sem meio de contato: informe e-mail, telefone, WhatsApp ou outro canal." };
  return { ok: true, lead };
}

type Row = { id: string; name: string; email: string | null; phone: string | null; whatsapp: string | null; ownerId: string | null; companyId: string | null };

/** Contato da empresa com o mesmo e-mail ou o mesmo telefone (tolerante a máscara, DDI e nono dígito). */
async function findExisting(tx: Prisma.TransactionClient, orgId: string, probe: { email: string | null; phone: string | null; whatsapp: string | null }) {
  const wanted = new Set(contactKeys(probe));
  if (!wanted.size) return null;
  const tails = [...new Set([phoneKey(probe.phone), phoneKey(probe.whatsapp)].filter((k): k is string => !!k).map((k) => `%${k.slice(-8)}`))];
  const rows = await tx.$queryRaw<Row[]>`
    SELECT id, name, email, phone, whatsapp, "ownerId", "companyId" FROM "Contact"
    WHERE "orgId" = ${orgId}
      AND (lower(email) = ${probe.email ?? ""}
        OR regexp_replace(coalesce(whatsapp, ''), '\\D', '', 'g') LIKE ANY (${tails})
        OR regexp_replace(coalesce(phone, ''), '\\D', '', 'g') LIKE ANY (${tails}))
    ORDER BY "createdAt" ASC LIMIT 50`;
  return rows.find((c) => contactKeys(c).some((k) => wanted.has(k))) ?? null;
}

function noteOf(lead: LeadInput, origin: string, rawPhones: string[]) {
  const lines = [`Entrada pelo ${origin}`];
  if (lead.interest) lines.push(`Interesse: ${lead.interest}`);
  if (lead.company) lines.push(`Empresa: ${lead.company}`);
  for (const p of rawPhones) lines.push(`Telefone informado: ${p}`);
  for (const [k, v] of Object.entries(lead.channels)) lines.push(`${CHANNEL_LABELS[k] ?? k}: ${v}`);
  if (lead.source) lines.push(`Origem: ${lead.source}`);
  if (lead.message) lines.push("", lead.message);
  return lines.join("\n");
}

export type IntakeResult = { contactId: string; dealId: string | null; created: boolean; repeated: boolean };

export async function intakeLead(orgId: string, lead: LeadInput, origin = "site"): Promise<IntakeResult> {
  const wa = normalizePhone(lead.whatsapp);
  const ph = normalizePhone(lead.phone);
  // telefone que não dá para normalizar (ramal, número estrangeiro com texto) não se perde: vai para a nota
  const rawPhones = [lead.whatsapp && !wa ? lead.whatsapp : null, lead.phone && !ph ? lead.phone : null].filter((p): p is string => !!p);
  const phone = ph && ph !== wa ? ph : null;
  const name = lead.name || lead.email?.split("@")[0] || (wa || ph ? `Lead ${wa || ph}` : `Lead do ${origin}`);

  const done = await db.$transaction(
    async (tx) => {
      // uma entrada por vez nesta empresa: sem isto, dois envios simultâneos da mesma pessoa criariam dois contatos
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"lead-intake:" + orgId}))`;
      if (lead.externalId) {
        const seen = await tx.timelineEvent.findFirst({ where: { orgId, type: "LEAD_RECEIVED", data: { path: ["externalId"], equals: lead.externalId } }, select: { contactId: true, dealId: true } });
        if (seen?.contactId) return { contactId: seen.contactId, dealId: seen.dealId, created: false, repeated: true, ownerId: null as string | null };
      }
      let contact = await findExisting(tx, orgId, { email: lead.email, phone: lead.phone, whatsapp: lead.whatsapp });
      const created = !contact;
      if (!contact) {
        contact = await tx.contact.create({
          data: { orgId, name, email: lead.email, whatsapp: wa, phone, source: "Site", lifecycle: "lead" },
          select: { id: true, name: true, email: true, phone: true, whatsapp: true, ownerId: true, companyId: true },
        });
        await tx.timelineEvent.create({ data: { orgId, type: "CONTACT_CREATED", contactId: contact.id, data: { name: `via ${origin}` } } });
      } else {
        // completa o que faltava, sem apagar o que a equipe já tinha cadastrado
        const fill: Prisma.ContactUpdateInput = {};
        if (!contact.email && lead.email) fill.email = lead.email;
        if (!contact.whatsapp && wa && phoneKey(contact.phone) !== phoneKey(wa)) fill.whatsapp = wa;
        if (!contact.phone && phone && phoneKey(contact.whatsapp) !== phoneKey(phone)) fill.phone = phone;
        if (Object.keys(fill).length) await tx.contact.update({ where: { id: contact.id }, data: fill });
      }

      let dealId: string | null = null;
      let newDeal: { id: string; stageId: string; title: string } | null = null;
      const open = await tx.deal.findFirst({ where: { orgId, contactId: contact.id, status: "OPEN" }, orderBy: { createdAt: "desc" }, select: { id: true } });
      if (open) dealId = open.id;
      else if (lead.createDeal) {
        const pipeline = await tx.pipeline.findFirst({ where: { orgId, isDefault: true }, include: { stages: { where: { type: "OPEN" }, orderBy: { position: "asc" }, take: 1 } } });
        const stage = pipeline?.stages[0];
        if (pipeline && stage) {
          const last = await tx.deal.findFirst({ where: { stageId: stage.id }, orderBy: { position: "desc" }, select: { position: true } });
          const title = `${lead.company || contact.name} · ${lead.interest || "Site"}`.slice(0, 160);
          const deal = await tx.deal.create({ data: { orgId, title, pipelineId: pipeline.id, stageId: stage.id, contactId: contact.id, companyId: contact.companyId, ownerId: contact.ownerId, source: "Site", position: (last?.position ?? 0) + 1 } });
          await tx.timelineEvent.create({ data: { orgId, type: "DEAL_CREATED", dealId: deal.id, contactId: contact.id, data: { title: deal.title, via: origin } } });
          dealId = deal.id;
          newDeal = { id: deal.id, stageId: stage.id, title };
        }
      }
      await tx.note.create({ data: { orgId, contactId: contact.id, dealId, content: noteOf(lead, origin, rawPhones) } });
      await tx.timelineEvent.create({ data: { orgId, type: "LEAD_RECEIVED", contactId: contact.id, dealId, data: { name: `pelo ${origin}`, externalId: lead.externalId, origin } } });
      return { contactId: contact.id, dealId, created, repeated: false, ownerId: contact.ownerId, newDeal, contactName: contact.name };
    },
    { timeout: 15_000, maxWait: 10_000 },
  );
  if (done.repeated || !("contactName" in done)) return { contactId: done.contactId, dealId: done.dealId, created: false, repeated: true };

  // o lead já está gravado: aviso, lista de tarefas da etapa e automações não podem desfazer a entrada
  const tail = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      console.error(`entrada de lead: ${label} falhou`, e);
    }
  };
  const { newDeal } = done;
  if (newDeal) {
    await tail("lista de tarefas", () => applyStageChecklist(orgId, newDeal.id, newDeal.stageId, null));
    await tail("automações", async () => {
      const { runAutomations } = await import("./automation");
      await runAutomations(orgId, "DEAL_CREATED", newDeal.id);
      await runAutomations(orgId, "DEAL_STAGE_ENTERED", newDeal.id, newDeal.stageId);
    });
  }
  await tail("aviso", async () =>
    notify(orgId, done.ownerId ? [done.ownerId] : await managers(orgId), {
      type: "LEAD",
      title: `${done.created ? "Novo lead" : "Novo contato de um cliente"} pelo ${origin}: ${done.contactName}`,
      body: [lead.interest, lead.email, wa || ph, lead.message?.slice(0, 100)].filter(Boolean).join(" · ").slice(0, 200),
      href: done.dealId ? `/deals/${done.dealId}` : `/contacts/${done.contactId}`,
    }),
  );
  return { contactId: done.contactId, dealId: done.dealId, created: done.created, repeated: false };
}
