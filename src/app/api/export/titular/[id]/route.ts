import { apiContext, hasRole } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { titularData } from "@/lib/privacy";

/** Exporta tudo o que a empresa guarda sobre um contato (direito de acesso e portabilidade, LGPD). Só administradores. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await apiContext();
  if (!ctx) return new Response("Não autorizado", { status: 401 });
  if (!hasRole(ctx, "ADMIN")) return new Response("Somente administradores", { status: 403 });
  const { id } = await params;
  const data = await titularData(ctx.org.id, id);
  if (!data) return new Response("Não encontrado", { status: 404 });
  await audit(ctx, { action: "EXPORT", entity: "CONTACT", entityId: id, label: "Dados pessoais de um titular" });
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="dados-do-titular-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "private, no-store" },
  });
}
