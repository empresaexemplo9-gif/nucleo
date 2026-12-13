import "server-only";
import { randomBytes } from "crypto";
import type { Prisma, WhatsappAccount } from "@prisma/client";
import { db } from "../db";
import { flowReplySummary, flowSchedule, toOption, type FlowDeps } from "./flow-logic";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newProtocol(prefix: string) {
  const bytes = randomBytes(6);
  return `${prefix}-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("")}`;
}

/** Dependências do Flow ligadas ao banco da empresa dona do número. */
export async function flowDeps(account: WhatsappAccount): Promise<FlowDeps> {
  const org = await db.organization.findUniqueOrThrow({ where: { id: account.orgId }, select: { name: true, slug: true, timezone: true } });
  const prefix = (org.slug.replace(/[^a-z0-9]/gi, "").slice(0, 6) || "PED").toUpperCase();
  return {
    greeting: `Olá! Como a ${org.name} pode ajudar?`.slice(0, 80),
    services: async () => {
      const products = await db.product.findMany({ where: { orgId: account.orgId, active: true }, orderBy: { name: "asc" }, take: 200, select: { id: true, name: true, description: true } });
      if (!products.length) return [toOption("geral", "Atendimento geral", "Conte o que você precisa e indicamos a melhor solução.")];
      return products.map((p) => toOption(p.id, p.name, p.description));
    },
    schedule: () => flowSchedule(new Date(), org.timezone, account.sendStart, account.sendEnd),
    save: async (action, data, flowToken) => {
      for (let i = 0; i < 5; i++) {
        const protocol = newProtocol(prefix);
        try {
          await db.whatsappFlowSubmission.create({ data: { orgId: account.orgId, protocol, action, data: data as Prisma.InputJsonValue, flowToken: flowToken?.slice(0, 200) } });
          return protocol;
        } catch (e) {
          if ((e as { code?: string }).code !== "P2002") throw e; // protocolo repetido: tenta outro
        }
      }
      throw new Error("Não foi possível gerar o protocolo");
    },
    status: async (protocol) => {
      const s = await db.whatsappFlowSubmission.findUnique({ where: { orgId_protocol: { orgId: account.orgId, protocol } }, select: { protocol: true, status: true, action: true } });
      return s;
    },
  };
}

/** Resposta final do Flow (mensagem nfm_reply): texto para a caixa de entrada com os dados do pedido. */
export async function describeFlowReply(orgId: string, responseJson: string | undefined) {
  const { protocol } = flowReplySummary(responseJson);
  const sub = protocol ? await db.whatsappFlowSubmission.findUnique({ where: { orgId_protocol: { orgId, protocol } }, select: { data: true } }) : null;
  return flowReplySummary(responseJson, (sub?.data ?? null) as Record<string, string> | null);
}

/** Liga o pedido à conversa do cliente que respondeu. */
export async function linkFlowSubmission(orgId: string, protocol: string | null, conversationId: string) {
  if (!protocol) return;
  await db.whatsappFlowSubmission.updateMany({ where: { orgId, protocol, conversationId: null }, data: { conversationId } });
}
