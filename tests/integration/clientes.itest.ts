/**
 * Clientes da plataforma: só o superadmin administra clientes e cobranças, cada cliente só alcança o que é seu,
 * e cliente pendente ou suspenso não entra.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, cleanup, db, form, load, makeOrg, type TestOrg } from "./harness";

let actions: typeof import("../../src/actions/clients");
let auth: typeof import("../../src/lib/auth");
let P: TestOrg; // a empresa da plataforma (o dono é superadmin)
let A: TestOrg;
let B: TestOrg;
const created: string[] = [];
const asSuper = () => actAs(P.owner.id, P.org.id);
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 16);

before(async () => {
  await load();
  actions = await import("../../src/actions/clients");
  auth = await import("../../src/lib/auth");
  P = await makeOrg("Plataforma");
  A = await makeOrg("Clientea");
  B = await makeOrg("Clienteb");
  await db.user.update({ where: { id: P.owner.id }, data: { superadmin: true } });
});
after(async () => {
  await db.organization.deleteMany({ where: { id: { in: created } } });
  await db.user.deleteMany({ where: { email: { endsWith: "@cliente-novo.teste.local" } } });
  await cleanup();
});

test("só o superadmin cadastra cliente, lança e altera cobranças e responde solicitações", async () => {
  await asSuper();
  assert.equal((await actions.generateCharges(A.org.id, form({ kind: "SETUP", method: "BOLETO", amount: "100,00", installments: "1", firstDue: "2030-01-10" }))).ok, true);
  const charge = await db.clientCharge.findFirstOrThrow({ where: { orgId: A.org.id } });
  for (const [user, org] of [[A.owner, A.org], [A.seller, A.org], [B.owner, B.org]] as const) {
    await actAs(user.id, org.id);
    assert.equal((await actions.createClient(form({ company: "Invasora", ownerName: "X", email: "x@cliente-novo.teste.local" }))).ok, false);
    assert.equal((await actions.generateCharges(A.org.id, form({ kind: "SETUP", method: "BOLETO", amount: "1", installments: "1", firstDue: "2030-01-10" }))).ok, false);
    assert.equal((await actions.saveClientAccount(A.org.id, form({ status: "ACTIVE", monthlyValue: "1" }))).ok, false);
    assert.equal((await actions.saveCharge(charge.id, form({ amount: "1", dueAt: "2030-01-10" }))).ok, false);
    assert.equal((await actions.setChargeStatus(charge.id, "PAID")).ok, false);
    assert.equal((await actions.deleteCharge(charge.id)).ok, false);
  }
  const still = await db.clientCharge.findUniqueOrThrow({ where: { id: charge.id } });
  assert.deepEqual([Number(still.amount), still.status], [100, "OPEN"]);
  assert.equal(await db.clientAccount.count({ where: { orgId: A.org.id } }), 0);
  assert.equal(await db.organization.count({ where: { name: "Invasora" } }), 0);
});

test("parcelamento: boleto e cartão dividem o total; mensalidade repete o valor; limites por forma de pagamento", async () => {
  await asSuper();
  const gen = (v: Record<string, string>) => actions.generateCharges(B.org.id, form({ firstDue: "2030-01-31", ...v }));
  assert.equal((await gen({ kind: "SETUP", method: "BOLETO", amount: "1.000,00", installments: "3", description: "Implantação" })).ok, true);
  const boleto = await db.clientCharge.findMany({ where: { orgId: B.org.id, method: "BOLETO" }, orderBy: { installment: "asc" } });
  assert.deepEqual(boleto.map((c) => Number(c.amount)), [333.33, 333.33, 333.34]);
  assert.deepEqual(boleto.map((c) => c.dueAt.toISOString().slice(0, 10)), ["2030-01-31", "2030-02-28", "2030-03-31"]);
  assert.equal(new Set(boleto.map((c) => c.groupId)).size, 1);

  assert.equal((await gen({ kind: "UPGRADE", method: "CARD", amount: "600", installments: "12" })).ok, true);
  assert.equal(await db.clientCharge.count({ where: { orgId: B.org.id, method: "CARD" } }), 12);
  assert.equal((await gen({ kind: "UPGRADE", method: "CARD", amount: "600", installments: "13" })).ok, false); // cartão: até 12
  assert.equal((await gen({ kind: "SETUP", method: "BOLETO", amount: "600", installments: "25" })).ok, false); // boleto: até 24
  assert.equal((await gen({ kind: "SETUP", method: "BOLETO", amount: "0", installments: "1" })).ok, false);
  assert.equal((await gen({ kind: "SETUP", method: "BOLETO", amount: "10", installments: "1", paymentUrl: "javascript:alert(1)" })).ok, false);

  assert.equal((await gen({ kind: "MONTHLY", method: "PIX", amount: "250", installments: "6" })).ok, true);
  const monthly = await db.clientCharge.findMany({ where: { orgId: B.org.id, kind: "MONTHLY" } });
  assert.deepEqual([monthly.length, monthly.reduce((s, c) => s + Number(c.amount), 0)], [6, 1500]);
});

test("baixa, reabertura e exclusão de parcela: paga não pode ser excluída", async () => {
  await asSuper();
  const c = await db.clientCharge.findFirstOrThrow({ where: { orgId: B.org.id, method: "BOLETO", installment: 1 } });
  assert.equal((await actions.saveCharge(c.id, form({ amount: "400,00", dueAt: "2030-02-05", method: "PIX", description: "Entrada" }))).ok, true);
  assert.equal((await actions.setChargeStatus(c.id, "PAID")).ok, true);
  let now = await db.clientCharge.findUniqueOrThrow({ where: { id: c.id } });
  assert.deepEqual([Number(now.amount), now.method, now.status, !!now.paidAt], [400, "PIX", "PAID", true]);
  assert.equal((await actions.deleteCharge(c.id)).ok, false);
  assert.equal((await actions.setChargeStatus(c.id, "OPEN")).ok, true);
  now = await db.clientCharge.findUniqueOrThrow({ where: { id: c.id } });
  assert.deepEqual([now.status, now.paidAt], ["OPEN", null]);
  assert.equal((await actions.deleteCharge(c.id)).ok, true);
  assert.equal(await db.clientCharge.count({ where: { id: c.id } }), 0);
});

test("solicitações: o cliente abre, a DRAP responde e agenda; outra empresa não lê nem responde", async () => {
  await actAs(A.owner.id, A.org.id);
  assert.equal((await actions.createClientRequest(form({ type: "MEETING", body: "Alinhar a implantação" }))).ok, false); // sem horário
  assert.equal((await actions.createClientRequest(form({ type: "MEETING", body: "Alinhar", preferredAt: "2020-01-01T10:00" }))).ok, false); // passado
  assert.equal((await actions.createClientRequest(form({ type: "UPGRADE", body: "Quero", moduleKey: "nao-existe" }))).ok, false);
  const r = await actions.createClientRequest(form({ type: "MEETING", subject: "Alinhamento", body: "Alinhar a implantação", preferredAt: inDays(3) }));
  assert.equal(r.ok, true);
  const id = (r as { id: string }).id;
  let req = await db.clientRequest.findUniqueOrThrow({ where: { id }, include: { messages: true } });
  assert.deepEqual([req.orgId, req.status, req.unreadPlatform, req.unreadClient, req.messages.length], [A.org.id, "OPEN", true, false, 1]);
  for (const type of ["MESSAGE", "SUPPORT", "CUSTOM"]) assert.equal((await actions.createClientRequest(form({ type, body: `Pedido ${type}` }))).ok, true);

  // vendedor da própria empresa não usa o canal; a outra empresa não alcança a conversa
  await actAs(A.seller.id, A.org.id);
  assert.equal((await actions.createClientRequest(form({ type: "MESSAGE", body: "oi" }))).ok, false);
  assert.equal((await actions.replyClientRequest(id, form({ body: "oi" }))).ok, false);
  await actAs(B.owner.id, B.org.id);
  assert.equal((await actions.replyClientRequest(id, form({ body: "intrusão" }))).ok, false);
  assert.equal((await actions.updateMyClientRequest(id, "cancel")).ok, false);
  assert.equal((await actions.answerClientRequest(id, form({ body: "intrusão" }))).ok, false);
  assert.equal((await actions.markRequestSeen(id)).ok, false);

  await asSuper();
  assert.equal((await actions.answerClientRequest(id, form({ body: "Confirmado!", scheduledAt: inDays(4) }))).ok, true);
  req = await db.clientRequest.findUniqueOrThrow({ where: { id }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  assert.deepEqual([req.status, req.unreadPlatform, req.unreadClient, !!req.scheduledAt, req.messages.length, req.messages[1]!.fromPlatform], ["SCHEDULED", false, true, true, 2, true]);

  await actAs(A.owner.id, A.org.id);
  assert.equal((await actions.updateMyClientRequest(id, "seen")).ok, true);
  assert.equal((await actions.replyClientRequest(id, form({ body: "Obrigado" }))).ok, true);
  req = await db.clientRequest.findUniqueOrThrow({ where: { id }, include: { messages: true } });
  assert.deepEqual([req.status, req.unreadPlatform, req.unreadClient, req.messages.length], ["SCHEDULED", true, false, 3]);
  assert.equal((await actions.updateMyClientRequest(id, "cancel")).ok, true);
  assert.equal((await actions.replyClientRequest(id, form({ body: "de novo" }))).ok, false);
  assert.equal(await db.clientRequestMessage.count({ where: { fromPlatform: false, body: "intrusão" } }), 0);
});

test("upgrade: só pede módulo elegível e não instala nem cobra", async () => {
  const { MODULE_TEMPLATES } = await import("../../src/lib/module-templates");
  const have = MODULE_TEMPLATES.find((t) => t.key === "equipamentos")!;
  const want = MODULE_TEMPLATES.find((t) => t.key === "manutencoes")!;
  await db.customModule.create({ data: { orgId: A.org.id, templateKey: have!.key, key: `${have!.key}-teste`, name: have!.name, singular: have!.singular, prefix: have!.prefix, icon: have!.icon, color: have!.color } });
  await actAs(A.owner.id, A.org.id);
  const where = { orgId: A.org.id };
  const counts = async () => Promise.all([
    db.customModule.count({ where }), db.clientCharge.count({ where }), db.clientRequest.count({ where }),
  ]);
  const [modulesBefore, chargesBefore, requestsBefore] = await counts();
  assert.equal((await actions.createClientRequest(form({ type: "UPGRADE", body: "Quero", moduleKey: have.key }))).ok, false);
  for (const key of ["prontuarios", "cambio-kyc", "cambio-pld"]) {
    const denied = await actions.createClientRequest(form({ type: "UPGRADE", body: "Quero", moduleKey: key }));
    assert.equal(denied.ok, false, key);
    assert.match(denied.error ?? "", /pedido direto/);
  }
  assert.deepEqual(await counts(), [modulesBefore, chargesBefore, requestsBefore]);
  const r = await actions.createClientRequest(form({ type: "UPGRADE", body: "Quero", moduleKey: want!.key }));
  assert.equal(r.ok, true);
  const req = await db.clientRequest.findUniqueOrThrow({ where: { id: (r as { id: string }).id } });
  assert.deepEqual([req.moduleKey, req.subject], [want.key, `Upgrade: ${want.name}`]);
  assert.deepEqual(await counts(), [modulesBefore, chargesBefore, requestsBefore + 1]);
});

test("cliente pendente ou suspenso não entra nem executa ações; reativado, volta; superadmin não é barrado", async () => {
  await asSuper();
  assert.equal((await actions.saveClientAccount(A.org.id, form({ status: "SUSPENDED", plan: "Pro", monthlyValue: "499,90" }))).ok, true);
  const acc = await db.clientAccount.findUniqueOrThrow({ where: { orgId: A.org.id } });
  assert.deepEqual([acc.status, acc.plan, Number(acc.monthlyValue)], ["SUSPENDED", "Pro", 499.9]);
  assert.equal((await actions.saveClientAccount(P.org.id, form({ status: "SUSPENDED" }))).ok, false); // não se tranca do lado de fora

  await actAs(A.owner.id, A.org.id);
  assert.equal((await auth.getContext())!.blocked, "SUSPENDED");
  assert.equal(await auth.apiContext(), null);
  await assert.rejects(auth.requireContext(), /REDIRECT:\/acesso/);
  assert.equal((await actions.createClientRequest(form({ type: "MESSAGE", body: "oi" }))).ok, false);
  assert.equal((await actions.replyClientRequest("qualquer", form({ body: "oi" }))).ok, false);
  assert.equal(await db.clientRequestMessage.count({ where: { body: "oi", request: { orgId: A.org.id } } }), 0);

  // o superadmin continua entrando na empresa suspensa para dar suporte
  await actAs(P.owner.id, A.org.id);
  assert.equal((await auth.requireContext()).blocked, null);
  // empresa sem conta de cliente (as que já existiam) segue liberada
  await actAs(B.owner.id, B.org.id);
  assert.equal((await auth.requireContext()).blocked, null);

  await asSuper();
  assert.equal((await actions.saveClientAccount(A.org.id, form({ status: "ACTIVE" }))).ok, true);
  await actAs(A.owner.id, A.org.id);
  assert.equal((await auth.requireContext()).blocked, null);
});

test("cadastro de cliente: cria empresa, responsável, conta e link de primeiro acesso; contrato assinado só é usado uma vez", async () => {
  await asSuper();
  const contract = await db.contract.findFirst({ where: { orgId: P.org.id } });
  assert.equal(contract, null);
  assert.equal((await actions.createClient(form({ company: "Nova", ownerName: "Maria", email: "maria@cliente-novo.teste.local", contractId: "inexistente" }))).ok, false);
  const r = await actions.createClient(form({ company: "Cliente Novo Teste", ownerName: "Maria", email: "Maria@cliente-novo.teste.local", status: "PENDING", plan: "Essencial", setupValue: "3.000,00", monthlyValue: "297" }));
  assert.equal(r.ok, true);
  const orgId = (r as { id: string }).id;
  created.push(orgId);
  assert.match(r.accessLink ?? "", /^\/reset\/.+/);
  const org = await db.organization.findUniqueOrThrow({ where: { id: orgId }, include: { clientAccount: true, memberships: { include: { user: true } }, pipelines: true } });
  assert.deepEqual([org.clientAccount!.status, org.clientAccount!.plan, Number(org.clientAccount!.setupValue), Number(org.clientAccount!.monthlyValue)], ["PENDING", "Essencial", 3000, 297]);
  assert.deepEqual([org.memberships.length, org.memberships[0]!.role, org.memberships[0]!.user.email], [1, "OWNER", "maria@cliente-novo.teste.local"]);
  assert.ok(org.pipelines.length >= 1);
  // pendente: o responsável ainda não entra
  await actAs(org.memberships[0]!.user.id, orgId);
  assert.equal((await auth.getContext())!.blocked, "PENDING");
  // mesmo e-mail em outro cliente: não gera link (trocaria a senha de uma conta que já existe)
  await asSuper();
  const again = await actions.createClient(form({ company: "Cliente Novo Teste 2", ownerName: "Maria", email: "maria@cliente-novo.teste.local" }));
  assert.equal(again.ok, true);
  created.push((again as { id: string }).id);
  assert.equal(again.accessLink, undefined);
});
