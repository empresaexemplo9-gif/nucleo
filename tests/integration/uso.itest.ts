/**
 * Medição de uso: um registro por usuário por dia, e a adoção por empresa.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { cleanup, db, load, makeOrg, type TestOrg } from "./harness";

let usage: typeof import("../../src/lib/usage");
let A: TestOrg;
let B: TestOrg;
const ctx = (o: TestOrg, userId: string, visiting = false) => ({ org: { id: o.org.id, timezone: "America/Sao_Paulo" }, user: { id: userId }, visiting });
const dayAgo = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() - n * 86_400_000));

before(async () => {
  await load();
  usage = await import("../../src/lib/usage");
  A = await makeOrg("Usoa");
  B = await makeOrg("Usob");
});
after(cleanup);

test("várias páginas no mesmo dia viram um registro só; a visita do superadmin não conta", async () => {
  await usage.trackUsage(ctx(A, A.owner.id));
  await usage.trackUsage(ctx(A, A.owner.id));
  await usage.trackUsage(ctx(A, A.owner.id));
  await usage.trackUsage(ctx(A, "superadmin-de-fora", true));
  const rows = await db.usageDay.findMany({ where: { orgId: A.org.id } });
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0]!.userId, rows[0]!.views, rows[0]!.day], [A.owner.id, 3, dayAgo(0)]);
});

test("adoção: ativos nos últimos 7 dias sobre usuários com acesso, por empresa", async () => {
  // empresa A: 2 usuários com acesso; o dono usou hoje, o vendedor só há 10 dias
  await db.usageDay.create({ data: { orgId: A.org.id, userId: A.seller.id, day: dayAgo(10), lastAt: new Date(Date.now() - 10 * 86_400_000) } });
  // empresa B: ninguém usou
  const all = await usage.platformUsage();
  const a = all.find((o) => o.id === A.org.id)!;
  const b = all.find((o) => o.id === B.org.id)!;
  assert.deepEqual([a.seats, a.active7, a.active30, a.adoption], [2, 1, 2, 50]);
  assert.deepEqual(a.weeks, [0, 0, 1, 1], "o vendedor aparece na semana retrasada, o dono na atual");
  assert.ok(a.lastAt && Date.now() - a.lastAt.getTime() < 60_000);
  assert.deepEqual([b.seats, b.active7, b.adoption, b.lastAt], [2, 0, 0, null]);
  assert.equal(a.deals7, 1, "o negócio criado para o teste entra na contagem da semana");
});

test("usuário desativado sai da base da adoção", async () => {
  await db.membership.update({ where: { id: A.sellerMembership.id }, data: { active: false } });
  const a = (await usage.platformUsage()).find((o) => o.id === A.org.id)!;
  assert.deepEqual([a.seats, a.active7, a.adoption], [1, 1, 100]);
});
