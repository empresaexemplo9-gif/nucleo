import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { actAs, cleanup, db, load, makeOrg } from "./harness";

let modules: typeof import("../../src/actions/modules");

before(async () => {
  await load();
  modules = await import("../../src/actions/modules");
});
after(async () => { if (db) await cleanup(); });

test("instala dependências revisadas uma vez por empresa, inclusive com solicitações concorrentes", async () => {
  const a = await makeOrg("PackInstallation");
  const b = await makeOrg("PackIsolation");
  await db.user.update({ where: { id: a.owner.id }, data: { superadmin: true } });
  await actAs(a.owner.id, a.org.id);
  assert.equal((await modules.installModuleTemplates(["alugueis"], ["alugueis"])).ok, false);
  assert.equal(await db.customModule.count({ where: { orgId: a.org.id, templateKey: { not: null } } }), 0);
  const approved = ["imoveis", "locacoes", "alugueis"];
  const results = await Promise.all([
    modules.installModuleTemplates(["alugueis"], approved),
    modules.installModuleTemplates(["alugueis"], approved),
  ]);
  assert.ok(results.every((r) => r.ok), JSON.stringify(results));
  const installed = await db.customModule.findMany({ where: { orgId: a.org.id, templateKey: { not: null } }, include: { fields: true }, orderBy: { position: "asc" } });
  assert.deepEqual(installed.map((m) => m.templateKey), approved);
  assert.deepEqual(installed[2]?.fields.find((f) => f.key === "locacao")?.options, ["locacoes"]);
  assert.equal(await db.customModule.count({ where: { orgId: b.org.id, templateKey: { not: null } } }), 0);
});

test("atualizar não instala extras, preserva módulos personalizados e exige superadmin", async () => {
  const a = await makeOrg("PackUpdate");
  await actAs(a.seller.id, a.org.id);
  assert.equal((await modules.installModuleTemplates(["imoveis"], ["imoveis"])).ok, false);
  await db.user.update({ where: { id: a.owner.id }, data: { superadmin: true } });
  await actAs(a.owner.id, a.org.id);
  assert.equal((await modules.installModuleTemplates(["imoveis"], ["imoveis"])).ok, true);
  await db.customModule.update({ where: { orgId_key: { orgId: a.org.id, key: "imoveis" } }, data: { name: "Minha carteira" } });
  assert.equal((await modules.upgradePack("imobiliaria")).ok, true);
  const installed = await db.customModule.findMany({ where: { orgId: a.org.id, templateKey: { not: null } } });
  assert.deepEqual(installed.map((m) => [m.templateKey, m.name]), [["imoveis", "Minha carteira"]]);
  assert.equal((await modules.installModuleTemplates(["prontuarios"], ["prontuarios"])).ok, false);
  assert.equal(await db.customModule.count({ where: { orgId: a.org.id, templateKey: "prontuarios" } }), 0);
});
