"use server";
import { storeDataUrl } from "@/lib/commerce-server";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import type { EntityType, FieldType, Role, StageType } from "@prisma/client";
import { db } from "@/lib/db";
import { checkPassword, hashPassword, requireContext, requireRole, requireSuperadmin, requireUserManager, startSession } from "@/lib/auth";
import { guardPassword } from "@/lib/rate-limit";
import { createResetToken, RESET_TTL_MINUTES } from "@/lib/password-reset";
import { purgeFromTrash, restoreFromTrash } from "@/lib/trash";
import { audit } from "@/lib/audit";
import { assignableRoles, roleLabel, ROLE_INFO } from "@/lib/roles";
import { cleanChecklist } from "@/lib/checklist";
import { isSuperadminEmail, SUPERADMIN_ONLY, isSuperadminUser } from "@/lib/superadmin";
import { slugify } from "@/lib/format";
import { CRM_FEATURES, DEFAULT_LABELS, type Labels, type OrgSettings } from "@/lib/labels";
import { RADII, SANS_FONTS, SERIF_FONTS, SURFACES } from "@/lib/theme-options";
import { PRESET_KEYS, sanitizeCustom } from "@/lib/theme-presets";
import { actionsFor, TRIGGERS, type AutomationConfig } from "@/lib/automation-defs";
import { fail, moneyOf, numOr, str } from "./helpers";
import type { ActionResult } from "@/components/use-action";

const done = (message = "Configurações salvas"): ActionResult => {
  revalidatePath("/", "layout");
  return { ok: true, message };
};

/* ------------------------- Marca / whitelabel ------------------------- */

/** Logo: link https ou imagem embutida (data URL) de tipos seguros e tamanho limitado. */
function isValidLogo(v: string) {
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v.length <= 2000;
  if (/^\/api\/public\/logo\/[a-z0-9]+$/.test(v)) return true;
  // logotipos oficiais de clientes guardados na plataforma (public/clientes)
  if (/^\/clientes\/[a-z0-9-]+\/[a-z0-9-]+\.(svg|png|webp)$/.test(v)) return true;
  const m = /^data:image\/(png|jpeg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/.exec(v);
  return !!m && m[2]!.length <= 8_200_000;
}

function parseJson(v: string | null | undefined): unknown {
  try {
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

export async function updateBranding(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    const customDomain = str(fd, "customDomain")?.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "") ?? null;
    if (customDomain) {
      const taken = await db.organization.findFirst({ where: { customDomain, NOT: { id: ctx.org.id } } });
      if (taken) return { ok: false, error: "Este domínio já está em uso" };
    }
    let logoUrl = str(fd, "logoUrl");
    if (logoUrl && !isValidLogo(logoUrl)) return { ok: false, error: "Logotipo inválido: use um link https ou uma imagem PNG, JPG, WebP ou SVG de até 6 MB" };
    // imagens enviadas ficam guardadas em alta resolução no ambiente da empresa e são servidas por link próprio
    if (logoUrl?.startsWith("data:")) logoUrl = `/api/public/logo/${(await storeDataUrl(ctx.org.id, "logotipo", logoUrl)).id}`;
    const hex = (k: string) => {
      const v = str(fd, k);
      return v && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : null;
    };
    const pick = (k: string, allowed: string[]) => {
      const v = str(fd, k);
      return v && allowed.includes(v) ? v : undefined;
    };
    const brand = {
      ...ctx.settings.brand,
      font: pick("font", SANS_FONTS.map((f) => f.key)) ?? ctx.settings.brand.font,
      serifFont: pick("serifFont", SERIF_FONTS.map((f) => f.key)) ?? ctx.settings.brand.serifFont,
      surface: pick("surface", SURFACES.map((f) => f.key)) ?? ctx.settings.brand.surface,
      radius: pick("radius", RADII.map((f) => f.key)) ?? ctx.settings.brand.radius,
      // enviado vazio = sem tema pronto (personalizado); ausente = mantém o atual
      preset: fd.has("preset") ? pick("preset", PRESET_KEYS) : ctx.settings.brand.preset,
      custom: fd.has("custom") ? sanitizeCustom(parseJson(str(fd, "custom"))) : ctx.settings.brand.custom,
    };
    await db.organization.update({
      where: { id: ctx.org.id },
      data: {
        name: str(fd, "name") ?? ctx.org.name,
        logoUrl,
        settings: { ...(ctx.org.settings as object), brand },
        primaryColor: hex("primaryColor") ?? ctx.org.primaryColor,
        accentColor: hex("accentColor") ?? ctx.org.accentColor,
        currency: str(fd, "currency") ?? ctx.org.currency,
        locale: str(fd, "locale") ?? ctx.org.locale,
        timezone: str(fd, "timezone") ?? ctx.org.timezone,
        customDomain,
      },
    });
    return done("Marca atualizada");
  } catch (e) {
    return fail(e);
  }
}

export async function updateLabels(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const labels: Partial<Labels> = {};
    for (const k of Object.keys(DEFAULT_LABELS) as (keyof Labels)[]) {
      labels[k] = { singular: str(fd, `${k}.singular`) ?? DEFAULT_LABELS[k].singular, plural: str(fd, `${k}.plural`) ?? DEFAULT_LABELS[k].plural };
    }
    await db.organization.update({ where: { id: ctx.org.id }, data: { labels } });
    return done("Nomenclaturas atualizadas");
  } catch (e) {
    return fail(e);
  }
}

