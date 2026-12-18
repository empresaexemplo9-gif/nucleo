import "server-only";
import { headers } from "next/headers";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

export const AUDIT_ACTIONS: Record<string, string> = {
  DELETE: "Excluiu",
  RESTORE: "Restaurou",
  PURGE: "Excluiu definitivamente",
  ERASE: "Apagou dados pessoais",
  MERGE: "Mesclou duplicados",
  WHATSAPP_CONNECT: "Conectou o WhatsApp",
  CLIENT_CREATE: "Cadastrou cliente",
  CLIENT_STATUS: "Alterou acesso do cliente",
  CLIENT_CHARGE: "Alterou cobrança",
  EXPORT: "Exportou",
  MEMBER_UPDATE: "Alterou acesso",
  MEMBER_ADD: "Adicionou usuário",
  PASSWORD_RESET_LINK: "Gerou link de senha",
  SUPERADMIN: "Alterou superadmin",
};
export const AUDIT_ENTITIES: Record<string, string> = { DEAL: "Negócio", CONTACT: "Contato", COMPANY: "Empresa", RECORD: "Registro", MEMBER: "Usuário", EXPORT: "Exportação", WHATSAPP: "WhatsApp", CLIENT: "Cliente" };

type Actor = { org: { id: string }; user: { id: string; name: string } };

/**
 * Grava uma linha no registro de auditoria. Nunca derruba a ação principal: se a gravação falhar,
 * o erro vai para o log do servidor e a operação do usuário segue.
 * Dentro de uma transação, passe `tx` para o registro só existir se a operação for confirmada.
 */
export async function audit(
  actor: Actor,
  entry: { action: keyof typeof AUDIT_ACTIONS | string; entity: string; entityId?: string | null; label?: string | null; data?: Prisma.InputJsonValue },
  tx?: Prisma.TransactionClient,
) {
  const row = {
    orgId: actor.org.id,
    userId: actor.user.id,
    userName: actor.user.name,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ?? null,
    label: entry.label?.slice(0, 200) ?? null,
    data: entry.data,
    ip: await clientIp(),
  };
  if (tx) return tx.auditLog.create({ data: row });
  try {
    await db.auditLog.create({ data: row });
  } catch (e) {
    console.error("Falha ao gravar o registro de auditoria", e);
  }
}

async function clientIp() {
  try {
    const h = await headers();
    return (h.get("x-forwarded-for") ?? "").split(",")[0]!.trim().slice(0, 60) || null;
  } catch {
    return null; // fora de uma requisição (agendador)
  }
}
