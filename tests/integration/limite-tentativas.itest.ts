/**
 * Limite de tentativas (T-001): senha errada por e-mail e por endereço, cadastro, recuperação de senha,
 * formulário público e contador atômico.
 * Rodar: npm run test:integration
 */
import { after, before, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { actAs, cleanup, db, form, load, makeOrg, setHeader, type TestOrg } from "./harness";

let auth: typeof import("../../src/actions/auth");
let settings: typeof import("../../src/actions/settings");
let pub: typeof import("../../src/actions/public");
let limits: typeof import("../../src/lib/rate-limit");
let reset: typeof import("../../src/lib/password-reset");
let A: TestOrg;
let B: TestOrg;
let C: TestOrg;

const PASSWORD = "senha-de-teste-123";
const WRONG = "senha-errada-456";
const INVALID = "E-mail ou senha inválidos";
const LIMIT = /^Muitas tentativas seguidas\. Aguarde \d+ minutos? e tente de novo\./;

// contadores criados aqui, apagados no fim: o banco de teste é reaproveitado entre execuções
const used: [scope: string, id: string][] = [];
/** Endereço novo a cada teste (faixa privada, sorteada): não soma com outros testes nem com a execução anterior. */
function freshIp() {
  const part = () => 1 + Math.floor(Math.random() * 250);
  const ip = `10.${part()}.${part()}.${part()}`;
  for (const scope of ["senha-ip", "cadastro", "recuperacao"]) used.push([scope, ip]);
  setHeader("x-forwarded-for", ip);
  return ip;
}
const track = (email: string) => (used.push(["senha", email.toLowerCase()]), email);
const unknown = (label: string) => track(`ninguem.${label}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@teste.local`);

before(async () => {
  await load();
  auth = await import("../../src/actions/auth");
  settings = await import("../../src/actions/settings");
  pub = await import("../../src/actions/public");
  limits = await import("../../src/lib/rate-limit");
  reset = await import("../../src/lib/password-reset");
  const { hashPassword } = await import("../../src/lib/auth");
  [A, B, C] = await Promise.all([makeOrg("LimiteA"), makeOrg("LimiteB"), makeOrg("LimiteC")]);
  const passwordHash = await hashPassword(PASSWORD);
  await db.user.updateMany({ where: { id: { in: [A, B, C].flatMap((o) => [o.owner.id, o.seller.id]) } }, data: { passwordHash } });
  for (const o of [A, B, C]) for (const u of [o.owner, o.seller]) track(u.email);
});
beforeEach(() => setHeader("x-forwarded-for", null));
after(async () => {
  await db.rateLimit.deleteMany({ where: { key: { in: used.map(([scope, id]) => limits.limitKey(scope, id)) } } });
  await cleanup();
});

/** Chama uma ação de formulário: devolve o estado ou, quando ela redireciona, o destino. */
async function run<T>(action: () => Promise<T>) {
  try {
    return { state: await action(), redirect: null as string | null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (!message.startsWith("REDIRECT:")) throw e;
    return { state: undefined, redirect: message.slice("REDIRECT:".length) };
  }
}
const enter = (email: string, password: string) => run(() => auth.login(undefined, form({ email, password })));
const counter = (scope: string, id: string) => db.rateLimit.findUnique({ where: { key: limits.limitKey(scope, id) } });
const expire = (scope: string, id: string) => db.rateLimit.update({ where: { key: limits.limitKey(scope, id) }, data: { resetAt: new Date(Date.now() - 1000) } });

test("a 6ª tentativa em 15 minutos é recusada sem consultar a senha, mesmo com a senha certa", async () => {
  const email = A.owner.email;
  for (let i = 1; i <= 5; i++) assert.equal((await enter(email, WRONG)).state?.error, INVALID, `tentativa ${i} ainda recebe a resposta comum`);
  const spy = mock.method(bcrypt, "compare");
  try {
    const sixth = await enter(email, PASSWORD);
    assert.match(sixth.state?.error ?? "", LIMIT);
    assert.match(sixth.state?.error ?? "", /Esqueci minha senha/);
    assert.equal(sixth.redirect, null, "a senha certa não pode entrar depois do limite");
    assert.equal(spy.mock.callCount(), 0, "depois do limite a senha não é nem consultada");
  } finally {
    spy.mock.restore();
  }
  // passada a janela, a conta volta a entrar e o contador some
  await expire("senha", email);
  assert.equal((await enter(email, PASSWORD)).redirect, "/");
  assert.equal(await counter("senha", email), null);
});

test("a senha certa zera o contador: erros antigos não se somam aos novos", async () => {
  const email = A.seller.email;
  for (let i = 0; i < 4; i++) assert.equal((await enter(email, WRONG)).state?.error, INVALID);
  assert.equal((await enter(email, PASSWORD)).redirect, "/");
  for (let i = 0; i < 5; i++) assert.equal((await enter(email, WRONG)).state?.error, INVALID, "os 5 erros seguintes ainda cabem no limite");
  assert.match((await enter(email, WRONG)).state?.error ?? "", LIMIT);
});

test("e-mail sem conta recebe o mesmo limite (a resposta não revela quem tem cadastro)", async () => {
  const email = unknown("sem-conta");
  for (let i = 0; i < 5; i++) assert.equal((await enter(email, WRONG)).state?.error, INVALID);
  assert.match((await enter(email, WRONG)).state?.error ?? "", LIMIT);
});

test("o e-mail é contado sem diferenciar maiúsculas", async () => {
  const email = unknown("caixa");
  for (let i = 0; i < 5; i++) await enter(i % 2 ? email.toUpperCase() : email, WRONG);
  assert.match((await enter(email, WRONG)).state?.error ?? "", LIMIT);
});

test("por endereço: 20 senhas erradas em contas diferentes bloqueiam o endereço, e só ele", async () => {
  const ip = freshIp();
  for (let i = 1; i <= 20; i++) assert.equal((await enter(unknown(`ip${i}`), WRONG)).state?.error, INVALID, `erro ${i} ainda cabe`);
  const blocked = await enter(B.owner.email, PASSWORD);
  assert.match(blocked.state?.error ?? "", LIMIT, "a 21ª tentativa do endereço é recusada, em qualquer conta");
  assert.equal(blocked.redirect, null);
  assert.equal(await counter("senha", B.owner.email), null, "endereço barrado não cria contador de e-mail");
  freshIp(); // a mesma conta, de outro endereço, não foi afetada pelos erros alheios
  assert.equal((await enter(B.owner.email, PASSWORD)).redirect, "/");
  assert.ok(((await counter("senha-ip", ip))?.count ?? 0) > 20);
});

test("entradas certas não gastam o limite do endereço", async () => {
  const ip = freshIp();
  for (let i = 0; i < 24; i++) assert.equal((await enter(B.seller.email, PASSWORD)).redirect, "/", `entrada ${i + 1}`);
  assert.equal((await counter("senha-ip", ip))?.count, 0);
});

test("endereço IPv6: o contador vale para o bloco /64", async () => {
  assert.equal(limits.ipBucket("203.0.113.9"), "203.0.113.9");
  assert.equal(limits.ipBucket("::ffff:203.0.113.9"), "203.0.113.9");
  assert.equal(limits.ipBucket("2001:db8:abcd:12:1:2:3:4"), "2001:db8:abcd:12::/64");
  assert.equal(limits.ipBucket("2001:DB8:ABCD:0012:ffff:ffff:ffff:ffff"), "2001:db8:abcd:12::/64");
  assert.equal(limits.ipBucket("2001:db8::1"), "2001:db8:0:0::/64");
  assert.equal(limits.ipBucket("2001:0db8:00ab::5"), "2001:db8:ab:0::/64");
  assert.equal(limits.ipBucket("::1"), "0:0:0:0::/64");
});

test("cadastro com e-mail existente usa a mesma contagem da entrada (não serve para testar senhas sem limite)", async () => {
  freshIp();
  const email = C.owner.email;
  const signup = (password: string) => run(() => auth.register(undefined, form({ name: "Alguém", company: `Empresa nova ${Date.now()}`, email, password })));
  for (let i = 0; i < 5; i++) assert.match((await signup(WRONG)).state?.error ?? "", /já está cadastrado/);
  assert.match((await signup(PASSWORD)).state?.error ?? "", LIMIT, "a 6ª tentativa pelo cadastro é recusada");
  setHeader("x-forwarded-for", null);
  assert.match((await enter(email, PASSWORD)).state?.error ?? "", LIMIT, "e a entrada da mesma conta também");
});

test("cadastro: 30 envios por hora pelo mesmo endereço", async () => {
  const ip = freshIp();
  // o limite conta o envio antes de criar qualquer coisa: adianta o contador até a borda em vez de criar 30 empresas
  await db.rateLimit.create({ data: { key: limits.limitKey("cadastro", ip), count: 30, resetAt: new Date(Date.now() + 3_600_000) } });
  const before = await db.organization.count();
  const res = await run(() => auth.register(undefined, form({ name: "Alguém", company: `Empresa barrada ${Date.now()}`, email: unknown("cadastro"), password: PASSWORD })));
  assert.match(res.state?.error ?? "", LIMIT);
  assert.equal(await db.organization.count(), before, "nenhuma empresa é criada depois do limite");
});

test("troca de senha no perfil: a senha atual errada entra na mesma contagem", async () => {
  await actAs(C.seller.id, C.org.id);
  const change = (currentPassword: string) => settings.updateProfile(form({ name: C.seller.name, currentPassword, newPassword: "nova-senha-789" }));
  for (let i = 0; i < 5; i++) assert.deepEqual(await change(WRONG), { ok: false, error: "Senha atual incorreta" });
  const sixth = await change(PASSWORD);
  assert.match(sixth.ok ? "" : sixth.error, LIMIT, "a 6ª tentativa é recusada mesmo com a senha atual certa");
  const user = await db.user.findUniqueOrThrow({ where: { id: C.seller.id } });
  assert.equal(await bcrypt.compare(PASSWORD, user.passwordHash), true, "a senha não mudou");
});

test("recuperação de senha: 10 pedidos a cada 15 minutos pelo mesmo endereço", async () => {
  freshIp();
  const ask = () => auth.requestPasswordReset(undefined, form({ email: unknown("recuperacao") }));
  for (let i = 1; i <= 10; i++) assert.equal((await ask())?.error, undefined, `pedido ${i} é aceito`);
  assert.match((await ask())?.error ?? "", LIMIT);
  freshIp();
  assert.equal((await ask())?.error, undefined, "outro endereço não é afetado");
});

test("redefinir a senha pelo link libera a conta na hora", async () => {
  const email = B.owner.email;
  await limits.clearPasswordAttempts(email);
  for (let i = 0; i < 6; i++) await enter(email, WRONG);
  assert.match((await enter(email, PASSWORD)).state?.error ?? "", LIMIT);
  const token = await reset.createResetToken(B.owner.id);
  const nova = "senha-redefinida-321";
  assert.equal((await run(() => auth.resetPassword(undefined, form({ token, password: nova, confirm: nova })))).redirect, "/login?reset=1");
  assert.equal((await enter(email, nova)).redirect, "/");
});

test("contador atômico: de 20 tentativas simultâneas, exatamente 5 passam", async () => {
  const id = `atomico-${Date.now()}-${Math.random()}`;
  used.push(["teste", id]);
  const verdicts = await Promise.all(Array.from({ length: 20 }, () => limits.attempt("teste", id, { max: 5, minutes: 10 })));
  assert.equal(verdicts.filter((v) => v.allowed).length, 5);
  assert.equal((await counter("teste", id))?.count, 20);
  assert.ok(verdicts.every((v) => v.minutes >= 1 && v.minutes <= 10), "os minutos que faltam ficam dentro da janela");
  // janela vencida: a contagem recomeça do 1
  await expire("teste", id);
  assert.equal((await limits.attempt("teste", id, { max: 5, minutes: 10 })).allowed, true);
  assert.equal((await counter("teste", id))?.count, 1);
});

test("formulário público: envios simultâneos do mesmo endereço não passam juntos pelo limite", async () => {
  const ip = freshIp();
  const token = `form-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  // a empresa de teste nasce com o registro nº 1 criado direto no banco: a numeração do formulário segue depois dele
  await db.customModule.update({ where: { id: A.mod.id }, data: { formToken: token, sequence: 10 } });
  used.push(["formulario", `${A.mod.id}:${ip}`]);
  const send = (i: number) => pub.submitModuleForm(token, form({ __name: `Visitante ${i}`, __email: `visitante${i}.${Date.now()}@teste.local` }));
  const results = await Promise.all(Array.from({ length: 9 }, (_, i) => send(i)));
  assert.equal(results.filter((r) => r.ok).length, 5, JSON.stringify(results.filter((r) => !r.ok)));
  assert.ok(results.filter((r) => !r.ok).every((r) => r.error === "Muitos envios em pouco tempo. Tente novamente em alguns minutos."));
  assert.equal(await db.moduleRecord.count({ where: { moduleId: A.mod.id, title: { contains: "Visitante" } } }), 5, "só 5 registros foram criados");
});

test("se o contador falhar (tabela ainda não criada), a entrada continua funcionando, sem limite", async () => {
  const email = C.seller.email;
  await limits.clearPasswordAttempts(email);
  const hit = mock.method(limits.store, "hit", async () => {
    throw new Error('relation "RateLimit" does not exist');
  });
  const log = mock.method(console, "error", () => {});
  try {
    for (let i = 0; i < 7; i++) assert.equal((await enter(email, WRONG)).state?.error, INVALID, "sem contador, a resposta comum continua");
    assert.equal((await enter(email, PASSWORD)).redirect, "/");
    assert.ok(log.mock.callCount() >= 8, "a falha fica registrada para quem opera o sistema");
  } finally {
    hit.mock.restore();
    log.mock.restore();
  }
});
