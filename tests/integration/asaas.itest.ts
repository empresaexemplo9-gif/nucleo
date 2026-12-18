/**
 * Gateway de pagamento (Asaas) contra um servidor SIMULADO: emissão sem duplicar (tentativas simultâneas, resposta
 * perdida, gravação incompleta), reconciliação, parcelamento no cartão e avisos repetidos ou fora de ordem.
 * Nenhuma chamada sai para o Asaas de verdade.
 * Rodar: npm run test:integration
 */
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { actAs, cleanup, db, form, load, makeOrg, type TestOrg } from "./harness";

type Pay = { id: string; customer: string; value: number; status: string; invoiceUrl: string; externalReference?: string; installment?: string; installmentNumber?: number; deleted?: boolean };
type Call = { method: string; path: string; body: Record<string, unknown> | null; token: string | undefined };
const calls: Call[] = [];
const payments = new Map<string, Pay>();
const customers: { id: string; cpfCnpj: string; externalReference: string }[] = [];
/** Comportamento da PRÓXIMA criação de cobrança. */
let nextCreate: "ok" | "refuse" | "create-then-drop" | "drop-before" | "unauthorized" = "ok";
/** Quantas parcelas a listagem do parcelamento devolve (para simular resposta incompleta). */
let listLimit = Infinity;
let createDelay = 0;
let seq = 0;
let server: Server;
const creates = () => calls.filter((c) => c.method === "POST" && c.path === "/payments");

function fake() {
  return createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    const path = req.url ?? "";
    const url = new URL(path, "http://x");
    calls.push({ method: req.method ?? "", path, body, token: req.headers["access_token"] as string | undefined });
    const send = (status: number, json: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(json));
    if (req.method === "GET" && url.pathname === "/customers") return send(200, { data: customers.filter((c) => c.externalReference === url.searchParams.get("externalReference")) });
    if (req.method === "POST" && path === "/customers") {
      await new Promise((r) => setTimeout(r, createDelay));
      const c = { id: `cus_${++seq}`, cpfCnpj: String(body!.cpfCnpj), externalReference: String(body!.externalReference) };
      customers.push(c);
      return send(200, c);
    }
    if (req.method === "PUT" && path.startsWith("/customers/")) return send(200, { id: path.split("/")[2] });
    if (req.method === "POST" && path === "/payments") {
      const mode = nextCreate;
      nextCreate = "ok";
      await new Promise((r) => setTimeout(r, createDelay));
      if (mode === "refuse") return send(400, { errors: [{ code: "invalid_value", description: "O valor mínimo para Pix é R$ 5,00." }] });
      if (mode === "unauthorized") return send(401, {});
      if (mode === "drop-before") return void req.socket.destroy();
      const n = Number(body!.installmentCount ?? 1);
      const common = { customer: String(body!.customer), status: "PENDING", externalReference: body!.externalReference as string };
      let first: Pay;
      if (n > 1) {
        const inst = `ins_${++seq}`;
        const total = Math.round(Number(body!.totalValue) * 100);
        const base = Math.floor(total / n);
        // como o Asaas: a diferença de centavos fica na PRIMEIRA parcela (diferente da nossa divisão)
        const list = Array.from({ length: n }, (_, i): Pay => ({ ...common, id: `pay_${++seq}`, installment: inst, installmentNumber: i + 1, value: (i === 0 ? total - base * (n - 1) : base) / 100, invoiceUrl: `https://asaas.exemplo.test/i/${inst}` }));
        for (const p of list) payments.set(p.id, p);
        first = list[0]!;
      } else {
        first = { ...common, id: `pay_${++seq}`, value: Number(body!.value), invoiceUrl: `https://asaas.exemplo.test/i/${seq}` };
        payments.set(first.id, first);
      }
      // a cobrança foi criada, mas a resposta não chega
      if (mode === "create-then-drop") return void req.socket.destroy();
      return send(200, first);
    }
    if (req.method === "GET" && url.pathname === "/payments") {
      const inst = url.searchParams.get("installment");
      const ref = url.searchParams.get("externalReference");
      const cus = url.searchParams.get("customer");
      const all = [...payments.values()].filter((p) => (inst ? p.installment === inst : p.externalReference === ref && p.customer === cus));
      return send(200, { data: inst ? all.slice(0, listLimit) : all });
    }
    if (req.method === "GET" && path.startsWith("/payments/")) {
      const p = payments.get(path.split("/")[2]!);
      return p ? send(200, p) : send(404, { errors: [{ description: "Cobrança não encontrada." }] });
    }
    if (req.method === "PUT" && path.startsWith("/payments/")) return send(200, { id: path.split("/")[2], ...body });
    if (req.method === "DELETE" && path.startsWith("/payments/")) {
      const p = payments.get(path.split("/")[2]!);
      if (!p || p.deleted) return send(404, { errors: [{ description: "Cobrança não encontrada." }] });
      p.deleted = true;
      return send(200, { deleted: true, id: p.id });
    }
    if (req.method === "POST" && path.endsWith("/receiveInCash")) return send(200, { id: path.split("/")[2], status: "RECEIVED_IN_CASH" });
    return send(404, { errors: [{ description: "rota desconhecida no simulador" }] });
  });
}

