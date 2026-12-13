/**
 * WhatsApp Flows: criptografia no padrão da Meta e regras de navegação entre telas.
 * Rodar: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { constants, createCipheriv, createDecipheriv, publicEncrypt, randomBytes } from "crypto";
import { decryptFlowRequest, encryptFlowResponse, FlowDecryptError, generateFlowKeyPair } from "../src/lib/whatsapp/flow-crypto";
import { flowReplySummary, flowSchedule, handleFlowRequest, toOption, type FlowDeps } from "../src/lib/whatsapp/flow-logic";

/** Faz o papel da Meta: cifra a requisição com a chave pública e abre a resposta. */
function metaSide(publicKey: string, payload: unknown) {
  const aesKey = randomBytes(16);
  const iv = randomBytes(12);
  const c = createCipheriv("aes-128-gcm", aesKey, iv);
  const data = Buffer.concat([c.update(JSON.stringify(payload)), c.final(), c.getAuthTag()]);
  const envelope = {
    encrypted_aes_key: publicEncrypt({ key: publicKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, aesKey).toString("base64"),
    encrypted_flow_data: data.toString("base64"),
    initial_vector: iv.toString("base64"),
  };
  const open = (b64: string) => {
    const buf = Buffer.from(b64, "base64");
    const d = createDecipheriv("aes-128-gcm", aesKey, Buffer.from(iv.map((b) => ~b & 0xff)));
    d.setAuthTag(buf.subarray(-16));
    return JSON.parse(Buffer.concat([d.update(buf.subarray(0, -16)), d.final()]).toString("utf8"));
  };
  return { envelope, open };
}

test("flow: requisição cifrada pela Meta é aberta e a resposta volta legível para ela", () => {
  const { publicKey, privateKey } = generateFlowKeyPair();
  const { envelope, open } = metaSide(publicKey, { action: "ping", version: "3.0" });
  const { payload, aesKey, iv } = decryptFlowRequest(envelope, privateKey);
  assert.deepEqual(payload, { action: "ping", version: "3.0" });
  assert.deepEqual(open(encryptFlowResponse({ data: { status: "active" } }, aesKey, iv)), { data: { status: "active" } });
});

test("flow: chave errada vira FlowDecryptError (a rota responde 421)", () => {
  const a = generateFlowKeyPair();
  const b = generateFlowKeyPair();
  const { envelope } = metaSide(a.publicKey, { action: "ping" });
  assert.throws(() => decryptFlowRequest(envelope, b.privateKey), FlowDecryptError);
  assert.throws(() => decryptFlowRequest({}, a.privateKey), FlowDecryptError);
});

function deps(): FlowDeps & { saved: unknown[] } {
  const saved: unknown[] = [];
  return {
    saved,
    greeting: "Olá!",
    services: async () => [toOption("p1", "Núcleo CRM", "CRM"), toOption("p2", "Um nome de serviço muito comprido demais")],
    schedule: () => ({ min: "2026-12-14", max: "2027-02-11", blocked: [], hours: [{ id: "09:00", title: "09:00" }] }),
    save: async (action, data, token) => {
      saved.push({ action, data, token });
      return "DRAP-ABC234";
    },
    status: async (p) => (p === "DRAP-ABC234" ? { protocol: p, status: "EM_ANDAMENTO", action: "orcamento" } : null),
  };
}

test("flow: ping, abertura e menu levam às telas certas", async () => {
  const d = deps();
  assert.deepEqual(await handleFlowRequest({ action: "ping", version: "3.0" }, d), { version: "3.0", data: { status: "active" } });
  assert.deepEqual(await handleFlowRequest({ action: "INIT", version: "3.0" }, d), { version: "3.0", screen: "MENU", data: { saudacao: "Olá!" } });
  const cat = await handleFlowRequest({ action: "data_exchange", version: "3.0", data: { acao: "menu", opcao: "catalogo" } }, d);
  assert.equal(cat.screen, "CATALOGO");
  assert.equal((cat.data as { servicos: { title: string }[] }).servicos[1].title.length, 30);
  const orc = await handleFlowRequest({ action: "data_exchange", data: { acao: "catalogo", servico: "p2" } }, d);
  assert.equal(orc.screen, "ORCAMENTO");
  assert.equal((orc.data as { servico_inicial: string }).servico_inicial, "p2");
  const ag = await handleFlowRequest({ action: "data_exchange", data: { acao: "menu", opcao: "agendamento" } }, d);
  assert.deepEqual(Object.keys(ag.data as object).sort(), ["data_maxima", "data_minima", "datas_bloqueadas", "horarios"]);
  const bad = await handleFlowRequest({ action: "data_exchange", data: { acao: "menu", opcao: "x" } }, d);
  assert.equal(bad.screen, "MENU");
});

test("flow: pedidos são gravados só com os campos esperados e devolvem protocolo", async () => {
  const d = deps();
  const r = await handleFlowRequest({ action: "data_exchange", flow_token: "tok", data: { acao: "orcamento", servico: "p1", descricao: " site novo ", prazo: "1mes", nome: "Ana", extra: "x" } }, d);
  assert.equal(r.screen, "SUCESSO");
  assert.equal((r.data as { protocolo: string }).protocolo, "Protocolo DRAP-ABC234");
  assert.deepEqual(d.saved[0], { action: "orcamento", data: { servico: "p1", descricao: "site novo", prazo: "1mes", nome: "Ana" }, token: "tok" });
});

test("flow: consulta de protocolo encontra e não encontra", async () => {
  const d = deps();
  const ok = await handleFlowRequest({ action: "data_exchange", data: { acao: "acompanhar", protocolo: "drap-abc234" } }, d);
  assert.equal(ok.screen, "STATUS");
  assert.match((ok.data as { status_texto: string }).status_texto, /Em andamento/);
  const no = await handleFlowRequest({ action: "data_exchange", data: { acao: "acompanhar", protocolo: "nada" } }, d);
  assert.match((no.data as { status_texto: string }).status_texto, /Não encontramos/);
  assert.deepEqual(await handleFlowRequest({ action: "data_exchange", data: { error: "x" } }, d), { version: "3.0", data: { acknowledged: true } });
});

test("flow: agenda pula fins de semana e respeita o horário comercial", () => {
  // domingo, 13/12/2026, 16h em São Paulo
  const s = flowSchedule(new Date("2026-12-13T19:00:00Z"), "America/Sao_Paulo", 9, 12, 14);
  assert.equal(s.min, "2026-12-14");
  assert.equal(s.max, "2026-12-27");
  assert.deepEqual(s.blocked, ["2026-12-19", "2026-12-20", "2026-12-26", "2026-12-27"]);
  assert.deepEqual(s.hours.map((h) => h.id), ["09:00", "10:00", "11:00"]);
});

test("flow: resumo da resposta final para a caixa de entrada", () => {
  const r = flowReplySummary(JSON.stringify({ acao: "orcamento", protocolo: "Protocolo DRAP-ABC234", flow_token: "t" }), { servico: "Núcleo CRM", nome: "Ana" });
  assert.equal(r.protocol, "DRAP-ABC234");
  assert.equal(r.text, "[Flow] Pedido de orçamento · DRAP-ABC234\nservico: Núcleo CRM\nnome: Ana");
  assert.equal(flowReplySummary("lixo").text, "[Flow] Resposta de formulário");
});
