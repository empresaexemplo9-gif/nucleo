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
  const body = (await req.json().catch(() => null)) as { event?: unknown; payment?: { id?: unknown } } | null;
  const event = typeof body?.event === "string" ? body.event : "";
  const payment = body?.payment;
  // avisos que não são de cobrança (ou sem identificador) são aceitos e ignorados, para a fila do Asaas não parar
  if (!event.startsWith("PAYMENT_") || !payment || typeof payment.id !== "string") return Response.json({ ok: true, ignored: true });
  const result = await applyGatewayEvent(event, payment as { id: string }, gatewayEffect(event));
  if (result !== "ignorada" && result !== "none") revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