let actions: typeof import("../../src/actions/clients");
let hook: typeof import("../../src/app/api/public/asaas/route");
let P: TestOrg;
let A: TestOrg;
let n = 0;
const TOKEN = "token-de-webhook-apenas-para-testes-0123456789";
const KEY = "$aact_hmlg_chave-ficticia-de-teste";
const asSuper = () => actAs(P.owner.id, P.org.id);
/** Cada teste usa um cliente novo, já com CNPJ e cadastro no gateway resolvidos sob demanda. */
async function client(withDocument = true) {
  const o = await makeOrg(`Gw${++n}`);
  await asSuper();
  if (withDocument) assert.equal((await actions.saveClientAccount(o.org.id, form({ status: "ACTIVE", document: "11.222.333/0001-81", billingEmail: "financeiro@cliente.exemplo.test" }))).ok, true);
  return o;
}
const gen = (o: TestOrg, v: Record<string, string>) => actions.generateCharges(o.org.id, form({ firstDue: "2031-03-10", ...v }));
const charges = (o: TestOrg, where: Record<string, unknown> = {}) => db.clientCharge.findMany({ where: { orgId: o.org.id, ...where }, orderBy: [{ method: "asc" }, { installment: "asc" }] });
const get = (id: string) => db.clientCharge.findUniqueOrThrow({ where: { id } });
const age = (ids: string[]) => db.clientCharge.updateMany({ where: { id: { in: ids } }, data: { gatewayAttemptAt: new Date(Date.now() - 20 * 60_000) } });
let ev = 0;
const notify = (event: string, payment: Record<string, unknown>, opts: { token?: string; id?: string; at?: string } = {}) =>
  hook.POST(new Request("http://localhost/api/public/asaas", { method: "POST", headers: { "asaas-access-token": opts.token ?? TOKEN, "Content-Type": "application/json" }, body: JSON.stringify({ id: opts.id ?? `evt_${++ev}`, event, dateCreated: opts.at, payment }) }));

before(async () => {
  server = fake();
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  process.env.ASAAS_API_KEY = KEY;
  process.env.ASAAS_API_URL = `http://127.0.0.1:${port}`;
  process.env.ASAAS_WEBHOOK_TOKEN = TOKEN;
  await load();
  actions = await import("../../src/actions/clients");
  hook = await import("../../src/app/api/public/asaas/route");
  P = await makeOrg("Gatewayp");
  await db.user.update({ where: { id: P.owner.id }, data: { superadmin: true } });
});
beforeEach(() => {
  calls.length = 0;
  nextCreate = "ok";
  listLimit = Infinity;
  createDelay = 0;
});
after(async () => {
  await db.gatewayEvent.deleteMany({ where: { id: { startsWith: "evt_" } } });
  await cleanup();
  await new Promise((r) => server.close(r));
});

