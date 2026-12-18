import { timingSafeEqual } from "crypto";
import { revalidatePath } from "next/cache";
import { gatewayEffect } from "@/lib/client-billing";
import { applyGatewayEvent } from "@/lib/client-gateway";

/**
 * Avisos do Asaas (pagamento recebido, estornado, cobrança apagada).
 * O Asaas envia o token configurado no cabeçalho `asaas-access-token`; sem ele, nada é processado.
 */
export async function POST(req: Request) {
  const secret = process.env.ASAAS_WEBHOOK_TOKEN ?? "";
  const got = req.headers.get("asaas-access-token") ?? "";
  if (secret.length < 32 || got.length !== secret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(secret))) return new Response("Não autorizado", { status: 401 });
  const body = (await req.json().catch(() => null)) as { id?: unknown; event?: unknown; dateCreated?: unknown; payment?: { id?: unknown } } | null;
  const event = typeof body?.event === "string" ? body.event : "";
  const payment = body?.payment;
  // avisos que não são de cobrança (ou sem identificador) são aceitos e ignorados, para a fila do Asaas não parar
  if (!event.startsWith("PAYMENT_") || !payment || typeof payment.id !== "string") return Response.json({ ok: true, ignored: true });
  // falha ao gravar responde 500 de propósito: o Asaas reenvia, e o identificador do evento evita processar em dobro
  const result = await applyGatewayEvent(
    { id: typeof body?.id === "string" ? body.id : undefined, event, dateCreated: typeof body?.dateCreated === "string" ? body.dateCreated : undefined, payment: payment as { id: string } },
    gatewayEffect(event),
  );
  if (!["ignorada", "repetida", "note"].includes(result)) revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
