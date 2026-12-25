/**
 * Configuração do Next que protege as respostas: cabeçalhos de segurança e otimizador de imagens fechado.
 * Estes testes existem para que uma edição futura do next.config.ts não desfaça a proteção sem ninguém notar.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import config from "../next.config";

type Rule = { source: string; headers: { key: string; value: string }[] };

async function rules(): Promise<Rule[]> {
  assert.equal(typeof config.headers, "function", "next.config.ts precisa definir headers()");
  return (await config.headers!()) as Rule[];
}
const valueOf = (list: Rule[], source: string, key: string) => list.find((r) => r.source === source)?.headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;

test("todas as respostas levam os cabeçalhos de proteção", async () => {
  const list = await rules();
  assert.equal(valueOf(list, "/:path*", "X-Content-Type-Options"), "nosniff");
  assert.equal(valueOf(list, "/:path*", "X-Frame-Options"), "SAMEORIGIN");
  assert.equal(valueOf(list, "/:path*", "Referrer-Policy"), "strict-origin-when-cross-origin");
});

test("câmera e localização continuam liberadas na própria origem (assinatura de contratos)", async () => {
  const policy = valueOf(await rules(), "/:path*", "Permissions-Policy") ?? "";
  assert.match(policy, /camera=\(self\)/);
  assert.match(policy, /geolocation=\(self\)/);
});

test("as telas não podem ser embutidas por outros sites, e as rotas de arquivo mantêm a política própria", async () => {
  const list = await rules();
  const csp = list.find((r) => r.headers.some((h) => h.key === "Content-Security-Policy"));
  assert.ok(csp, "falta a regra de Content-Security-Policy");
  assert.match(csp.headers.find((h) => h.key === "Content-Security-Policy")!.value, /frame-ancestors 'self'/);
  // /api fica de fora: /api/files define a política que impede SVG enviado por usuário de executar script
  const re = new RegExp(`^${csp.source.replace("/((?!api/).*)", "/(?!api/).*")}$`);
  assert.ok(re.test("/login") && re.test("/deals/abc"));
  assert.ok(!re.test("/api/files/abc"));
});

test("o otimizador de imagens não aceita endereços externos quaisquer", () => {
  const patterns = config.images?.remotePatterns ?? [];
  for (const p of patterns) {
    const host = p instanceof URL ? p.hostname : p.hostname;
    assert.ok(!host.includes("*"), `padrão remoto aberto demais: ${host}`);
  }
});