test("sem CPF/CNPJ não emite; documento inválido é recusado; só o superadmin emite", async () => {
  const A0 = await client(false);
  assert.equal((await gen(A0, { kind: "SETUP", method: "BOLETO", amount: "900", installments: "3" })).ok, true);
  const r = await actions.emitCharges(A0.org.id);
  assert.match((r as { error: string }).error, /CPF ou CNPJ/);
  assert.equal(calls.length, 0);
  assert.equal((await actions.saveClientAccount(A0.org.id, form({ status: "ACTIVE", document: "11.222.333/0001-80" }))).ok, false);
  assert.equal((await actions.saveClientAccount(A0.org.id, form({ status: "ACTIVE", document: "11.222.333/0001-81" }))).ok, true);
  await actAs(A0.owner.id, A0.org.id);
  assert.equal((await actions.emitCharges(A0.org.id)).ok, false);
  assert.equal((await actions.resolveGatewayReview((await charges(A0))[0]!.id)).ok, false);
  assert.equal(calls.length, 0);
});

test("boleto: uma cobrança por parcela, cliente criado uma vez só, link gravado; emitir de novo não duplica", async () => {
  A = await client();
  assert.equal((await gen(A, { kind: "SETUP", method: "BOLETO", amount: "900", installments: "3" })).ok, true);
  const r = await actions.emitCharges(A.org.id);
  assert.deepEqual([r.ok, (r as { message?: string }).message], [true, "3 cobranças emitidas no Asaas"]);
  assert.deepEqual(calls.map((c) => `${c.method} ${c.path.split("?")[0]}`), ["GET /customers", "POST /customers", "POST /payments", "POST /payments", "POST /payments"]);
  assert.ok(calls.every((c) => c.token === KEY));
  assert.deepEqual([calls[1]!.body!.cpfCnpj, calls[1]!.body!.email, calls[1]!.body!.externalReference], ["11222333000181", "financeiro@cliente.exemplo.test", A.org.id]);
  const list = await charges(A);
  assert.deepEqual(creates().map((c) => [c.body!.billingType, c.body!.value, c.body!.dueDate, c.body!.externalReference]), [["BOLETO", 300, "2031-03-10", list[0]!.id], ["BOLETO", 300, "2031-04-10", list[1]!.id], ["BOLETO", 300, "2031-05-10", list[2]!.id]]);
  assert.ok(list.every((c) => c.gatewayId?.startsWith("pay_") && c.paymentUrl?.startsWith("https://asaas.exemplo.test/") && c.gatewayStatus === "PENDING" && c.gatewayAttemptAt === null));
  assert.equal(new Set(list.map((c) => c.gatewayId)).size, 3);
  calls.length = 0;
  assert.equal((await actions.emitCharges(A.org.id)).ok, false); // nada pendente
  assert.equal(creates().length, 0);
});

test("duas emissões ao mesmo tempo: cada cobrança sai uma vez só e o cliente é cadastrado uma vez só", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "SETUP", method: "BOLETO", amount: "400", installments: "4" })).ok, true);
  assert.equal((await gen(B, { kind: "UPGRADE", method: "CARD", amount: "300", installments: "3" })).ok, true);
  createDelay = 40;
  const results = await Promise.all([actions.emitCharges(B.org.id), actions.emitCharges(B.org.id), actions.emitCharges(B.org.id)]);
  assert.ok(results.some((r) => r.ok), JSON.stringify(results));
  assert.equal(calls.filter((c) => c.method === "POST" && c.path === "/customers").length, 1);
  assert.equal(creates().length, 5); // 4 boletos + 1 parcelamento
  const list = await charges(B);
  assert.equal(new Set(list.map((c) => c.gatewayId)).size, 7);
  assert.ok(list.every((c) => c.gatewayId && !c.gatewayAttemptAt && !c.gatewayReview));
  assert.equal([...payments.values()].filter((p) => p.customer === list[0]!.gatewayId || list.some((c) => c.gatewayId === p.id)).length, 7);
});