/**
 * Liga ou desliga um item do CRM direto pelo menu ou pela página (sem passar pela aba Configurações).
 * As funções fazem parte do plano da empresa: só o superadmin altera.
 */
export async function setCrmFeature(key: string, on: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    if (!(CRM_FEATURES as readonly string[]).includes(key)) return { ok: false, error: SUPERADMIN_ONLY };
    const modules = { ...ctx.settings.modules, [key]: on };
    await db.organization.update({ where: { id: ctx.org.id }, data: { settings: { ...(ctx.org.settings as object), modules } } });
    return done(on ? "Item adicionado ao menu" : "Item removido do menu");
  } catch (e) {
    return fail(e);
  }
}

export async function updateOrgSettings(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const s: OrgSettings = {
      ...ctx.settings,
      visibility: str(fd, "visibility") === "OWN" ? "OWN" : "ALL",
      requireLostReason: fd.get("requireLostReason") === "on",
      weekStartsOn: str(fd, "weekStartsOn") === "0" ? 0 : 1,
      // funções do CRM fazem parte do plano: só o superadmin liga e desliga
      modules: ctx.superadmin
        ? {
            ...ctx.settings.modules,
            products: fd.get("mod_products") === "on",
            goals: fd.get("mod_goals") === "on",
            automations: fd.get("mod_automations") === "on",
            companies: fd.get("mod_companies") === "on",
            aiBot: fd.get("mod_aiBot") === "on",
          }
        : ctx.settings.modules,
    };
    await db.organization.update({ where: { id: ctx.org.id }, data: { settings: { ...(ctx.org.settings as object), ...s } } });
    return done();
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Funis e etapas ------------------------- */

export async function createPipeline(name: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    if (!name.trim()) return { ok: false, error: "Informe o nome" };
    const count = await db.pipeline.count({ where: { orgId: ctx.org.id } });
    const p = await db.pipeline.create({ data: { orgId: ctx.org.id, name: name.trim(), position: count, isDefault: count === 0 } });
    await db.stage.createMany({
      data: [
        { pipelineId: p.id, name: "Novo", color: "#7d828c", probability: 10, position: 0 },
        { pipelineId: p.id, name: "Em andamento", color: "#3c78c0", probability: 50, position: 1 },
        { pipelineId: p.id, name: "Fechamento", color: "#b48a4f", probability: 80, position: 2 },
        { pipelineId: p.id, name: "Ganho", color: "#17905f", probability: 100, position: 100, type: "WON" },
        { pipelineId: p.id, name: "Perdido", color: "#cf3a56", probability: 0, position: 101, type: "LOST" },
      ],
    });
    revalidatePath("/", "layout");
    return { ok: true, id: p.id, message: "Funil criado" };
  } catch (e) {
    return fail(e);
  }
}

