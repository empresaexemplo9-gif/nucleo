import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { db } from "./db";
import { SESSION_COOKIE, signSession, verifySession } from "./session";
import { resolveLabels, resolveSettings } from "./labels";
import { isSuperadminUser, SUPERADMIN_ONLY } from "./superadmin";
import { canFinance, canManageUsers, RANK, ROLE_INFO } from "./roles";

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function checkPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

let decoyHash: Promise<string> | undefined;
/**
 * Confere a senha de quem está entrando. Um e-mail sem conta passa pela mesma comparação, contra um hash
 * descartável: sem isso, a resposta chegava muito mais rápido e revelava quais e-mails têm cadastro no sistema.
 */
export async function checkLogin(user: { passwordHash: string } | null, pw: string) {
  const matches = await bcrypt.compare(pw, user?.passwordHash ?? (await (decoyHash ??= bcrypt.hash(randomBytes(18).toString("base64"), 10))));
  return !!user && matches;
}

export async function startSession(uid: string, oid: string) {
  const token = await signSession({ uid, oid });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export const getContext = cache(async () => {
  const jar = await cookies();
  const s = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const membership = await db.membership.findUnique({
    where: { userId_orgId: { userId: s.uid, orgId: s.oid } },
    include: { user: true, org: { include: { clientAccount: { select: { status: true } } } } },
  });
  let user = membership?.active ? membership.user : null;
  let org = membership?.active ? membership.org : null;
  let role: Role | null = membership?.active ? membership.role : null;
  // superadmin entra em qualquer empresa cliente, mesmo sem fazer parte da equipe
  const sa = membership?.user ?? (await db.user.findUnique({ where: { id: s.uid } }));
  // senha trocada depois da emissão desta sessão: ela deixa de valer (o cookie de outro aparelho ou roubado cai)
  if (sa?.passwordChangedAt && s.iat * 1000 < sa.passwordChangedAt.getTime() - 5000) return null;
  const superadmin = isSuperadminUser(sa);
  if (superadmin && sa) {
    user = sa;
    org = org ?? (await db.organization.findUnique({ where: { id: s.oid }, include: { clientAccount: { select: { status: true } } } }));
    role = "OWNER";
  }
  if (!user || !org || !role) return null;
  return {
    user: { id: user.id, name: user.name, email: user.email, avatarColor: user.avatarColor },
    org,
    role,
    superadmin,
    /**
     * Acesso do cliente ainda não liberado ou suspenso pela DRAP (contrato pendente ou inadimplência).
     * Empresa sem conta de cliente registrada é ativa. O superadmin nunca é bloqueado.
     */
    blocked: !superadmin && !!org.clientAccount && org.clientAccount.status !== "ACTIVE" ? (org.clientAccount.status as "PENDING" | "SUSPENDED") : null,
    /** Superadmin dentro de uma empresa da qual não é membro (implantação/demonstração). */
    visiting: superadmin && !membership?.active,
    labels: resolveLabels(org.labels),
    settings: resolveSettings(org.settings),
  };
});

export type Ctx = NonNullable<Awaited<ReturnType<typeof getContext>>>;

export async function requireContext(): Promise<Ctx> {
  const ctx = await getContext();
  if (!ctx) redirect("/api/logout");
  // cliente sem acesso liberado não abre nenhuma tela nem executa nenhuma ação
  if (ctx.blocked) redirect("/acesso");
  return ctx;
}

/** Para rotas de API: o contexto, ou null quando não há sessão ou o acesso do cliente não está liberado. */
export async function apiContext() {
  const ctx = await getContext();
  return ctx && !ctx.blocked ? ctx : null;
}

export function hasRole(ctx: Ctx, min: Role) {
  return RANK[ctx.role] >= RANK[min];
}

export async function requireRole(min: Role) {
  const ctx = await requireContext();
  if (!hasRole(ctx, min)) throw new Error("Você não tem permissão para esta ação.");
  return ctx;
}

/** Gestão de usuários: superadmin, administradores e gestores. */
export async function requireUserManager() {
  const ctx = await requireContext();
  if (!canManageUsers(ctx.role, ctx.superadmin)) throw new Error("Você não tem permissão para gerenciar usuários.");
  return ctx;
}

/** Parte financeira da plataforma: administradores e financeiro. */
export async function requireFinance() {
  const ctx = await requireContext();
  if (!canFinance(ctx.role, ctx.superadmin)) throw new Error("Somente o financeiro ou a administração pode fazer esta alteração.");
  return ctx;
}

/** Função do CRM fora do plano da empresa: a página responde como inexistente. */
export function requireFeature(ctx: Ctx, key: keyof Ctx["settings"]["modules"]) {
  if (!ctx.settings.modules[key]) notFound();
}

/** Identidade visual e módulos: só o superadmin da plataforma altera. */
export async function requireSuperadmin() {
  const ctx = await requireContext();
  if (!ctx.superadmin) throw new Error(SUPERADMIN_ONLY);
  return ctx;
}

/** Filtro de visibilidade: vendedores podem ver apenas os próprios registros, conforme configuração. */
export function ownerScope(ctx: Ctx): { ownerId?: string } {
  if (ctx.settings.visibility === "OWN" && ctx.role === "SALES") return { ownerId: ctx.user.id };
  return {};
}

export const ROLE_LABELS: Record<Role, string> = Object.fromEntries(Object.entries(ROLE_INFO).map(([k, v]) => [k, v.label])) as Record<Role, string>;