test("cobrança criada no Asaas sem resposta: fica em verificação, não é emitida de novo e é reconciliada", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "SETUP", method: "BOLETO", amount: "150", installments: "1" })).ok, true);
  const [c] = await charges(B);
  nextCreate = "create-then-drop";
  const r = await actions.emitCharges(B.org.id);
  assert.match((r as { error: string }).error, /em verificação/);
  let now = await get(c!.id);
  assert.deepEqual([now.gatewayId, !!now.gatewayAttemptAt, now.gatewayReview], [null, true, null]);
  // enquanto está em verificação, nada de alterar, baixar, cancelar ou excluir
  assert.equal((await actions.saveCharge(c!.id, form({ amount: "1", dueAt: "2031-03-10", method: "BOLETO" }))).ok, false);
  assert.equal((await actions.setChargeStatus(c!.id, "PAID")).ok, false);
  assert.equal((await actions.setChargeStatus(c!.id, "CANCELED")).ok, false);
  assert.equal((await actions.deleteCharge(c!.id)).ok, false);
  calls.length = 0;
  const again = await actions.emitCharges(B.org.id);
  assert.equal(again.ok, true, JSON.stringify(again));
  assert.equal(creates().length, 0); // conferiu e adotou a que já existia
  now = await get(c!.id);
  const remote = [...payments.values()].filter((p) => p.externalReference === c!.id);
  assert.deepEqual([remote.length, now.gatewayId, now.gatewayAttemptAt, now.paymentUrl], [1, remote[0]!.id, null, remote[0]!.invoiceUrl]);
});

test("sem resposta e nada criado: espera o prazo de segurança antes de liberar uma nova emissão", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "SETUP", method: "PIX", amount: "80", installments: "1" })).ok, true);
  const [c] = await charges(B);
  nextCreate = "drop-before";
  assert.equal((await actions.emitCharges(B.org.id)).ok, false);
  calls.length = 0;
  const soon = await actions.emitCharges(B.org.id);
  assert.match((soon as { error: string }).error, /1 em verificação/);
  assert.equal(creates().length, 0);
  assert.equal((await get(c!.id)).gatewayId, null);
  await age([c!.id]);
  assert.equal((await actions.emitCharges(B.org.id)).ok, true);
  assert.equal(creates().length, 1);
  assert.equal([...payments.values()].filter((p) => p.externalReference === c!.id).length, 1);
});

test("recusa certa do gateway desfaz a tentativa e mostra a mensagem; chave recusada idem", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "MONTHLY", method: "PIX", amount: "50", installments: "2" })).ok, true);
  const [first] = await charges(B);
  assert.equal((await actions.emitCharges(B.org.id, first!.id)).ok, true); // emissão de uma só
  assert.equal(creates().length, 1);
  nextCreate = "refuse";
  const r = await actions.emitCharges(B.org.id);
  assert.deepEqual([r.ok, (r as { error: string }).error], [false, "Asaas: O valor mínimo para Pix é R$ 5,00."]);
  const pix = await charges(B);
  assert.deepEqual(pix.map((c) => [!!c.gatewayId, c.gatewayAttemptAt]), [[true, null], [false, null]]);
  nextCreate = "unauthorized";
  assert.match(((await actions.emitCharges(B.org.id)) as { error: string }).error, /recusou a chave/);
  assert.equal((await actions.emitCharges(B.org.id)).ok, true);
});

