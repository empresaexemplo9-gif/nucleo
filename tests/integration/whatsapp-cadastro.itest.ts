/**
 * Cadastro incorporado da Meta: retorno com código, escolha do número e conexão.
 * A API da Meta é imitada por um servidor local (WHATSAPP_GRAPH_URL), então o teste cobre a nossa lógica,
 * não o comportamento real da Meta.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { actAs, cleanup, db, load, makeOrg, type TestOrg } from "./harness";

let wa: typeof import("../../src/actions/whatsapp");
let crypto: typeof import("../../src/lib/crypto");
let webhook: typeof import("../../src/app/api/public/whatsapp/webhook/route");
let A: TestOrg;
let B: TestOrg;
let server: Server;
const calls: string[] = [];

/** Meta de mentira: dois códigos válidos (um token do nosso app, outro de app alheio). */
const TOKENS: Record<string, { app: string; wabas: string[] }> = { "token-bom": { app: "111", wabas: ["waba1"] }, "token-de-outro-app": { app: "999", wabas: ["waba1"] } };
const PHONES: Record<string, { id: string; display_phone_number: string; verified_name: string }[]> = {
  waba1: [
    { id: "5001", display_phone_number: "+55 62 98888-0001", verified_name: "Loja Um" },
    { id: "5002", display_phone_number: "+55 62 98888-0002", verified_name: "Loja Dois" },
  ],
};