export async function updatePipeline(id: string, data: { name?: string; isDefault?: boolean }): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    // só os campos previstos: o objeto vem do navegador e poderia trazer orgId ou qualquer outra coluna
    const patch: { name?: string; isDefault?: true } = {};
    if (typeof data?.name === "string" && data.name.trim()) patch.name = data.name.trim().slice(0, 120);
    if (data?.isDefault === true) patch.isDefault = true;
    if (!(await db.pipeline.findFirst({ where: { id, orgId: ctx.org.id }, select: { id: true } }))) return { ok: false, error: "Funil não encontrado" };
    if (patch.isDefault) await db.pipeline.updateMany({ where: { orgId: ctx.org.id }, data: { isDefault: false } });
    await db.pipeline.updateMany({ where: { id, orgId: ctx.org.id }, data: patch });
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function deletePipeline(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const count = await db.pipeline.count({ where: { orgId: ctx.org.id } });
    if (count <= 1) return { ok: false, error: "É necessário manter ao menos um funil" };
    const p = await db.pipeline.findFirst({ where: { id, orgId: ctx.org.id } });
    if (!p) return { ok: false, error: "Funil não encontrado" };
    await db.deal.deleteMany({ where: { pipelineId: id } });
    await db.pipeline.delete({ where: { id } });
    if (p.isDefault) {
      const first = await db.pipeline.findFirst({ where: { orgId: ctx.org.id }, orderBy: { position: "asc" } });
      if (first) await db.pipeline.update({ where: { id: first.id }, data: { isDefault: true } });
    }
    return done("Funil excluído");
  } catch (e) {
    return fail(e);
  }
}

export type StageInput = { id?: string; name: string; color: string; probability: number; rottingDays: number | null; type: StageType; checklist?: string[]; checklistRequired?: boolean };

/** Salva todas as etapas de um funil de uma vez (ordem = ordem do array). */
export async function saveStages(pipelineId: string, stages: StageInput[]): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const p = await db.pipeline.findFirst({ where: { id: pipelineId, orgId: ctx.org.id }, include: { stages: true } });
    if (!p) return { ok: false, error: "Funil não encontrado" };
    const open = stages.filter((s) => s.type === "OPEN");
    if (!open.length) return { ok: false, error: "O funil precisa de ao menos uma etapa aberta" };
    if (stages.some((s) => !s.name.trim())) return { ok: false, error: "Todas as etapas precisam de nome" };

    const keepIds = new Set(stages.filter((s) => s.id).map((s) => s.id!));
    const removed = p.stages.filter((s) => !keepIds.has(s.id));
    await db.$transaction(async (tx) => {
      for (const [i, s] of stages.entries()) {
        const data = {
          name: s.name.trim(),
          color: s.color,
          probability: Math.max(0, Math.min(100, Math.round(s.probability))),
          rottingDays: s.rottingDays || null,
          type: s.type,
          // checklist só nas etapas abertas
          checklist: s.type === "OPEN" ? cleanChecklist(s.checklist) : [],
          checklistRequired: s.type === "OPEN" && !!s.checklistRequired && cleanChecklist(s.checklist).length > 0,
          position: s.type === "OPEN" ? i : s.type === "WON" ? 100 : 101,
        };
        if (s.id && p.stages.some((x) => x.id === s.id)) await tx.stage.update({ where: { id: s.id }, data });
        else await tx.stage.create({ data: { ...data, pipelineId } });
      }
      if (removed.length) {
        const fallback = await tx.stage.findFirst({ where: { pipelineId, type: "OPEN", id: { notIn: removed.map((r) => r.id) } }, orderBy: { position: "asc" } });
        if (fallback) await tx.deal.updateMany({ where: { stageId: { in: removed.map((r) => r.id) } }, data: { stageId: fallback.id } });
        await tx.stage.deleteMany({ where: { id: { in: removed.map((r) => r.id) } } });
      }
    });
    return done("Etapas salvas");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Campos personalizados ------------------------- */

export async function saveCustomField(id: string | null, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const label = str(fd, "label");
    if (!label) return { ok: false, error: "Informe o nome do campo" };
    const entity = (str(fd, "entity") ?? "DEAL") as EntityType;
    const data = {
      label,
      type: (str(fd, "type") ?? "TEXT") as FieldType,
      options: (str(fd, "options") ?? "").split(/\n|,/).map((s) => s.trim()).filter(Boolean),
      required: fd.get("required") === "on",
    };
    if (id) await db.customField.updateMany({ where: { id, orgId: ctx.org.id }, data });
    else {
      let key = slugify(label).replace(/-/g, "_") || "campo";
      const exists = await db.customField.findFirst({ where: { orgId: ctx.org.id, entity, key } });
      if (exists) key = `${key}_${Date.now().toString(36)}`;
      const position = await db.customField.count({ where: { orgId: ctx.org.id, entity } });
      await db.customField.create({ data: { ...data, entity, key, position, orgId: ctx.org.id } });
    }
    return done("Campo salvo");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteCustomField(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    await db.customField.deleteMany({ where: { id, orgId: ctx.org.id } });
    return done("Campo removido");
  } catch (e) {
    return fail(e);
  }
}