test("referência repetida no Asaas: não escolhe uma, bloqueia e pede revisão; a revisão vincula a certa ou libera", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "SETUP", method: "BOLETO", amount: "200", installments: "2" })).ok, true);
  const [c1, c2] = await charges(B);
  nextCreate = "create-then-drop";
  assert.equal((await actions.emitCharges(B.org.id, c1!.id)).ok, false);
  const real = [...payments.values()].find((p) => p.externalReference === c1!.id)!;
  // outra cobrança com a mesma referência (a referência externa não é única no Asaas)
  payments.set("pay_duplicada", { ...real, id: "pay_duplicada" });
  payments.set("pay_outro_valor", { ...real, id: "pay_outro_valor", value: 999, externalReference: "outra" });
  payments.set("pay_outro_cliente", { ...real, id: "pay_outro_cliente", customer: "cus_de_outra_empresa", externalReference: "outra" });
  calls.length = 0;
  const r = await actions.emitCharges(B.org.id, c1!.id);
  assert.match((r as { error: string }).error, /1 para revisar/);
  assert.equal(creates().length, 0);
  let now = await get(c1!.id);
  assert.match(now.gatewayReview ?? "", /mais de uma cobrança/);
  // em revisão, a emissão geral pula essa cobrança e segue com as outras
  assert.equal((await actions.emitCharges(B.org.id)).ok, true);
  assert.deepEqual([(await get(c1!.id)).gatewayId, !!(await get(c2!.id)).gatewayId], [null, true]);
  assert.equal(creates().length, 1);
  // vincular: precisa ser do mesmo cliente, do mesmo valor e não estar em uso
  assert.equal((await actions.resolveGatewayReview(c1!.id, "qualquer coisa")).ok, false);
  assert.equal((await actions.resolveGatewayReview(c1!.id, "pay_outro_valor")).ok, false);
  assert.equal((await actions.resolveGatewayReview(c1!.id, "pay_outro_cliente")).ok, false);
  assert.equal((await actions.resolveGatewayReview(c1!.id, (await get(c2!.id)).gatewayId!)).ok, false);
  assert.equal((await actions.resolveGatewayReview(c1!.id, real.id)).ok, true);
  now = await get(c1!.id);
  assert.deepEqual([now.gatewayId, now.gatewayReview, now.gatewayAttemptAt], [real.id, null, null]);

  // liberar: quando é certo que não há cobrança válida por lá
  assert.equal((await gen(B, { kind: "OTHER", method: "BOLETO", amount: "70", installments: "1" })).ok, true);
  const c3 = (await charges(B, { kind: "OTHER" }))[0]!;
  await db.clientCharge.update({ where: { id: c3.id }, data: { gatewayAttemptAt: new Date(), gatewayReview: "teste" } });
  calls.length = 0;
  assert.equal((await actions.emitCharges(B.org.id)).ok, false);
  assert.equal(creates().length, 0);
  assert.equal((await actions.resolveGatewayReview(c3.id)).ok, true);
  assert.equal((await actions.emitCharges(B.org.id)).ok, true);
  assert.equal(creates().length, 1);
});

test("cartão parcelado: um parcelamento só; parcela que não voltou na resposta NÃO recebe o identificador da primeira", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "UPGRADE", method: "CARD", amount: "100", installments: "7" })).ok, true);
  listLimit = 4; // a listagem devolve só 4 das 7 parcelas
  const r = await actions.emitCharges(B.org.id);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.match((r as { message: string }).message, /4 cobranças emitidas.*3 em verificação/);
  assert.deepEqual([creates().length, creates()[0]!.body!.installmentCount, creates()[0]!.body!.totalValue, creates()[0]!.body!.billingType], [1, 7, 100, "CREDIT_CARD"]);
  let card = await charges(B);
  assert.deepEqual(card.map((c) => !!c.gatewayId), [true, true, true, true, false, false, false]);
  assert.equal(new Set(card.filter((c) => c.gatewayId).map((c) => c.gatewayId)).size, 4);
  assert.ok(card.every((c) => c.gatewayInstallmentId?.startsWith("ins_")));
  assert.ok(card.slice(4).every((c) => c.gatewayAttemptAt && !c.paymentUrl));
  // a próxima conferência completa o vínculo, sem criar outro parcelamento
  listLimit = Infinity;
  calls.length = 0;
  assert.equal((await actions.emitCharges(B.org.id)).ok, true);
  assert.equal(creates().length, 0);
  card = await charges(B);
  assert.equal(new Set(card.map((c) => c.gatewayId)).size, 7);
  assert.deepEqual(card.map((c) => Number(c.amount)), [14.32, 14.28, 14.28, 14.28, 14.28, 14.28, 14.28]);
  assert.equal(card.reduce((s, c) => s + Math.round(Number(c.amount) * 100), 0), 10000);
});