before(async () => {
  server = createServer((req, res) => {
    const u = new URL(req.url!, "http://x");
    const path = u.pathname.replace(/^\//, "");
    const bearer = (req.headers.authorization ?? "").replace("Bearer ", "");
    const token = u.searchParams.get("access_token") ?? bearer;
    calls.push(`${req.method} ${path}`);
    const send = (status: number, body: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    if (path === "oauth/access_token") {
      if (u.searchParams.get("client_id") !== "111" || u.searchParams.get("client_secret") !== "segredo-do-app") return send(400, { error: { message: "app inválido" } });
      const code = u.searchParams.get("code");
      // a Meta de mentira exige a URL de retorno, como no fluxo com página de retorno
      if (!u.searchParams.get("redirect_uri")) return send(400, { error: { message: "redirect_uri ausente" } });
      return code === "codigo-bom" ? send(200, { access_token: "token-bom" }) : code === "codigo-de-outro-app" ? send(200, { access_token: "token-de-outro-app" }) : send(400, { error: { message: "código expirado" } });
    }
    if (path === "debug_token") {
      const t = TOKENS[u.searchParams.get("input_token") ?? ""];
      if (token !== "111|segredo-do-app") return send(400, { error: { message: "credencial do app inválida" } });
      return send(200, { data: t ? { is_valid: true, app_id: t.app, granular_scopes: [{ scope: "whatsapp_business_management", target_ids: t.wabas }] } : { is_valid: false } });
    }
    const m = /^(\w+)\/(phone_numbers|subscribed_apps)$/.exec(path);
    if (m && TOKENS[token]) return m[2] === "phone_numbers" ? send(200, { data: PHONES[m[1]!] ?? [] }) : send(200, { success: true });
    const phone = Object.values(PHONES).flat().find((p) => p.id === path);
    if (phone && TOKENS[token]) return send(200, phone);
    return send(404, { error: { message: "não encontrado" } });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.WHATSAPP_GRAPH_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  process.env.META_APP_ID = "111";
  process.env.META_APP_SECRET = "segredo-do-app";
  process.env.WHATSAPP_VERIFY_TOKEN = "token-de-verificacao-compartilhado";
  await load();
  wa = await import("../../src/actions/whatsapp");
  crypto = await import("../../src/lib/crypto");
  webhook = await import("../../src/app/api/public/whatsapp/webhook/route");
  A = await makeOrg("Rho");
  B = await makeOrg("Tau");
});
after(async () => {
  await new Promise((r) => server.close(r));
  await cleanup();
});

test("retorno do cadastro: lista os números compartilhados e só conecta depois da confirmação", async () => {
  await actAs(A.owner.id, A.org.id);
  const start = await wa.startEmbeddedSignup("codigo-bom");
  assert.equal(start.ok, true, !start.ok ? start.error : "");
  if (!start.ok) return;
  assert.deepEqual(start.numbers.map((n) => n.id), ["5001", "5002"]);
  assert.ok(!start.ticket.includes("token-bom"), "o token não trafega em claro");
  assert.equal(await db.whatsappAccount.count({ where: { orgId: A.org.id } }), 0, "nada é conectado antes da confirmação");

  const fin = await wa.finishEmbeddedSignup(start.ticket, "5001");
  assert.equal(fin.ok, true, !fin.ok ? fin.error : "");
  const acc = await db.whatsappAccount.findUniqueOrThrow({ where: { orgId: A.org.id } });
  assert.deepEqual([acc.phoneNumberId, acc.displayPhone, acc.active], ["5001", "+55 62 98888-0001", true]);
  assert.equal(crypto.decrypt(acc.tokenEnc), "token-bom");
  assert.equal(crypto.decrypt(acc.appSecretEnc), "segredo-do-app", "a assinatura do webhook usa o segredo do app da plataforma");
  assert.ok(calls.includes("POST waba1/subscribed_apps"), "o app foi inscrito na conta do cliente");
  assert.ok(await db.auditLog.findFirst({ where: { orgId: A.org.id, action: "WHATSAPP_CONNECT" } }));
});

test("recusa código inválido, token de outro app e quem não é administrador", async () => {
  await actAs(B.owner.id, B.org.id);
  assert.equal((await wa.startEmbeddedSignup("codigo-vencido-123")).ok, false);
  const other = await wa.startEmbeddedSignup("codigo-de-outro-app");
  assert.equal(other.ok, false);
  assert.match(!other.ok ? other.error : "", /não pertence a este aplicativo/);
  await actAs(B.seller.id, B.org.id);
  assert.equal((await wa.startEmbeddedSignup("codigo-bom")).ok, false, "vendedor não conecta");
});

test("um número já conectado a outra empresa não é oferecido, e o tíquete não serve para outra empresa ou usuário", async () => {
  await actAs(B.owner.id, B.org.id);
  const start = await wa.startEmbeddedSignup("codigo-bom");
  assert.equal(start.ok, true);
  if (!start.ok) return;
  assert.deepEqual(start.numbers.map((n) => n.id), ["5002"], "o 5001 já é da empresa Rho");
  assert.equal((await wa.finishEmbeddedSignup(start.ticket, "5001")).ok, false, "número fora da lista");
  await actAs(A.owner.id, A.org.id);
  assert.equal((await wa.finishEmbeddedSignup(start.ticket, "5002")).ok, false, "tíquete de outra empresa");
  await actAs(B.seller.id, B.org.id);
  assert.equal((await wa.finishEmbeddedSignup(start.ticket, "5002")).ok, false, "tíquete de outro usuário");
  assert.equal((await wa.finishEmbeddedSignup("lixo", "5002")).ok, false);
  await actAs(B.owner.id, B.org.id);
  assert.equal((await wa.finishEmbeddedSignup(start.ticket, "5002")).ok, true);
  assert.equal((await db.whatsappAccount.findUniqueOrThrow({ where: { orgId: B.org.id } })).phoneNumberId, "5002");
});

test("tíquete vencido é recusado", async () => {
  await actAs(A.owner.id, A.org.id);
  const old = crypto.encrypt(JSON.stringify({ token: "token-bom", orgId: A.org.id, userId: A.owner.id, exp: Date.now() - 1000, numbers: [{ id: "5001", wabaId: "waba1", display: "", name: "" }] }));
  const r = await wa.finishEmbeddedSignup(old, "5001");
  assert.match(!r.ok ? r.error : "", /expirou/);
});

test("webhook único: a Meta valida com o token compartilhado; token errado é recusado", async () => {
  const ask = (token: string) => webhook.GET(new Request(`http://x/api/public/whatsapp/webhook?hub.mode=subscribe&hub.challenge=desafio42&hub.verify_token=${token}`));
  const ok = await ask("token-de-verificacao-compartilhado");
  assert.deepEqual([ok.status, await ok.text()], [200, "desafio42"]);
  assert.equal((await ask("token-de-verificacao-errado-xxxxx")).status, 403);
  const own = (await db.whatsappAccount.findUniqueOrThrow({ where: { orgId: A.org.id } })).verifyToken;
  assert.equal((await ask(own)).status, 200, "o token próprio da empresa continua valendo");
});