export async function moveCustomField(id: string, dir: -1 | 1): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const f = await db.customField.findFirst({ where: { id, orgId: ctx.org.id } });
    if (!f) return { ok: false, error: "Campo não encontrado" };
    const all = await db.customField.findMany({ where: { orgId: ctx.org.id, entity: f.entity }, orderBy: { position: "asc" } });
    const i = all.findIndex((x) => x.id === id);
    const j = i + dir;
    if (j < 0 || j >= all.length) return { ok: true };
    [all[i], all[j]] = [all[j]!, all[i]!];
    await db.$transaction(all.map((x, k) => db.customField.update({ where: { id: x.id }, data: { position: k } })));
    return done("Ordem atualizada");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Motivos de perda & etiquetas ------------------------- */

export async function addLostReason(label: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    if (!label.trim()) return { ok: false, error: "Informe o motivo" };
    await db.lostReason.create({ data: { orgId: ctx.org.id, label: label.trim() } });
    return done("Motivo adicionado");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteLostReason(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    await db.lostReason.deleteMany({ where: { id, orgId: ctx.org.id } });
    return done("Motivo removido");
  } catch (e) {
    return fail(e);
  }
}

export async function saveTag(name: string, color: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("MANAGER");
    if (!name.trim()) return { ok: false, error: "Informe o nome" };
    await db.tag.upsert({
      where: { orgId_name: { orgId: ctx.org.id, name: name.trim() } },
      create: { orgId: ctx.org.id, name: name.trim(), color },
      update: { color },
    });
    return done("Etiqueta salva");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteTag(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("MANAGER");
    await db.tag.deleteMany({ where: { id, orgId: ctx.org.id } });
    return done("Etiqueta removida");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Usuários ------------------------- */

/** Mensagem de bloqueio quando o perfil está acima do que este acesso pode criar ou alterar. */
function roleDenied(ctx: { role: Role; superadmin: boolean }, role: Role) {
  if (ctx.superadmin || assignableRoles(ctx.role, ctx.superadmin).includes(role)) return null;
  return `O perfil ${roleLabel(role)} é cadastrado pela DRAP. Peça à equipe da plataforma.`;
}

export async function inviteUser(fd: FormData): Promise<ActionResult & { link?: string }> {
  try {
    const ctx = await requireUserManager();
    const email = str(fd, "email")?.toLowerCase();
    const role = (str(fd, "role") ?? "SALES") as Role;
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: "E-mail inválido" };
    const denied = roleDenied(ctx, role);
    if (denied) return { ok: false, error: denied };
    if (isSuperadminEmail(email)) return { ok: false, error: "Este e-mail não pode ser cadastrado." };
    const member = await db.membership.findFirst({ where: { orgId: ctx.org.id, user: { email }, active: true } });
    if (member) return { ok: false, error: "Este usuário já faz parte da equipe" };
    const token = randomBytes(24).toString("base64url");
    await db.invite.create({ data: { orgId: ctx.org.id, email, role, token } });
    revalidatePath("/settings/users");
    return { ok: true, message: "Convite criado — copie o link e envie ao usuário", link: `/invite/${token}` };
  } catch (e) {
    return fail(e);
  }
}

export async function revokeInvite(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireUserManager();
    await db.invite.deleteMany({ where: { id, orgId: ctx.org.id, role: { in: assignableRoles(ctx.role, ctx.superadmin) } } });
    return done("Convite revogado");
  } catch (e) {
    return fail(e);
  }
}