test("cartão parcelado sem resposta: reconcilia pelo grupo e só adota um parcelamento completo e único", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "UPGRADE", method: "CARD", amount: "90", installments: "3" })).ok, true);
  nextCreate = "create-then-drop";
  assert.equal((await actions.emitCharges(B.org.id)).ok, false);
  assert.ok((await charges(B)).every((c) => !c.gatewayId && c.gatewayAttemptAt));
  calls.length = 0;
  assert.equal((await actions.emitCharges(B.org.id)).ok, true);
  assert.equal(creates().length, 0);
  assert.equal(new Set((await charges(B)).map((c) => c.gatewayId)).size, 3);

  // dois parcelamentos com a mesma referência: revisão, nada adotado
  const C = await client();
  assert.equal((await gen(C, { kind: "UPGRADE", method: "CARD", amount: "90", installments: "3" })).ok, true);
  nextCreate = "create-then-drop";
  assert.equal((await actions.emitCharges(C.org.id)).ok, false);
  const group = (await charges(C))[0]!.groupId!;
  const mine = [...payments.values()].filter((p) => p.externalReference === group);
  for (const p of mine) payments.set(`${p.id}_b`, { ...p, id: `${p.id}_b`, installment: "ins_duplicado" });
  calls.length = 0;
  assert.equal((await actions.emitCharges(C.org.id)).ok, false);
  assert.equal(creates().length, 0);
  assert.ok((await charges(C)).every((c) => !c.gatewayId && c.gatewayReview));
});

test("edição, baixa manual e cancelamento de cobrança emitida também valem no gateway", async () => {
  const [b1, b2, b3] = await charges(A, { method: "BOLETO", kind: "SETUP" });
  assert.equal((await actions.saveCharge(b1!.id, form({ amount: "350,00", dueAt: "2031-03-20", method: "BOLETO", description: "Entrada" }))).ok, true);
  assert.deepEqual([calls[0]!.method, calls[0]!.path, calls[0]!.body!.value, calls[0]!.body!.dueDate], ["PUT", `/payments/${b1!.gatewayId}`, 350, "2031-03-20"]);
  assert.equal((await actions.saveCharge(b1!.id, form({ amount: "350,00", dueAt: "2031-03-20", method: "PIX" }))).ok, false); // troca de forma: não

  calls.length = 0;
  assert.equal((await actions.setChargeStatus(b2!.id, "PAID", "2031-04-09")).ok, true);
  assert.deepEqual([calls[0]!.path, calls[0]!.body!.paymentDate, calls[0]!.body!.value], [`/payments/${b2!.gatewayId}/receiveInCash`, "2031-04-09", 300]);
  assert.ok((await get(b2!.id)).settledAt); // recebido por fora já é dinheiro em mãos
  assert.equal((await actions.setChargeStatus(b2!.id, "OPEN")).ok, false); // paga no gateway não reabre por aqui

  calls.length = 0;
  assert.equal((await actions.setChargeStatus(b3!.id, "CANCELED")).ok, true);
  assert.deepEqual([calls[0]!.method, calls[0]!.path], ["DELETE", `/payments/${b3!.gatewayId}`]);
  const c3 = await get(b3!.id);
  assert.deepEqual([c3.status, c3.gatewayId, c3.paymentUrl], ["CANCELED", null, null]);
  // reaberta, volta a poder ser emitida; apagar o que já não existe no Asaas não trava
  assert.equal((await actions.setChargeStatus(b3!.id, "OPEN")).ok, true);
  assert.equal((await actions.emitCharges(A.org.id, b3!.id)).ok, true);
  payments.get((await get(b3!.id)).gatewayId!)!.deleted = true;
  assert.equal((await actions.deleteCharge(b3!.id)).ok, true);
});

