/**
 * Entrada no sistema: mesma resposta para e-mail inexistente e senha errada, e destino só dentro do sistema.
 * Rodar: npm run test:integration
 */
import { after, before, mock, test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { cleanup, db, form, load, makeOrg, type TestOrg } from "./harness";

let actions: typeof import("../../src/actions/auth");
let A: TestOrg;
const PASSWORD = "senha-de-teste-123";

before(async () => {
  await load();
  actions = await import("../../src/actions/auth");
  const { hashPassword } = await import("../../src/lib/auth");
  A = await makeOrg("Entrada");
  await db.user.update({ where: { id: A.owner.id }, data: { passwordHash: await hashPassword(PASSWORD) } });
});
after(cleanup);

/** Chama a ação de entrada: devolve o estado do formulário ou, quando ela redireciona, o destino. */
async function enter(values: Record<string, string>) {
  try {
    return { state: await actions.login(undefined, form(values)), redirect: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (!message.startsWith("REDIRECT:")) throw e;
    return { state: undefined, redirect: message.slice("REDIRECT:".length) };
  }
}

test("e-mail inexistente e senha errada recebem a mesma resposta", async () => {
  const wrong = await enter({ email: A.owner.email, password: "outra-senha-qualquer" });
  const unknown = await enter({ email: `ninguem.${Date.now()}@teste.local`, password: "outra-senha-qualquer" });
  assert.equal(wrong.state?.error, "E-mail ou senha inválidos");
  assert.deepEqual(unknown.state, wrong.state);
});

test("e-mail inexistente também passa pela comparação de senha (o tempo de resposta não revela quem tem cadastro)", async () => {
  const spy = mock.method(bcrypt, "compare");
  try {
    await enter({ email: `ninguem.${Date.now()}@teste.local`, password: "outra-senha-qualquer" });
    assert.equal(spy.mock.callCount(), 1, "a comparação de senha precisa acontecer mesmo sem conta");
  } finally {
    spy.mock.restore();
  }
});

test("senha certa entra e leva ao destino pedido, desde que seja um caminho interno", async () => {
  assert.equal((await enter({ email: A.owner.email, password: PASSWORD })).redirect, "/");
  assert.equal((await enter({ email: A.owner.email, password: PASSWORD, next: "/deals?view=list" })).redirect, "/deals?view=list");
  for (const next of ["//site-externo.test/x", "/\\site-externo.test", "https://site-externo.test/", "site-externo.test"])
    assert.equal((await enter({ email: A.owner.email, password: PASSWORD, next })).redirect, "/", `destino externo aceito: ${next}`);
});

test("conta desativada não entra, mesmo com a senha certa", async () => {
  await db.membership.update({ where: { id: A.ownerMembership.id }, data: { active: false } });
  try {
    const r = await enter({ email: A.owner.email, password: PASSWORD });
    assert.equal(r.redirect, null);
    assert.match(r.state?.error ?? "", /desativado/);
  } finally {
    await db.membership.update({ where: { id: A.ownerMembership.id }, data: { active: true } });
  }
});