export async function updateMember(id: string, data: { role?: Role; active?: boolean }): Promise<ActionResult> {
  try {
    const ctx = await requireUserManager();
    const m = await db.membership.findFirst({ where: { id, orgId: ctx.org.id } });
    if (!m) return { ok: false, error: "Usuário não encontrado" };
    if (m.userId === ctx.user.id) return { ok: false, error: "Você não pode alterar o próprio acesso" };
    // só altera quem está abaixo na hierarquia, e só para perfis que pode criar
    // só perfil e ativo/inativo: o objeto vem do navegador e poderia trazer orgId, userId ou outra coluna
    const patch: { role?: Role; active?: boolean } = {};
    if (data?.role !== undefined) {
      if (!Object.keys(ROLE_INFO).includes(data.role)) return { ok: false, error: "Perfil inválido" };
      patch.role = data.role;
    }
    if (typeof data?.active === "boolean") patch.active = data.active;
    const denied = roleDenied(ctx, m.role) ?? (patch.role ? roleDenied(ctx, patch.role) : null);
    if (denied) return { ok: false, error: denied };
    const updated = await db.membership.update({ where: { id }, data: patch, include: { user: { select: { name: true } } } });
    await audit(ctx, { action: "MEMBER_UPDATE", entity: "MEMBER", entityId: m.userId, label: updated.user.name, data: { de: { perfil: m.role, ativo: m.active }, para: { perfil: updated.role, ativo: updated.active } } });
    return done("Usuário atualizado");
  } catch (e) {
    return fail(e);
  }
}

/**
 * Concede ou retira o acesso de superadmin da plataforma de uma conta (vale em todas as empresas).
 * Só um superadmin faz isso; os e-mails fixos da plataforma continuam superadmin sempre.
 */
export async function setPlatformSuperadmin(userId: string, on: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    if (userId === ctx.user.id) return { ok: false, error: "Você não pode alterar o próprio acesso" };
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) return { ok: false, error: "Usuário não encontrado" };
    if (!on && isSuperadminEmail(user.email)) return { ok: false, error: "Esta conta é superadmin fixa da plataforma." };
    await db.user.update({ where: { id: userId }, data: { superadmin: on } });
    await audit(ctx, { action: "SUPERADMIN", entity: "MEMBER", entityId: userId, label: user.name, data: { superadmin: on } });
    return done(on ? `${user.name} agora é superadmin da plataforma` : `${user.name} deixou de ser superadmin`);
  } catch (e) {
    return fail(e);
  }
}

/**
 * Gera um link de redefinição de senha para um membro da equipe (para quem esqueceu a senha e a instalação
 * não envia e-mails, ou não tem mais acesso ao e-mail). Quem gera entrega o link à pessoa.
 * Como a senha vale para a conta inteira, uma empresa só pode gerar o link de quem participa apenas dela:
 * senão o gestor de uma empresa assumiria o acesso da pessoa nas outras.
 */
export async function createPasswordResetLink(membershipId: string): Promise<ActionResult> {
  try {
    const ctx = await requireUserManager();
    const m = await db.membership.findFirst({ where: { id: membershipId, orgId: ctx.org.id }, include: { user: { include: { memberships: { select: { orgId: true } } } } } });
    if (!m) return { ok: false, error: "Usuário não encontrado" };
    if (m.userId === ctx.user.id) return { ok: false, error: "Para trocar a própria senha, use Ajustes → Meu perfil" };
    const denied = roleDenied(ctx, m.role);
    if (denied) return { ok: false, error: denied };
    if (!ctx.superadmin) {
      if (isSuperadminUser(m.user)) return { ok: false, error: SUPERADMIN_ONLY };
      if (m.user.memberships.some((x) => x.orgId !== ctx.org.id))
        return { ok: false, error: "Esta pessoa também participa de outra empresa. Ela mesma deve redefinir a senha em “Esqueci minha senha”, na tela de login." };
    }
    const token = await createResetToken(m.userId, ctx.user.id);
    await audit(ctx, { action: "PASSWORD_RESET_LINK", entity: "MEMBER", entityId: m.userId, label: m.user.name });
    return { ok: true, id: token, message: `Link copiado. Vale por ${RESET_TTL_MINUTES} minutos e só pode ser usado uma vez.` };
  } catch (e) {
    return fail(e);
  }
}

