import assert from "node:assert/strict";
import { test } from "node:test";
import { assertOutbound, databaseGuard, isolated } from "../src/lib/isolation";

test("isolamento: prévia da Vercel é isolada por padrão; produção e desenvolvimento local, não", () => {
  assert.equal(isolated({ VERCEL_ENV: "preview" }), true);
  assert.equal(isolated({ VERCEL_ENV: "development" }), true);
  assert.equal(isolated({ VERCEL_ENV: "production" }), false);
  assert.equal(isolated({}), false);
  assert.equal(isolated({ NUCLEO_ISOLADO: "1", VERCEL_ENV: "production" }), true);
});

test("isolamento: nada sai para serviços reais; só simuladores locais", () => {
  const env = { VERCEL_ENV: "preview" };
  for (const url of ["https://api.asaas.com/v3", "https://api-sandbox.asaas.com/v3", "https://graph.facebook.com/v23.0", "https://localhost.evil.test/", "não é endereço"]) assert.throws(() => assertOutbound("teste", url, env), /bloqueado/, url);
  assert.doesNotThrow(() => assertOutbound("teste", "http://127.0.0.1:3999", env));
  assert.doesNotThrow(() => assertOutbound("teste", "http://localhost:3999/v3", env));
  assert.doesNotThrow(() => assertOutbound("teste", "https://api.asaas.com/v3", { VERCEL_ENV: "production" }));
});

test("isolamento: fora de produção o banco só abre se foi declarado como próprio do ambiente", () => {
  const prod = "postgresql://u:s@ep-producao-123456.sa-east-1.aws.neon.tech/neondb";
  const test_ = "postgresql://u:s@ep-teste-abcdef-pooler.sa-east-1.aws.neon.tech/neondb";
  assert.equal(databaseGuard({ VERCEL_ENV: "production", CRM_DATABASE_URL: prod }), null);
  // prévia que herdou a variável de produção: bloqueada
  assert.match(databaseGuard({ VERCEL_ENV: "preview", CRM_DATABASE_URL: prod })!, /sem banco próprio/);
  assert.match(databaseGuard({ VERCEL_ENV: "preview", DATABASE_URL: prod })!, /sem banco próprio/);
  // declarou um banco, mas o endereço em uso é outro (CRM_DATABASE_URL tem prioridade, como na aplicação)
  assert.match(databaseGuard({ VERCEL_ENV: "preview", CRM_DATABASE_URL: prod, DATABASE_URL: test_, NUCLEO_BANCO_ISOLADO: "ep-teste-abcdef" })!, /não é o declarado/);
  assert.match(databaseGuard({ VERCEL_ENV: "preview", CRM_DATABASE_URL: prod, NUCLEO_BANCO_ISOLADO: "ep-producao-123456", NUCLEO_BANCO_PRODUCAO: "ep-producao-123456" })!, /produção/);
  assert.equal(databaseGuard({ VERCEL_ENV: "preview", CRM_DATABASE_URL: test_, NUCLEO_BANCO_ISOLADO: "ep-teste-abcdef", NUCLEO_BANCO_PRODUCAO: "ep-producao-123456" }), null);
  assert.equal(databaseGuard({ NUCLEO_ISOLADO: "1", DATABASE_URL: "postgresql://postgres:x@localhost:5432/teste" }), null);
  assert.match(databaseGuard({ VERCEL_ENV: "preview" })!, /ausente ou inválido/);
});
