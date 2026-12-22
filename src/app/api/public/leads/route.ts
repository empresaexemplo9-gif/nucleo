import { timingSafeEqual } from "crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { intakeLead, parseLead } from "@/lib/lead-intake";

/**
 * Entrada de leads do site/portfólio da DRAP. Chamada de servidor para servidor, nunca do navegador.
 *
 * Todos os leads caem em UMA empresa, fixada no ambiente (não vem no pedido, então quem tem o segredo
 * não consegue escrever em outra empresa):
 *   LEADS_INTAKE_TOKEN  segredo enviado em `Authorization: Bearer …` (32 caracteres ou mais)
 *   LEADS_INTAKE_ORG    identificador (slug) ou id da empresa que recebe os leads
 *   LEADS_INTAKE_ORIGIN nome da origem que aparece no histórico (opcional; padrão "site")
 *
 * Corpo (JSON): externalId, name, email, phone, whatsapp, company, interest, message, source,
 * channels { instagram, telegram, linkedin… }, createDeal. É preciso ao menos um meio de contato.
 */
export async function POST(req: Request) {
  const secret = process.env.LEADS_INTAKE_TOKEN ?? "";
  const slug = (process.env.LEADS_INTAKE_ORG ?? "").trim();
  if (secret.length < 32 || !slug) return Response.json({ error: "Entrada de leads não configurada." }, { status: 503 });
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (got.length !== secret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(secret))) return Response.json({ error: "Não autorizado." }, { status: 401 });

  const raw = await req.text().catch(() => "");
  if (raw.length > 32_000) return Response.json({ error: "Conteúdo grande demais." }, { status: 413 });
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }
  const parsed = parseLead(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 422 });

  const org = await db.organization.findFirst({ where: { OR: [{ slug }, { id: slug }] }, select: { id: true } });
  if (!org) return Response.json({ error: "Empresa de destino não encontrada." }, { status: 503 });

  // falha ao gravar responde 500 de propósito: o site guarda o lead e reenvia; o externalId evita gravar em dobro
  const result = await intakeLead(org.id, parsed.lead, (process.env.LEADS_INTAKE_ORIGIN ?? "").trim().slice(0, 40) || "site");
  if (!result.repeated) revalidatePath("/", "layout");
  return Response.json({ ok: true, ...result }, { status: result.repeated ? 200 : 201 });
}