/** Pedido de acesso feito pelo cadastro: aprovar (com o perfil escolhido) ou recusar. */
export async function answerAccessRequest(id: string, approve: boolean, role?: Role): Promise<ActionResult> {
  try {
    const ctx = await requireUserManager();
    const m = await db.membership.findFirst({ where: { id, orgId: ctx.org.id, requestedAt: { not: null }, active: false } });
    if (!m) return { ok: false, error: "Pedido não encontrado ou já respondido" };
    if (!approve) {
      await db.membership.delete({ where: { id } });
      return done("Pedido recusado");
    }
    const r = role ?? "VIEWER";
    const denied = roleDenied(ctx, r);
    if (denied) return { ok: false, error: denied };
    await db.membership.update({ where: { id }, data: { active: true, role: r, requestedAt: null } });
    return done("Acesso aprovado");
  } catch (e) {
    return fail(e);
  }
}

export async function createUserDirect(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireUserManager();
    const email = str(fd, "email")?.toLowerCase();
    const name = str(fd, "name");
    const password = str(fd, "password");
    const role = (str(fd, "role") ?? "SALES") as Role;
    if (!email || !name || !password) return { ok: false, error: "Preencha nome, e-mail e senha" };
    if (password.length < 8) return { ok: false, error: "Senha com no mínimo 8 caracteres" };
    const denied = roleDenied(ctx, role);
    if (denied) return { ok: false, error: denied };
    // a conta do superadmin da plataforma nunca é criada por uma empresa cliente
    if (isSuperadminEmail(email)) return { ok: false, error: "Este e-mail não pode ser cadastrado." };
    const current = await db.membership.findFirst({ where: { orgId: ctx.org.id, user: { email } } });
    if (current && roleDenied(ctx, current.role)) return { ok: false, error: roleDenied(ctx, current.role)! };
    let user = await db.user.findUnique({ where: { email } });
    if (!user) user = await db.user.create({ data: { email, name, passwordHash: await hashPassword(password) } });
    await db.membership.upsert({
      where: { userId_orgId: { userId: user.id, orgId: ctx.org.id } },
      create: { userId: user.id, orgId: ctx.org.id, role },
      update: { role, active: true },
    });
    return done("Usuário adicionado");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Automações ------------------------- */

export async function saveAutomation(id: string | null, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const name = str(fd, "name");
    const trigger = str(fd, "trigger");
    const action = str(fd, "action");
    if (!name || !trigger || !action) return { ok: false, error: "Preencha nome, gatilho e ação" };
    if (!(trigger in TRIGGERS) || !actionsFor(trigger).includes(action as never)) return { ok: false, error: "Esta ação não está disponível para o gatilho escolhido." };
    const stageId = trigger === "DEAL_STAGE_ENTERED" || trigger === "DEAL_STALE" ? str(fd, "stageId") : null;
    if (trigger === "DEAL_STAGE_ENTERED" && !stageId) return { ok: false, error: "Selecione a etapa" };
    if (stageId && !(await db.stage.findFirst({ where: { id: stageId, pipeline: { orgId: ctx.org.id } }, select: { id: true } }))) return { ok: false, error: "Etapa inválida" };
    if (action === "SEND_WHATSAPP" && !str(fd, "message")) return { ok: false, error: "Escreva a mensagem do WhatsApp" };
    if (trigger === "RECORD_STATUS" && (!str(fd, "moduleKey") || !str(fd, "statusName"))) return { ok: false, error: "Escolha o módulo e o status" };
    const one = <T extends string>(k: string, allowed: readonly T[], d: T) => (allowed.includes(str(fd, k) as T) ? (str(fd, k) as T) : d);
    const config: AutomationConfig = {
      days: Math.min(365, Math.max(trigger === "RECORD_DUE" ? 0 : 1, numOr(fd, "days", 1))),
      hoursBefore: Math.min(168, Math.max(1, numOr(fd, "hoursBefore", 24))),
      reminderType: str(fd, "reminderType") ?? "ANY",
      moduleKey: str(fd, "moduleKey") ?? "",
      statusName: str(fd, "statusName") ?? "",
      dueUnit: one("dueUnit", ["DAY", "HOUR"] as const, "DAY"),
      when: one("when", ["BEFORE", "ON", "AFTER"] as const, "BEFORE"),
      activityType: str(fd, "activityType") ?? "TASK",
      title: str(fd, "title") ?? undefined,
      daysOffset: numOr(fd, "daysOffset", 0),
      tag: str(fd, "tag") ?? undefined,
      ownerId: str(fd, "ownerId") ?? undefined,
      note: str(fd, "note") ?? undefined,
      lifecycle: str(fd, "lifecycle") ?? undefined,
      message: str(fd, "message")?.slice(0, 4000),
      delayValue: Math.min(10_000, Math.max(0, numOr(fd, "delayValue", 0))),
      delayUnit: one("delayUnit", ["MIN", "HOUR", "DAY"] as const, "MIN"),
      stopOnReply: fd.get("stopOnReply") === "on",
      whileInStage: fd.get("whileInStage") === "on",
      templateName: str(fd, "templateName") ?? undefined,
      templateLang: str(fd, "templateLang") ?? "pt_BR",
      templateParams: str(fd, "templateParams") ?? undefined,
      notifyTo: one("notifyTo", ["OWNER", "MANAGERS", "BOTH"] as const, "OWNER"),
    };
    const data = { name, trigger, action, stageId, config };
    if (id) await db.automation.updateMany({ where: { id, orgId: ctx.org.id }, data });
    else await db.automation.create({ data: { ...data, orgId: ctx.org.id } });
    return done("Automação salva");
  } catch (e) {
    return fail(e);
  }
}