test("avisos: exigem o token; a mesma entrega só vale uma vez; confirmado não é dinheiro recebido", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "SETUP", method: "CARD", amount: "500", installments: "1" })).ok, true);
  assert.equal((await actions.emitCharges(B.org.id)).ok, true);
  const [c] = await charges(B);
  const id = c!.gatewayId!;
  assert.equal((await notify("PAYMENT_CONFIRMED", { id }, { token: "token-errado-com-o-mesmo-tamanho-xxxxxxxxxxxxx" })).status, 401);
  assert.equal((await notify("PAYMENT_CONFIRMED", { id }, { token: "" })).status, 401);
  assert.equal((await get(c!.id)).status, "OPEN");

  await notify("PAYMENT_OVERDUE", { id, status: "OVERDUE" }, { at: "2031-03-11 08:00:00" });
  assert.deepEqual([(await get(c!.id)).status, (await get(c!.id)).gatewayStatus], ["OPEN", "OVERDUE"]);

  // pago no cartão: confirmado, ainda sem dinheiro na conta
  assert.equal((await notify("PAYMENT_CONFIRMED", { id, status: "CONFIRMED", clientPaymentDate: "2031-03-12" }, { id: "evt_conf", at: "2031-03-12 10:00:00" })).status, 200);
  let now = await get(c!.id);
  assert.deepEqual([now.status, now.paidAt!.toISOString().slice(0, 10), now.settledAt, now.gatewayStatus], ["PAID", "2031-03-12", null, "CONFIRMED"]);
  // a mesma entrega de novo: nada muda
  await db.clientCharge.update({ where: { id: c!.id }, data: { paidAt: new Date("2031-03-12T15:00:00Z") } });
  await notify("PAYMENT_CONFIRMED", { id, status: "CONFIRMED", clientPaymentDate: "2031-03-30" }, { id: "evt_conf", at: "2031-03-12 10:00:00" });
  assert.equal((await get(c!.id)).paidAt!.toISOString(), "2031-03-12T15:00:00.000Z");
  // aviso informativo atrasado não rebaixa a situação de uma cobrança paga
  await notify("PAYMENT_OVERDUE", { id, status: "OVERDUE" }, { at: "2031-03-11 09:00:00" });
  assert.deepEqual([(await get(c!.id)).status, (await get(c!.id)).gatewayStatus], ["PAID", "CONFIRMED"]);

  // liquidação: agora sim o dinheiro entrou
  await notify("PAYMENT_RECEIVED", { id, status: "RECEIVED", paymentDate: "2031-04-11" }, { at: "2031-04-11 03:00:00" });
  now = await get(c!.id);
  assert.deepEqual([now.status, now.settledAt!.toISOString().slice(0, 10), now.gatewayStatus], ["PAID", "2031-04-11", "RECEIVED"]);
  // "confirmado" que chega atrasado não desfaz a liquidação
  await notify("PAYMENT_CONFIRMED", { id, status: "CONFIRMED" }, { at: "2031-03-12 10:00:01" });
  now = await get(c!.id);
  assert.deepEqual([now.status, !!now.settledAt, now.gatewayStatus], ["PAID", true, "RECEIVED"]);

  // contestação não reabre sozinha: vai para revisão
  await notify("PAYMENT_CHARGEBACK_REQUESTED", { id, status: "CHARGEBACK_REQUESTED" }, { at: "2031-04-20 10:00:00" });
  now = await get(c!.id);
  assert.deepEqual([now.status, !!now.gatewayReview], ["PAID", true]);
  assert.equal((await actions.resolveGatewayReview(c!.id, "pay_qualquer")).ok, false);
  assert.equal((await actions.resolveGatewayReview(c!.id)).ok, true);
  assert.deepEqual([(await get(c!.id)).gatewayReview, (await get(c!.id)).gatewayId], [null, id]);

  // apagada no Asaas depois de paga: não solta o vínculo, pede revisão
  await notify("PAYMENT_DELETED", { id }, { at: "2031-04-21 10:00:00" });
  now = await get(c!.id);
  assert.deepEqual([now.status, now.gatewayId, !!now.gatewayReview], ["PAID", id, true]);

  // cobrança desconhecida, outro tipo de aviso e corpo quebrado: aceitos e ignorados (a fila do Asaas não para)
  assert.equal((await notify("PAYMENT_RECEIVED", { id: "pay_que_nao_e_nosso" })).status, 200);
  assert.equal((await notify("TRANSFER_DONE", { id })).status, 200);
  const broken = await hook.POST(new Request("http://localhost/api/public/asaas", { method: "POST", headers: { "asaas-access-token": TOKEN }, body: "{não é json" }));
  assert.equal(broken.status, 200);
});

