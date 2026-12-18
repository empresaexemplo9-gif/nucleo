import assert from "node:assert/strict";
import { test } from "node:test";
import { MODULE_TEMPLATES, packForSegment, SEGMENT_PACKS } from "../src/lib/module-templates";
import { customerUpgradeOptions, curatedPack, PACK_POLICY, planModuleInstall, SENSITIVE_MODULES } from "../src/lib/module-catalog";

test("cada pacote tem uma curadoria sem perda de modelos e sem dependências de fora da base", () => {
  assert.deepEqual(Object.keys(PACK_POLICY).sort(), SEGMENT_PACKS.map((p) => p.key).sort());
  for (const p of SEGMENT_PACKS) {
    const pack = curatedPack(p.key)!;
    assert.deepEqual([...pack.base, ...pack.optional, ...pack.sensitive].sort(), [...p.modules].sort(), p.key);
    assert.deepEqual(planModuleInstall(pack.base, []).dependencies, [], p.key);
    assert.ok(pack.base.every((k) => !Object.hasOwn(SENSITIVE_MODULES, k)), p.key);
  }
});

test("todos os modelos e vínculos apontam para chaves válidas", () => {
  for (const m of MODULE_TEMPLATES) planModuleInstall([m.key], []);
  for (const p of SEGMENT_PACKS) planModuleInstall(p.modules, []);
  assert.throws(() => planModuleInstall(["invalido"], []), /desconhecido/);
});

test("resolve pré-requisitos indiretos e não repete os já instalados", () => {
  assert.deepEqual(planModuleInstall(["alugueis", "alugueis"], []), {
    missing: ["imoveis", "locacoes", "alugueis"], dependencies: ["imoveis", "locacoes"],
  });
  assert.deepEqual(planModuleInstall(["alugueis"], ["imoveis", "locacoes", "alugueis"]), { missing: [], dependencies: [] });
  assert.deepEqual(planModuleInstall(["alugueis"], ["alugueis"]), { missing: ["imoveis", "locacoes"], dependencies: ["imoveis", "locacoes"] });
});

test("não inclui vínculos opcionais e mantém módulos restritos fora da instalação de pacote", () => {
  assert.deepEqual(planModuleInstall(["ordens-servico"], []).missing, ["ordens-servico"]);
  assert.deepEqual(planModuleInstall(["atendimentos"], []).missing, ["atendimentos"]);
  assert.deepEqual(curatedPack("saude")?.sensitive, ["prontuarios"]);
  assert.deepEqual(curatedPack("cambio")?.sensitive, ["cambio-kyc", "cambio-pld"]);
  assert.deepEqual(curatedPack("geral")?.base, []);
});

test("não recomenda manejo agrícola para pecuária sem lavoura identificada", () => {
  assert.equal(packForSegment("Agropecuária bovina").key, "geral");
  assert.equal(packForSegment("Fazenda Princesa").key, "geral");
  assert.equal(packForSegment("Fazenda com lavoura e safra").key, "agro");
  assert.equal(packForSegment("Empresa financeira").key, "geral");
});

test("central: lista extras comuns, mas não modelos instalados ou sujeitos à revisão", () => {
  const keys = customerUpgradeOptions(["ordens-servico"]).map((model) => model.key);
  assert.ok(keys.includes("manutencoes"));
  assert.ok(!keys.includes("ordens-servico"));
  for (const key of Object.keys(SENSITIVE_MODULES)) assert.ok(!keys.includes(key), key);
});
