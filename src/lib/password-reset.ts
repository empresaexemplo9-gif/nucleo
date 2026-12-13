import "server-only";
import { createHash, randomBytes } from "crypto";
import { headers } from "next/headers";
import { db } from "./db";
import { hashPassword } from "./auth";

/** Validade do link de redefinição. */
export const RESET_TTL_MINUTES = 60;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Cria um link de uso único. Só o hash do token fica no banco: quem ler o banco não consegue usar o link. */
export async function createResetToken(userId: string, createdById?: string) {
  const token = randomBytes(32).toString("base64url");
  await db.passwordReset.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60_000), createdById: createdById ?? null },
  });
  return token;
}

/** Pedido válido (existe, não foi usado e não expirou), ou null. */
export async function findReset(token: string) {
  if (!token || token.length > 200) return null;
  const r = await db.passwordReset.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: { select: { id: true, name: true, email: true } } } });
  if (!r || r.usedAt || r.expiresAt < new Date()) return null;
  return r;
}

/** Troca a senha com um link válido. O link é consumido de forma atômica (dois envios simultâneos: só um vale). */
export async function consumeReset(token: string, password: string) {
  const r = await findReset(token);
  if (!r) return null;
  const now = new Date();
  const claimed = await db.passwordReset.updateMany({ where: { id: r.id, usedAt: null }, data: { usedAt: now } });
  if (!claimed.count) return null;
  await db.$transaction([
    // passwordChangedAt derruba todas as sessões abertas desta conta
    db.user.update({ where: { id: r.userId }, data: { passwordHash: await hashPassword(password), passwordChangedAt: now } }),
    db.passwordReset.updateMany({ where: { userId: r.userId, usedAt: null }, data: { usedAt: now } }),
  ]);
  return r.user;
}

/**
 * Endereço público do sistema para montar o link. O domínio da requisição só é aceito se for conhecido
 * (APP_URL, domínios da Vercel ou domínio próprio de uma empresa): assim um cabeçalho Host forjado não
 * consegue fazer o e-mail apontar para outro site.
 */
export async function publicBaseUrl() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0]!.trim().toLowerCase();
  const hostOf = (u?: string) => (u ? u.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase() : "");
  const known = [hostOf(process.env.APP_URL), hostOf(process.env.VERCEL_PROJECT_PRODUCTION_URL), hostOf(process.env.VERCEL_URL), hostOf(process.env.VERCEL_BRANCH_URL)].filter(Boolean);
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  if (host && (known.includes(host) || (local && process.env.VERCEL !== "1") || (await db.organization.findFirst({ where: { customDomain: host }, select: { id: true } }))))
    return `${local ? "http" : "https"}://${host}`;
  const fallback = process.env.APP_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || "";
  if (!fallback) return "";
  return /^https?:\/\//.test(fallback) ? fallback.replace(/\/$/, "") : `https://${fallback}`;
}
