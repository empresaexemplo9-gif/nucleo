import "server-only";
import { db } from "./db";
import { audit } from "./audit";
import { normalizePhone } from "./whatsapp/phone";

/**
 * Direitos do titular (LGPD) sobre os dados de um contato: exportar tudo o que a empresa guarda sobre ele
 * e apagar de forma definitiva, sem passar pela lixeira.
 * A empresa cliente é a controladora dos dados; estas rotinas são a ferramenta para ela atender ao pedido.
 */
type Actor = { org: { id: string }; user: { id: string; name: string } };

/** Conversas do WhatsApp do contato: pelo vínculo ou pelo número (conversa antiga pode ter ficado sem vínculo). */
function conversationsWhere(orgId: string, c: { id: string; phone: string | null; whatsapp: string | null }) {
  const phones = [...new Set([normalizePhone(c.phone), normalizePhone(c.whatsapp)].filter((p): p is string => !!p))];
  return { orgId, OR: [{ contactId: c.id }, ...(phones.length ? [{ phone: { in: phones } }] : [])] };
}

/** Tudo o que a empresa guarda sobre o titular, em formato legível por máquina. */
export async function titularData(orgId: string, contactId: string) {
  const c = await db.contact.findFirst({ where: { id: contactId, orgId }, include: { company: { select: { name: true } }, owner: { select: { name: true } } } });
  if (!c) return null;
  const [deals, activities, notes, conversations, records, proposals, contracts] = await Promise.all([
    db.deal.findMany({ where: { orgId, contactId }, select: { title: true, value: true, status: true, createdAt: true, closedAt: true, lostReason: true } }),
    db.activity.findMany({ where: { orgId, contactId }, select: { type: true, title: true, description: true, dueAt: true, done: true, createdAt: true } }),
    db.note.findMany({ where: { orgId, contactId }, select: { content: true, createdAt: true } }),
    db.whatsappConversation.findMany({ where: conversationsWhere(orgId, c), select: { phone: true, optedOut: true, createdAt: true, messages: { orderBy: { createdAt: "asc" }, select: { direction: true, body: true, status: true, createdAt: true } } } }),
    db.moduleRecord.findMany({ where: { orgId, contactId }, select: { title: true, data: true, createdAt: true, module: { select: { name: true } } } }),
    db.proposal.findMany({ where: { orgId, contactId }, select: { title: true, status: true, totalOnce: true, totalMonthly: true, acceptedName: true, acceptedEmail: true, acceptedDoc: true, acceptedAt: true, createdAt: true } }),
    db.contract.findMany({ where: { orgId, contactId }, select: { title: true, status: true, createdAt: true, signers: { select: { name: true, email: true, document: true, status: true, signedAt: true } } } }),
  ]);
  return {
    gerado_em: new Date().toISOString(),
    cadastro: { nome: c.name, email: c.email, telefone: c.phone, whatsapp: c.whatsapp, cargo: c.position, empresa: c.company?.name ?? null, origem: c.source, ciclo: c.lifecycle, aniversario: c.birthday, etiquetas: c.tags, campos: c.customFields, responsavel: c.owner?.name ?? null, criado_em: c.createdAt },
    negocios: deals.map((d) => ({ ...d, value: Number(d.value) })),
    atividades: activities,
    notas: notes,
    conversas_whatsapp: conversations,
    registros: records.map((r) => ({ modulo: r.module.name, titulo: r.title, dados: r.data, criado_em: r.createdAt })),
    propostas: proposals.map((p) => ({ ...p, totalOnce: Number(p.totalOnce), totalMonthly: Number(p.totalMonthly) })),
    contratos: contracts,
  };
}

/**
 * Apaga de vez o contato e o que é pessoal dele: cadastro, conversas e mensagens do WhatsApp, atividades,
 * notas e histórico. Não passa pela lixeira e remove o que já estivesse nela.
 * Ficam, sem o vínculo: negócios, propostas, contratos e registros de módulos — documentos da empresa que
 * podem ter prazo legal de guarda (ex.: contrato assinado, prontuário). O resultado informa quantos ficaram,
 * para a empresa decidir o que fazer com cada um.
 * A auditoria registra o ato sem guardar o nome do titular.
 */
export async function eraseTitular(actor: Actor, contactId: string) {
  const orgId = actor.org.id;
  return db.$transaction(
    async (tx) => {
      const c = await tx.contact.findFirst({ where: { id: contactId, orgId }, select: { id: true, phone: true, whatsapp: true } });
      if (!c) throw new Error("Contato não encontrado");
      const kept = {
        negocios: await tx.deal.count({ where: { orgId, contactId } }),
        propostas: await tx.proposal.count({ where: { orgId, contactId } }),
        contratos: await tx.contract.count({ where: { orgId, contactId } }),
        registros: await tx.moduleRecord.count({ where: { orgId, contactId } }),
      };
      const convWhere = conversationsWhere(orgId, c);
      const mensagens = await tx.whatsappMessage.count({ where: { conversation: convWhere } });
      const conversas = (await tx.whatsappConversation.deleteMany({ where: convWhere })).count;
      const atividades = await tx.activity.count({ where: { orgId, contactId } });
      const notas = await tx.note.count({ where: { orgId, contactId } });
      await tx.trashItem.deleteMany({ where: { orgId, entity: "CONTACT", entityId: contactId } });
      await tx.contact.delete({ where: { id: contactId } });
      const apagado = { conversas, mensagens, atividades, notas };
      await audit(actor, { action: "ERASE", entity: "CONTACT", entityId: contactId, label: "Dados pessoais de um titular", data: { apagado, mantido_sem_vinculo: kept } }, tx);
      return { apagado, mantido: kept };
    },
    { timeout: 30000, maxWait: 10000 },
  );
}