test("avisos fora de ordem: estorno recente não é desfeito por pagamento antigo; recebido antes de confirmado continua liquidado", async () => {
  const B = await client();
  assert.equal((await gen(B, { kind: "SETUP", method: "PIX", amount: "60", installments: "3" })).ok, true);
  assert.equal((await actions.emitCharges(B.org.id)).ok, true);
  const [c1, c2, c3] = await charges(B);

  // 1) recebido chega antes do confirmado
  await notify("PAYMENT_RECEIVED", { id: c1!.gatewayId, status: "RECEIVED", paymentDate: "2031-03-10" }, { at: "2031-03-10 12:00:05" });
  await notify("PAYMENT_CONFIRMED", { id: c1!.gatewayId, status: "CONFIRMED" }, { at: "2031-03-10 12:00:00" });
  let now = await get(c1!.id);
  assert.deepEqual([now.status, !!now.settledAt, now.gatewayStatus], ["PAID", true, "RECEIVED"]);

  // 2) pago, estornado; depois chega atrasado o "recebido" de antes do estorno
  await notify("PAYMENT_RECEIVED", { id: c2!.gatewayId, status: "RECEIVED", paymentDate: "2031-04-10" }, { at: "2031-04-10 09:00:00" });
  await notify("PAYMENT_REFUNDED", { id: c2!.gatewayId, status: "REFUNDED" }, { at: "2031-04-12 09:00:00" });
  now = await get(c2!.id);
  assert.deepEqual([now.status, now.paidAt, now.settledAt, now.gatewayStatus], ["OPEN", null, null, "REFUNDED"]);
  await notify("PAYMENT_CONFIRMED", { id: c2!.gatewayId, status: "CONFIRMED" }, { at: "2031-04-10 08:59:00" });
  await notify("PAYMENT_RECEIVED", { id: c2!.gatewayId, status: "RECEIVED" }, { id: "evt_outra_entrega", at: "2031-04-10 09:00:00" });
  assert.equal((await get(c2!.id)).status, "OPEN");
  // pagamento sem data depois de um estorno: não dá para ordenar, vai para revisão em vez de dar baixa
  await notify("PAYMENT_RECEIVED", { id: c2!.gatewayId, status: "RECEIVED" });
  now = await get(c2!.id);
  assert.deepEqual([now.status, !!now.gatewayReview], ["OPEN", true]);
  // um pagamento novo, posterior ao estorno, vale
  await db.clientCharge.update({ where: { id: c2!.id }, data: { gatewayReview: null } });
  await notify("PAYMENT_RECEIVED", { id: c2!.gatewayId, status: "RECEIVED", paymentDate: "2031-04-15" }, { at: "2031-04-15 09:00:00" });
  assert.equal((await get(c2!.id)).status, "PAID");

  // 3) estorno chega antes dos avisos de pagamento que ele desfez
  await notify("PAYMENT_REFUNDED", { id: c3!.gatewayId, status: "REFUNDED" }, { at: "2031-05-12 09:00:00" });
  await notify("PAYMENT_RECEIVED", { id: c3!.gatewayId, status: "RECEIVED" }, { at: "2031-05-10 09:00:00" });
  assert.equal((await get(c3!.id)).status, "OPEN");
  // apagada no Asaas com a cobrança em aberto: solta o vínculo e ela pode ser emitida de novo
  await notify("PAYMENT_DELETED", { id: c3!.gatewayId }, { at: "2031-05-13 09:00:00" });
  now = await get(c3!.id);
  assert.deepEqual([now.status, now.gatewayId, now.paymentUrl, now.gatewayStatus], ["OPEN", null, null, "DELETED"]);

  // dois avisos da mesma cobrança ao mesmo tempo: um resultado só, sem erro
  await Promise.all([1, 2, 3, 4].map((i) => notify("PAYMENT_RECEIVED", { id: c1!.gatewayId, status: "RECEIVED" }, { id: `evt_paralelo_${i}`, at: "2031-06-01 09:00:00" })));
  assert.equal((await get(c1!.id)).status, "PAID");
});
