/**
 * Testes de unidade da lógica pura (sem banco e sem servidor).
 * Rodar: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceDate, evalFormula, nextInstallment, RECUR_RESET, recurrenceAnchor, recurrenceOf } from "../src/lib/module-logic";
import { isOptOut } from "../src/lib/whatsapp/opt-out";
import { contactKeys, groupByKeys } from "../src/lib/contact-keys";
import { MODULE_TEMPLATES } from "../src/lib/module-templates";
import { parseCsv, toCsv } from "../src/lib/csv";
import { chargeState, chargeTransition, gatewayEffect, monthlyDueDates, splitInstallments, validDocument } from "../src/lib/client-billing";
import { dayStartUtc, localToUtc, monthOf, monthStartUtc, utcToLocal } from "../src/lib/zoned";

const SP = "America/Sao_Paulo";

test("fuso: hora local da empresa vira o instante UTC correto e volta igual", () => {
  const utc = localToUtc("2026-12-15T14:00", SP)!;
  assert.equal(utc.toISOString(), "2026-12-15T17:00:00.000Z");
  assert.equal(utcToLocal(utc, SP), "2026-12-15T14:00");
  // salvar várias vezes não desloca o horário
  let v = "2026-12-15T14:00";
  for (let i = 0; i < 5; i++) v = utcToLocal(localToUtc(v, SP)!, SP);
  assert.equal(v, "2026-12-15T14:00");
});

test("fuso: o dia e o mês viram à meia-noite da empresa, não do servidor", () => {
  // 22h de 31/12 em São Paulo já é 1º/01 em UTC
  const late = new Date("2027-01-01T01:00:00Z");
  assert.deepEqual(monthOf(late, SP), { year: 2026, month0: 11 });
  assert.equal(dayStartUtc(late, SP).toISOString(), "2026-12-31T03:00:00.000Z");
  assert.equal(monthStartUtc(2026, 11, SP).toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(monthStartUtc(2026, 12, SP).toISOString(), "2027-01-01T03:00:00.000Z"); // mês 12 = janeiro seguinte
  assert.equal(monthStartUtc(2026, -1, SP).toISOString(), "2025-12-01T03:00:00.000Z");
});

test("repetição: avança mantendo o dia original do vencimento", () => {
  assert.equal(advanceDate("2026-01-15", { months: 1 }), "2026-02-15");
  assert.equal(advanceDate("2026-12-10", { months: 1 }), "2027-01-10");
  assert.equal(advanceDate("2026-03-10T09:30", { days: 7 }), "2026-03-17T09:30");
  // dia 31 → fevereiro cai no 28, mas março volta ao 31 graças ao dia âncora
  const feb = advanceDate("2026-01-31", { months: 1 }, 31)!;
  assert.equal(feb, "2026-02-28");
  assert.equal(advanceDate(feb, { months: 1 }, 31), "2026-03-31");
  assert.equal(advanceDate(feb, { months: 1 }), "2026-03-28"); // sem âncora, ficava preso no 28
  assert.equal(advanceDate("texto", { months: 1 }), null);
});

test("repetição: parcelas avançam e a última encerra a série", () => {
  assert.deepEqual(nextInstallment("2/6"), { value: "3/6", done: false });
  assert.deepEqual(nextInstallment(" 5 / 6 "), { value: "6/6", done: false });
  assert.deepEqual(nextInstallment("6/6"), { value: "6/6", done: true });
  assert.deepEqual(nextInstallment("entrada"), { value: "entrada", done: false });
  assert.deepEqual(nextInstallment(null), { value: null, done: false });
});

test("repetição: reconhece as opções dos modelos", () => {
  assert.deepEqual(recurrenceOf("Mensal"), { months: 1 });
  assert.equal(recurrenceOf("Não repete"), null);
  assert.equal(recurrenceOf(""), null);
});

test("fórmulas: calcula sem executar código e trata divisão por zero", () => {
  const get = (k: string) => ({ a: 10, b: 4, zero: 0 })[k] ?? null;
  assert.equal(evalFormula("{a}+{b}*2", get), 18);
  assert.equal(evalFormula("max({a}; {b})-min({a}; {b})", get), 6);
  assert.equal(evalFormula("{a}/{zero}", get), null);
  // nada além de números, campos e as funções previstas é aceito
  assert.throws(() => evalFormula("process.exit(1)", get));
});

test("CSV: exporta para o Excel em português e protege contra fórmulas", () => {
  const csv = toCsv([
    { nome: "Ana", valor: 10 },
    { nome: "=HYPERLINK(\"http://x\")", valor: -5, cf_extra: "só na 2ª linha" },
    { nome: "Loja; filial", valor: "-12,50", cf_extra: "+55 11 99999-0000" },
  ]);
  const lines = csv.replace(/^﻿/, "").split("\r\n");
  assert.equal(csv.charCodeAt(0), 0xfeff); // BOM: acentos corretos no Excel
  assert.equal(lines[0], "nome;valor;cf_extra"); // coluna que só aparece depois não some
  assert.ok(lines[2]!.startsWith("\"'=HYPERLINK")); // texto com cara de fórmula é neutralizado
  assert.ok(lines[3]!.includes("-12,50")); // número negativo continua número
  assert.ok(lines[3]!.includes(";+55 11 99999-0000")); // telefone com + continua igual (volta inteiro na reimportação)
  assert.ok(lines[3]!.startsWith("\"Loja; filial\"")); // separador dentro do valor fica entre aspas
});

test("CSV: o que é exportado pode ser lido de volta", () => {
  const rows = [{ nome: "João \"JJ\" Silva", email: "j@x.com", obs: "linha 1\nlinha 2" }];
  assert.deepEqual(parseCsv(toCsv(rows)), [{ nome: "João \"JJ\" Silva", email: "j@x.com", obs: "linha 1\nlinha 2" }]);
});

test("CSV: etiquetas em lista também são protegidas; números e telefones não ganham apóstrofo", () => {
  const csv = toCsv([{ etiquetas: ["=cmd", "vip"], saldo: -5, fone: "+5511999990000", obs: "-R$ 5" }]);
  const line = csv.split("\r\n")[1]!;
  assert.ok(line.startsWith("\"'=cmd, vip\";"));
  assert.ok(line.includes(";-5;+5511999990000;"));
  assert.ok(line.endsWith("'-R$ 5"));
});

test("repetição: o dia âncora vale até alguém mudar a data à mão", () => {
  assert.equal(recurrenceAnchor("2026-02-28", 31), 31); // 28/02 é o dia 31 encurtado: mantém
  assert.equal(recurrenceAnchor("2026-02-10", 31), 10); // data editada: o novo dia passa a valer
  assert.equal(recurrenceAnchor("2026-03-15", undefined), 15);
  assert.equal(advanceDate("2026-02-10", { months: 1 }, recurrenceAnchor("2026-02-10", 31)), "2026-03-10");
});

test("repetição: só zera campos que existem no modelo e nunca o prazo, a repetição ou um campo obrigatório", () => {
  for (const [key, fields] of Object.entries(RECUR_RESET)) {
    const tpl = MODULE_TEMPLATES.find((t) => t.key === key);
    assert.ok(tpl, `modelo ${key} existe`);
    assert.ok(tpl!.fields.some((f) => f.recur), `modelo ${key} tem repetição`);
    for (const f of fields) {
      const def = tpl!.fields.find((x) => x.key === f);
      assert.ok(def, `${key}.${f} existe no modelo`);
      assert.ok(!def!.due && !def!.recur && !def!.required, `${key}.${f} pode ser zerado`);
    }
  }
  assert.equal(RECUR_RESET["cambio-kyc"], undefined); // "documento" ali é o CPF/CNPJ do cliente
});

test("WhatsApp: reconhece pedido de descadastro sem confundir com atendimento", () => {
  for (const t of ["SAIR", "sair por favor", "parar", "pare de enviar mensagens", "Stop 🙏", "descadastrar", "não quero mais receber mensagens de vocês", "nao quero receber", "cancelar", "Cancelar!", "cancelar as mensagens", "cancelar inscrição"])
    assert.equal(isOptOut(t), true, t);
  for (const t of ["cancelar meu pedido", "cancelar o agendamento de amanhã", "quero parar de fumar", "sairá quando?", "paramos por hoje", "bom dia", "", null])
    assert.equal(isOptOut(t), false, String(t));
});

test("duplicados: o mesmo telefone é reconhecido com máscara, DDI ou sem o nono dígito", () => {
  const k = (phone: string) => contactKeys({ phone })[0];
  assert.equal(k("(11) 99999-0000"), k("5511999990000"));
  assert.equal(k("11 9999-0000"), k("+55 11 99999-0000")); // com e sem o nono dígito
  assert.notEqual(k("(11) 99999-0000"), k("(21) 99999-0000")); // DDD diferente é outra pessoa
  assert.deepEqual(contactKeys({ email: " Ana@Exemplo.COM " }), ["e:ana@exemplo.com"]);
  assert.deepEqual(contactKeys({ email: "sem-arroba", phone: "123" }), []); // dado inválido não vira chave
});

test("duplicados: agrupa por qualquer chave em comum, inclusive em cadeia", () => {
  const items = [
    { id: "a", email: "ana@x.com", phone: "11999990000" },
    { id: "b", email: null, phone: "(11) 99999-0000" }, // mesmo telefone de a
    { id: "c", email: "ana@x.com", phone: "21988887777" }, // mesmo e-mail de a
    { id: "d", email: null, phone: "21 98888-7777" }, // mesmo telefone de c: entra pela cadeia
    { id: "e", email: "outra@x.com", phone: "31977776666" },
    { id: "f", email: null, phone: null },
  ];
  const groups = groupByKeys(items, contactKeys);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0]!.map((i) => i.id).sort(), ["a", "b", "c", "d"]);
});

test("cobrança de clientes: as parcelas somam exatamente o total, com a diferença de centavos na última", () => {
  assert.deepEqual(splitInstallments(100, 3), [33.33, 33.33, 33.34]);
  assert.deepEqual(splitInstallments(1200, 12), Array(12).fill(100));
  assert.deepEqual(splitInstallments(0.05, 2), [0.02, 0.03]);
  assert.deepEqual(splitInstallments(999.99, 1), [999.99]);
  for (const [total, n] of [[1999.9, 7], [3500, 24], [10.01, 12], [123456.78, 11]] as const) {
    const parts = splitInstallments(total, n);
    assert.equal(parts.length, n);
    assert.equal(Math.round(parts.reduce((s, v) => s + v, 0) * 100), Math.round(total * 100), `${total} em ${n}x`);
  }
});

test("cobrança de clientes: vencimentos mensais mantêm o dia e respeitam meses curtos e virada de ano", () => {
  assert.deepEqual(monthlyDueDates("2026-11-10", 4), ["2026-11-10", "2026-12-10", "2027-01-10", "2027-02-10"]);
  assert.deepEqual(monthlyDueDates("2027-01-31", 4), ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  assert.deepEqual(monthlyDueDates("2028-01-30", 2), ["2028-01-30", "2028-02-29"]); // bissexto
  assert.deepEqual(monthlyDueDates("31/01/2027", 3), []);
});

test("cobrança de clientes: em aberto só vira atraso no dia seguinte ao vencimento", () => {
  const c = (status: string) => ({ status, dueAt: new Date("2026-12-10T12:00:00Z") });
  assert.equal(chargeState(c("OPEN"), "2026-12-10"), "OPEN");
  assert.equal(chargeState(c("OPEN"), "2026-12-11"), "OVERDUE");
  assert.equal(chargeState(c("PAID"), "2027-01-01"), "PAID");
  assert.equal(chargeState(c("CANCELED"), "2027-01-01"), "CANCELED");
});

test("gateway: CPF e CNPJ são conferidos pelos dígitos verificadores", () => {
  assert.equal(validDocument("529.982.247-25"), "52998224725");
  assert.equal(validDocument("11.222.333/0001-81"), "11222333000181");
  for (const bad of ["529.982.247-26", "11.222.333/0001-80", "111.111.111-11", "00000000000000", "123", "", null]) assert.equal(validDocument(bad), null, String(bad));
});

test("gateway: confirmado e recebido são coisas diferentes; estorno reabre; contestação vai para revisão", () => {
  assert.equal(gatewayEffect("PAYMENT_CONFIRMED"), "confirmed");
  assert.equal(gatewayEffect("PAYMENT_RECEIVED"), "settled");
  assert.equal(gatewayEffect("PAYMENT_REFUNDED"), "reopen");
  assert.equal(gatewayEffect("PAYMENT_RECEIVED_IN_CASH_UNDONE"), "reopen");
  assert.equal(gatewayEffect("PAYMENT_DELETED"), "unlink");
  for (const e of ["PAYMENT_CHARGEBACK_REQUESTED", "PAYMENT_CHARGEBACK_DISPUTE", "PAYMENT_PARTIALLY_REFUNDED", "PAYMENT_RESTORED"]) assert.equal(gatewayEffect(e), "review", e);
  for (const e of ["PAYMENT_CREATED", "PAYMENT_OVERDUE", "PAYMENT_UPDATED", "PAYMENT_BANK_SLIP_VIEWED", "PAYMENT_AWAITING_RISK_ANALYSIS", "QUALQUER"]) assert.equal(gatewayEffect(e), "none", e);
});

test("gateway: a decisão sobre um aviso não depende da ordem de chegada", () => {
  const c = (status: string, o: Partial<{ settled: boolean; gatewayEventAt: string | null; reversed: boolean }> = {}) => ({ status, settled: false, gatewayEventAt: null, reversed: false, ...o });
  const t = "2031-01-10 10:00:00";
  assert.deepEqual(chargeTransition(c("OPEN"), "confirmed", t), { kind: "pay", settle: false });
  assert.deepEqual(chargeTransition(c("OPEN"), "settled", t), { kind: "pay", settle: true });
  assert.deepEqual(chargeTransition(c("PAID"), "settled", t), { kind: "settle" });
  assert.equal(chargeTransition(c("PAID", { settled: true }), "confirmed", t).kind, "ignore"); // liquidado não volta a confirmado
  assert.equal(chargeTransition(c("PAID", { settled: true }), "settled", t).kind, "ignore");
  assert.equal(chargeTransition(c("OPEN", { gatewayEventAt: "2031-01-12 00:00:00", reversed: true }), "settled", t).kind, "ignore"); // pagamento anterior ao estorno
  assert.deepEqual(chargeTransition(c("OPEN", { gatewayEventAt: "2031-01-09 00:00:00", reversed: true }), "settled", t), { kind: "pay", settle: true });
  assert.equal(chargeTransition(c("OPEN", { reversed: true }), "settled", null).kind, "review"); // sem data, depois de estorno
  assert.deepEqual(chargeTransition(c("PAID"), "reopen", t), { kind: "reopen" });
  assert.equal(chargeTransition(c("PAID", { gatewayEventAt: "2031-01-11 00:00:00" }), "reopen", t).kind, "ignore");
  assert.deepEqual(chargeTransition(c("OPEN"), "reopen", t), { kind: "reopen" }); // estorno que chega antes do pagamento
  assert.equal(chargeTransition(c("CANCELED"), "reopen", t).kind, "ignore");
  assert.deepEqual(chargeTransition(c("OPEN"), "unlink", t), { kind: "unlink" });
  assert.equal(chargeTransition(c("PAID"), "unlink", t).kind, "review");
  assert.equal(chargeTransition(c("CANCELED"), "settled", t).kind, "review");
  assert.equal(chargeTransition(c("PAID"), "review", t).kind, "review");
  assert.deepEqual(chargeTransition(c("PAID"), "none", t), { kind: "note" });
});
