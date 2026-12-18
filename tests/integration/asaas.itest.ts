/**
 * Gateway de pagamento (Asaas) contra um servidor SIMULADO: emissão, parcelamento no cartão, edição, baixa,
 * cancelamento e avisos de pagamento. Nenhuma chamada sai para o Asaas de verdade.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { actAs, cleanup, db, form, load, makeOrg, type TestOrg } from "./harness";

type Call = { method: string; path: string; body: Record<string, unknown> | null; token: string | undefined };
const calls: Call[] = [];
let failNext: { status: number; body: unknown } | null = null;
let seq = 0;
let server: Server;
const payments = new Map<string, Record<string, unknown>>();

function fake() {
  return createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    const path = req.url ?? "";
    calls.push({ method: req.method ?? "", path, body, token: req.headers["access_token"] as string | undefined });
    const send = (status: number, json: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(json));
    if (failNext) {
      const f = failNext;
      failNext = null;
      return send(f.status, f.body);
    }
    if (req.method === "POST" && path === "/customers") return send(200, { id: `cus_${++seq}` });
    if (req.method === "PUT" && path.startsWith("/customers/")) return send(200, { id: path.split("/")[2] });
    if (req.method === "POST" && path === "/payments") {
      const n = Number(body!.installmentCount ?? 1);
      if (n > 1) {
        const inst = `ins_${++seq}`;
        const cents = Math.round(Number(body!.totalValue) * 100);
        const base = Math.floor(cents / n);
        // como o Asaas: a diferença de centavos fica na PRIMEIRA parcela (diferente da nossa divisão)
        const list = Array.from({ length: n }, (_, i) => ({ id: `pay_${++seq}`, installment: inst, installmentNumber: i + 1, status: "PENDING", value: (i === 0 ? cents - base * (n - 1) : base) / 100, invoiceUrl: `https://asaas.exemplo.test/i/${inst}` }));
        for (const p of list) payments.set(p.id, p);
        return send(200, list[0]);
      }
      const p = { id: `pay_${++seq}`, status: "PENDING", value: body!.value, invoiceUrl: `https://asaas.exemplo.test/i/${seq}`, externalReference: body!.externalReference };
      payments.set(p.id, p);
      return send(200, p);
    }
    if (req.method === "GET" && path.startsWith("/payments?installment=")) {
      const inst = new URL(path, "http://x").searchParams.get("installment");
      return send(200, { data: [...payments.values()].filter((p) => p.installment === inst) });
    }
    if (req.method === "PUT" && path.startsWith("/payments/")) return send(200, { id: path.split("/")[2], ...body });
    if (req.method === "DELETE" && path.startsWith("/payments/")) return send(200, { deleted: true, id: path.split("/")[2] });
    if (req.method === "POST" && path.endsWith("/receiveInCash")) return send(200, { id: path.split("/")[2], status: "RECEIVED_IN_CASH" });
    return send(404, { errors: [{ description: "rota desconhecida no simulador" }] });
  });
}

let actions: typeof import("../../src/actions/clients");
let hook: typeof import("../../src/app/api/public/asaas/route");
let P: TestOrg;
let A: TestOrg;
const TOKEN = "token-de-webhook-apenas-para-testes-0123456789";
const asSuper = () => actAs(P.owner.id, P.org.id);
const gen = (v: Record<string, string>) => actions.generateCharges(A.org.id, form({ firstDue: "2031-03-10", ...v }));
const charges = (where: Record<string, unknown> = {}) => db.clientCharge.findMany({ where: { orgId: A.org.id, ...where }, orderBy: [{ method: "asc" }, { installment: "asc" }] });
const notify = (event: string, payment: Record<string, unknown>, token = TOKEN) =>
  hook.POST(new Request("http://localhost/api/public/asaas", { method: "POST", headers: { "asaas-access-token": token, "Content-Type": "application/json" }, body: JSON.stringify({ event, payment }) }));

before(async () => {
  server = fake();
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  process.env.ASAAS_API_KEY = "$aact_hmlg_chave-ficticia-de-teste";
  process.env.ASAAS_API_URL = `http://127.0.0.1:${port}`;
  process.env.ASAAS_WEBHOOK_TOKEN = TOKEN;
  await load();
  actions = await import("../../src/actions/clients");
  hook = await import("../../src/app/api/public/asaas/route");
  P = await makeOrg("Gatewayp");
  A = await makeOrg("Gatewaya");
  await db.user.update({ where: { id: P.owner.id }, data: { superadmin: true } });
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
});

test("sem CPF/CNPJ não emite; documento inválido é recusado; só o superadmin emite", async () => {
  await asSuper();
  assert.equal((await gen({ kind: "SETUP", method: "BOLETO", amount: "900", installments: "3" })).ok, true);
  const r = await actions.emitCharges(A.org.id);
  assert.equal(r.ok, false);
  assert.match((r as { error: string }).error, /CPF ou CNPJ/);
  assert.equal(calls.length, 0);
  assert.equal((await actions.saveClientAccount(A.org.id, form({ status: "ACTIVE", document: "11.222.333/0001-80" }))).ok, false);
  assert.equal((await actions.saveClientAccount(A.org.id, form({ status: "ACTIVE", document: "11.222.333/0001-81", billingEmail: "financeiro@cliente.exemplo.test" }))).ok, true);
  await actAs(A.owner.id, A.org.id);
  assert.equal((await actions.emitCharges(A.org.id)).ok, false);
  assert.equal(calls.length, 0);
});

test("boleto: uma cobrança por parcela, cliente criado uma vez só, link gravado; emitir de novo não duplica", async () => {
  await asSuper();
  const r = await actions.emitCharges(A.org.id);
  assert.deepEqual([r.ok, (r as { message?: string }).message], [true, "3 cobranças emitidas no Asaas"]);
  assert.deepEqual(calls.map((c) => `${c.method} ${c.path}`), ["POST /customers", "POST /payments", "POST /payments", "POST /payments"]);
  assert.ok(calls.every((c) => c.token === "$aact_hmlg_chave-ficticia-de-teste"));
  assert.deepEqual([calls[0]!.body!.cpfCnpj, calls[0]!.body!.email, calls[0]!.body!.externalReference], ["11222333000181", "financeiro@cliente.exemplo.test", A.org.id]);
  const list = await charges();
  assert.deepEqual(calls.slice(1).map((c) => [c.body!.billingType, c.body!.value, c.body!.dueDate, c.body!.externalReference]), [["BOLETO", 300, "2031-03-10", list[0]!.id], ["BOLETO", 300, "2031-04-10", list[1]!.id], ["BOLETO", 300, "2031-05-10", list[2]!.id]]);
  assert.ok(list.every((c) => c.gatewayId?.startsWith("pay_") && c.paymentUrl?.startsWith("https://asaas.exemplo.test/") && c.gatewayStatus === "PENDING"));
  assert.equal((await db.clientAccount.findUniqueOrThrow({ where: { orgId: A.org.id } })).gatewayCustomerId, "cus_1");
  const before = calls.length;
  assert.equal((await actions.emitCharges(A.org.id)).ok, false); // nada pendente
  assert.equal(calls.length, before);
});

test("cartão parcelado: um parcelamento só no gateway; cada parcela fica com o identificador e o valor que ele cobra", async () => {
  await asSuper();
  assert.equal((await gen({ kind: "UPGRADE", method: "CARD", amount: "100", installments: "7" })).ok, true);
  calls.length = 0;
  assert.equal((await actions.emitCharges(A.org.id)).ok, true);
  assert.deepEqual(calls.map((c) => `${c.method} ${c.path.split("=")[0]}`), ["POST /payments", "GET /payments?installment"]); // cliente reaproveitado
  assert.deepEqual([calls[0]!.body!.billingType, calls[0]!.body!.installmentCount, calls[0]!.body!.totalValue, calls[0]!.body!.customer], ["CREDIT_CARD", 7, 100, "cus_1"]);
  const card = await charges({ method: "CARD" });
  assert.equal(new Set(card.map((c) => c.gatewayId)).size, 7);
  assert.deepEqual(card.map((c) => Number(c.amount)), [14.32, 14.28, 14.28, 14.28, 14.28, 14.28, 14.28]);
  assert.equal(Math.round(card.reduce((s, c) => s + Number(c.amount) * 100, 0)), 10000);
  assert.equal(new Set(card.map((c) => c.paymentUrl)).size, 1);
});

test("falha do gateway no meio: o que já saiu fica emitido, o resto continua pendente e a mensagem do Asaas aparece", async () => {
  await asSuper();
  assert.equal((await gen({ kind: "MONTHLY", method: "PIX", amount: "50", installments: "2" })).ok, true);
  calls.length = 0;
  const [first] = await charges({ method: "PIX" });
  assert.equal((await actions.emitCharges(A.org.id, first!.id)).ok, true); // emissão de uma só
  assert.equal(calls.length, 1);
  failNext = { status: 400, body: { errors: [{ code: "invalid_value", description: "O valor mínimo para Pix é R$ 5,00." }] } };
  const r = await actions.emitCharges(A.org.id);
  assert.deepEqual([r.ok, (r as { error: string }).error], [false, "Asaas: O valor mínimo para Pix é R$ 5,00."]);
  const pix = await charges({ method: "PIX" });
  assert.deepEqual(pix.map((c) => !!c.gatewayId), [true, false]);
  assert.equal((await actions.emitCharges(A.org.id)).ok, true);
  failNext = { status: 401, body: {} };
  assert.equal((await gen({ kind: "OTHER", method: "BOLETO", amount: "10", installments: "1" })).ok, true);
  assert.match(((await actions.emitCharges(A.org.id)) as { error: string }).error, /recusou a chave/);
});

test("edição, baixa manual e cancelamento de cobrança emitida também valem no gateway", async () => {
  await asSuper();
  const [b1, b2, b3] = await charges({ method: "BOLETO", kind: "SETUP" });
  calls.length = 0;
  assert.equal((await actions.saveCharge(b1!.id, form({ amount: "350,00", dueAt: "2031-03-20", method: "BOLETO", description: "Entrada" }))).ok, true);
  assert.deepEqual([calls[0]!.method, calls[0]!.path, calls[0]!.body!.value, calls[0]!.body!.dueDate], ["PUT", `/payments/${b1!.gatewayId}`, 350, "2031-03-20"]);
  assert.equal((await actions.saveCharge(b1!.id, form({ amount: "350,00", dueAt: "2031-03-20", method: "PIX" }))).ok, false); // troca de forma: não
  // gateway recusa a edição: nada muda aqui
  failNext = { status: 400, body: { errors: [{ description: "Vencimento inválido." }] } };
  assert.equal((await actions.saveCharge(b1!.id, form({ amount: "999", dueAt: "2031-03-25", method: "BOLETO" }))).ok, false);
  assert.equal(Number((await db.clientCharge.findUniqueOrThrow({ where: { id: b1!.id } })).amount), 350);

  calls.length = 0;
  assert.equal((await actions.setChargeStatus(b2!.id, "PAID", "2031-04-09")).ok, true);
  assert.deepEqual([calls[0]!.path, calls[0]!.body!.paymentDate, calls[0]!.body!.value], [`/payments/${b2!.gatewayId}/receiveInCash`, "2031-04-09", 300]);
  assert.equal((await actions.setChargeStatus(b2!.id, "OPEN")).ok, false); // paga no gateway não reabre por aqui

  calls.length = 0;
  assert.equal((await actions.setChargeStatus(b3!.id, "CANCELED")).ok, true);
  assert.deepEqual([calls[0]!.method, calls[0]!.path], ["DELETE", `/payments/${b3!.gatewayId}`]);
  const c3 = await db.clientCharge.findUniqueOrThrow({ where: { id: b3!.id } });
  assert.deepEqual([c3.status, c3.gatewayId, c3.paymentUrl], ["CANCELED", null, null]);
  // reaberta, volta a poder ser emitida
  assert.equal((await actions.setChargeStatus(b3!.id, "OPEN")).ok, true);
  assert.equal((await actions.emitCharges(A.org.id, b3!.id)).ok, true);
  calls.length = 0;
  assert.equal((await actions.deleteCharge(b3!.id)).ok, true);
  assert.equal(calls[0]!.method, "DELETE");
});

test("aviso de pagamento: exige o token, dá baixa uma vez só, estorno reabre e exclusão solta o vínculo", async () => {
  const [b1] = await charges({ method: "BOLETO", kind: "SETUP" });
  const id = b1!.gatewayId!;
  assert.equal((await notify("PAYMENT_RECEIVED", { id }, "token-errado-com-o-mesmo-tamanho-xxxxxxxxxxxxx")).status, 401);
  assert.equal((await notify("PAYMENT_RECEIVED", { id }, "")).status, 401);
  assert.equal((await db.clientCharge.findUniqueOrThrow({ where: { id: b1!.id } })).status, "OPEN");

  assert.equal((await notify("PAYMENT_OVERDUE", { id, status: "OVERDUE" })).status, 200);
  let c = await db.clientCharge.findUniqueOrThrow({ where: { id: b1!.id } });
  assert.deepEqual([c.status, c.gatewayStatus], ["OPEN", "OVERDUE"]);

  assert.equal((await notify("PAYMENT_RECEIVED", { id, status: "RECEIVED", paymentDate: "2031-03-18", clientPaymentDate: "2031-03-17" })).status, 200);
  c = await db.clientCharge.findUniqueOrThrow({ where: { id: b1!.id } });
  assert.deepEqual([c.status, c.paidAt!.toISOString().slice(0, 10), c.gatewayStatus], ["PAID", "2031-03-17", "RECEIVED"]);
  // o Asaas repete avisos: a data da baixa não muda
  await notify("PAYMENT_CONFIRMED", { id, status: "CONFIRMED", paymentDate: "2031-03-30" });
  assert.equal((await db.clientCharge.findUniqueOrThrow({ where: { id: b1!.id } })).paidAt!.toISOString().slice(0, 10), "2031-03-17");

  await notify("PAYMENT_REFUNDED", { id, status: "REFUNDED" });
  c = await db.clientCharge.findUniqueOrThrow({ where: { id: b1!.id } });
  assert.deepEqual([c.status, c.paidAt], ["OPEN", null]);
  await notify("PAYMENT_DELETED", { id });
  c = await db.clientCharge.findUniqueOrThrow({ where: { id: b1!.id } });
  assert.deepEqual([c.status, c.gatewayId, c.paymentUrl, c.gatewayStatus], ["OPEN", null, null, "DELETED"]);

  // cobrança desconhecida, outro tipo de aviso e corpo quebrado: aceitos e ignorados (a fila do Asaas não para)
  assert.equal((await notify("PAYMENT_RECEIVED", { id: "pay_que_nao_e_nosso" })).status, 200);
  assert.equal((await notify("TRANSFER_DONE", { id })).status, 200);
  const broken = await hook.POST(new Request("http://localhost/api/public/asaas", { method: "POST", headers: { "asaas-access-token": TOKEN }, body: "{não é json" }));
  assert.equal(broken.status, 200);
});
