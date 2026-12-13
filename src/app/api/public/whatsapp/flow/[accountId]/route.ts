import { createHmac, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { decryptFlowRequest, encryptFlowResponse, FlowDecryptError, type FlowEnvelope } from "@/lib/whatsapp/flow-crypto";
import { handleFlowRequest, type FlowRequest } from "@/lib/whatsapp/flow-logic";
import { flowDeps } from "@/lib/whatsapp/flow-service";

export const maxDuration = 10;

/**
 * Endpoint de WhatsApp Flows de uma empresa. A Meta envia os dados cifrados com a chave pública
 * gerada em Configurações → WhatsApp e assina a requisição com o segredo do app.
 */
export async function POST(req: Request, { params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  const account = await db.whatsappAccount.findUnique({ where: { id: accountId } });
  if (!account || !account.active || !account.flowPrivateKeyEnc) return new Response("Endpoint não configurado", { status: 404 });

  const raw = await req.text();
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const expected = "sha256=" + createHmac("sha256", decrypt(account.appSecretEnc)).update(raw).digest("hex");
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return new Response("Assinatura inválida", { status: 432 });

  let envelope: FlowEnvelope;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }

  let opened: ReturnType<typeof decryptFlowRequest>;
  try {
    opened = decryptFlowRequest(envelope, decrypt(account.flowPrivateKeyEnc));
  } catch (e) {
    if (e instanceof FlowDecryptError) return new Response("Falha ao decifrar", { status: 421 });
    throw e;
  }

  try {
    const response = await handleFlowRequest(opened.payload as FlowRequest, await flowDeps(account));
    return new Response(encryptFlowResponse(response, opened.aesKey, opened.iv), { headers: { "Content-Type": "text/plain" } });
  } catch (e) {
    console.error("Falha no endpoint do Flow", e);
    return new Response("Erro ao processar o Flow", { status: 500 });
  }
}
