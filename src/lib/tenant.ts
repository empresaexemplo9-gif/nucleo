import "server-only";
import { db } from "./db";
import { ownerScope, type Ctx } from "./auth";

/**
 * Validações de isolamento entre empresas e de posse dos registros.
 * Todo ID que chega do navegador e aponta para outro registro (contato, empresa, negócio, responsável)
 * precisa ser conferido aqui antes de ser gravado: sem isso, um ID de outra empresa vincularia dados entre clientes.
 */

/** Contato da empresa atual (ou null quando vazio); erro se o ID for de outra empresa. */
export async function orgContactId(orgId: string, id: string | null | undefined) {
  if (!id) return null;
  const r = await db.contact.findFirst({ where: { id, orgId }, select: { id: true } });
  if (!r) throw new Error("Contato inválido");
  return r.id;
}

/** Empresa (cliente) da empresa atual (ou null quando vazio); erro se o ID for de outra empresa. */
export async function orgCompanyId(orgId: string, id: string | null | undefined) {
  if (!id) return null;
  const r = await db.company.findFirst({ where: { id, orgId }, select: { id: true } });
  if (!r) throw new Error("Empresa inválida");
  return r.id;
}

/** Negócio da empresa atual e visível para o usuário (ou null quando vazio). */
export async function orgDealId(ctx: Ctx, id: string | null | undefined) {
  if (!id) return null;
  const r = await db.deal.findFirst({ where: { id, orgId: ctx.org.id, ...ownerScope(ctx) }, select: { id: true } });
  if (!r) throw new Error("Negócio inválido");
  return r.id;
}

/**
 * Membro ativo da empresa atual (ou null quando vazio); erro para qualquer outra pessoa.
 * `keep` é o responsável já gravado: mantê-lo é sempre aceito, mesmo que a pessoa tenha saído da equipe.
 */
export async function orgMemberId(orgId: string, userId: string | null | undefined, keep?: string | null) {
  if (!userId) return null;
  if (keep && userId === keep) return userId;
  const m = await db.membership.findFirst({ where: { orgId, userId, active: true }, select: { userId: true } });
  if (!m) throw new Error("Responsável inválido");
  return m.userId;
}

/** Com a visibilidade "apenas os próprios registros", vendedores só alteram o que é deles. */
export function canTouchOwned(ctx: Ctx, ownerId: string | null | undefined) {
  const scope = ownerScope(ctx);
  return !scope.ownerId || ownerId === scope.ownerId;
}

export function assertOwned(ctx: Ctx, ownerId: string | null | undefined) {
  if (!canTouchOwned(ctx, ownerId)) throw new Error("Você só pode alterar os próprios registros");
}
