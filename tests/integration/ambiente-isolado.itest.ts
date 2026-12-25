/**
 * Ambiente isolado (prévia, homologação): o agendador não roda e nada sai para serviços reais, mesmo com as
 * credenciais presentes e mesmo quando uma página autenticada tenta disparar o agendador.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, cleanup, db, form, load, makeOrg, type TestOrg } from "./harness";

let A: TestOrg;
const realFetch = globalThis.fetch;
const outbound: string[] = [];
const saved = { ...process.env };

before(async () => {
  await load();
  A = await makeOrg("Isolado");
  // credenciais FICTÍCIAS de serviços reais: se o isolamento falhar, o teste vê a tentativa (e a intercepta)
  process.env.ASAAS_API_KEY = "$aact_prod_chave-ficticia";
  delete process.env.ASAAS_API_URL;
  // o .env local pode apontar o WhatsApp para um simulador (teste de ponta a ponta): aqui o alvo é o endereço real
  delete process.env.WHATSAPP_GRAPH_URL;
  process.env.RESEND_API_KEY = "re_ficticia";
  process.env.EMAIL_FROM = "Teste <teste@exemplo.test>";
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    outbound.push(String(input instanceof Request ? input.url : input));
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
});
after(async () => {
  globalThis.fetch = realFetch;
  for (const k of ["NUCLEO_ISOLADO", "ASAAS_API_KEY", "ASAAS_API_URL", "WHATSAPP_GRAPH_URL", "RESEND_API_KEY", "EMAIL_FROM"]) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  await cleanup();
});

test("isolado: agendador (cron e disparo ao usar o sistema) não roda", async () => {
  const scheduler = await import("../../src/lib/scheduler");
  await db.organization.update({ where: { id: A.org.id }, data: { automationTickAt: null } });
  process.env.NUCLEO_ISOLADO = "1";
  assert.deepEqual(await scheduler.runAll(), { orgs: 0, fired: 0, skipped: "ambiente isolado" });
  await scheduler.tick(A.org.id);
  assert.equal((await db.organization.findUniqueOrThrow({ where: { id: A.org.id } })).automationTickAt, null, "o disparo oportunista nem chega a reservar a vez");
  // fora do isolamento o mesmo disparo reserva a vez (prova de que o teste acima mede o bloqueio)
  delete process.env.NUCLEO_ISOLADO;
  await scheduler.tick(A.org.id);
  assert.ok((await db.organization.findUniqueOrThrow({ where: { id: A.org.id } })).automationTickAt);
});

test("isolado: e-mail, WhatsApp e Asaas não saem, mesmo com credenciais presentes", async () => {
  process.env.NUCLEO_ISOLADO = "1";
  outbound.length = 0;
  const email = await import("../../src/lib/email");
  const wa = await import("../../src/lib/whatsapp/client");
  assert.equal(email.emailEnabled(), false);
  assert.equal(await email.sendEmail("alguem@exemplo.test", "Assunto", "Texto"), false);
  const sent = await wa.sendText("000", "token-ficticio", "5511999990000", "oi");
  assert.equal(sent.ok, false);
  assert.match((sent as { error: string }).error, /Ambiente isolado/);
  assert.equal((await wa.listTemplates("000", "token-ficticio")).ok, false);

  // emissão no Asaas: recusada antes da chamada, e a cobrança NÃO fica presa em verificação
  const actions = await import("../../src/actions/clients");
  const P = await makeOrg("Isoladop");
  await db.user.update({ where: { id: P.owner.id }, data: { superadmin: true } });
  await actAs(P.owner.id, P.org.id);
  assert.equal((await actions.saveClientAccount(A.org.id, form({ status: "ACTIVE", document: "11.222.333/0001-81" }))).ok, true);
  assert.equal((await actions.generateCharges(A.org.id, form({ kind: "SETUP", method: "BOLETO", amount: "100", installments: "1", firstDue: "2031-03-10" }))).ok, true);
  const r = await actions.emitCharges(A.org.id);
  assert.match((r as { error: string }).error, /Ambiente isolado/);
  const c = await db.clientCharge.findFirstOrThrow({ where: { orgId: A.org.id } });
  assert.deepEqual([c.gatewayId, c.gatewayAttemptAt, c.gatewayReview], [null, null, null]);
  assert.deepEqual(outbound, [], "nenhuma chamada externa pode ter sido tentada");
});