export async function toggleAutomation(id: string, active: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    await db.automation.updateMany({ where: { id, orgId: ctx.org.id }, data: { active } });
    return done(active ? "Automação ativada" : "Automação pausada");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteAutomation(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    await db.automation.deleteMany({ where: { id, orgId: ctx.org.id } });
    return done("Automação excluída");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Metas ------------------------- */

export async function saveGoal(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("MANAGER");
    const period = str(fd, "period");
    if (!period || !/^\d{4}-\d{2}$/.test(period)) return { ok: false, error: "Período inválido" };
    const userId = str(fd, "userId");
    const metric = str(fd, "metric") ?? "REVENUE";
    const target = moneyOf(fd, "target");
    const existing = await db.goal.findFirst({ where: { orgId: ctx.org.id, period, metric, userId } });
    if (existing) await db.goal.update({ where: { id: existing.id }, data: { target } });
    else await db.goal.create({ data: { orgId: ctx.org.id, period, metric, userId, target } });
    return done("Meta salva");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("MANAGER");
    await db.goal.deleteMany({ where: { id, orgId: ctx.org.id } });
    return done("Meta removida");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Perfil ------------------------- */

export async function updateProfile(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireContext();
    const name = str(fd, "name");
    const current = str(fd, "currentPassword");
    const next = str(fd, "newPassword");
    const data: { name?: string; avatarColor?: string; phone?: string | null; passwordHash?: string; passwordChangedAt?: Date } = {};
    if (name) data.name = name;
    data.avatarColor = str(fd, "avatarColor") ?? undefined;
    data.phone = str(fd, "phone");
    if (next) {
      if (next.length < 8) return { ok: false, error: "A nova senha deve ter pelo menos 8 caracteres" };
      const user = await db.user.findUniqueOrThrow({ where: { id: ctx.user.id } });
      if (!current) return { ok: false, error: "Senha atual incorreta" };
      // mesma contagem da entrada: uma sessão aberta em mãos erradas não pode testar senhas sem limite
      const guard = await guardPassword(user.email);
      if (guard.refusal) return { ok: false, error: guard.refusal };
      if (!(await checkPassword(current, user.passwordHash))) return { ok: false, error: "Senha atual incorreta" };
      await guard.passed();
      data.passwordHash = await hashPassword(next);
      // encerra as sessões abertas em outros aparelhos; esta é renovada logo abaixo
      data.passwordChangedAt = new Date();
    }
    await db.user.update({ where: { id: ctx.user.id }, data });
    if (data.passwordChangedAt) await startSession(ctx.user.id, ctx.org.id);
    return done("Perfil atualizado");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Lixeira ------------------------- */

/** Restaura um registro excluído (gestores e acima). */
export async function restoreTrashItem(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("MANAGER");
    const r = await restoreFromTrash(ctx, id);
    return done(`“${r.label}” restaurado`);
  } catch (e) {
    return fail(e);
  }
}

/** Exclui de vez, sem volta (administradores e acima). */
export async function purgeTrashItem(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const label = await purgeFromTrash(ctx, id);
    return done(`“${label}” excluído definitivamente`);
  } catch (e) {
    return fail(e);
  }
}
