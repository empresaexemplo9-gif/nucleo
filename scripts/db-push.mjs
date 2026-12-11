// Sincroniza o schema do banco durante o build.
// CRM_DATABASE_URL (opcional) tem prioridade sobre DATABASE_URL — útil quando o projeto
// já tem outro banco conectado pela integração e você quer usar um banco dedicado ao CRM.
import { spawnSync } from "node:child_process";

const env = { ...process.env };
if (env.CRM_DATABASE_URL) {
  env.DATABASE_URL = env.CRM_DATABASE_URL;
  env.DATABASE_URL_UNPOOLED = env.CRM_DATABASE_URL_UNPOOLED || env.CRM_DATABASE_URL;
}
env.DATABASE_URL_UNPOOLED ||= env.DATABASE_URL;

// Preparo antes do db push: colunas novas com valor único são criadas aqui, já com o índice.
// O Prisma recusa (sem --accept-data-loss) criar restrição única em tabela existente, mesmo com a coluna vazia;
// criando antes, o db push não vê diferença e segue sem precisar daquela opção (que esconderia perdas reais).
// Idempotente e seguro em banco novo (só age se a tabela já existir).
const prepare = `
DO $$ BEGIN
  IF to_regclass('public."CustomModule"') IS NOT NULL THEN
    ALTER TABLE "CustomModule" ADD COLUMN IF NOT EXISTS "formToken" TEXT;
    ALTER TABLE "CustomModule" ADD COLUMN IF NOT EXISTS "feedToken" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "CustomModule_formToken_key" ON "CustomModule"("formToken");
    CREATE UNIQUE INDEX IF NOT EXISTS "CustomModule_feedToken_key" ON "CustomModule"("feedToken");
  END IF;
END $$;
`;
const pre = spawnSync("npx", ["prisma", "db", "execute", "--stdin", "--schema", "prisma/schema.prisma"], { input: prepare, stdio: ["pipe", "inherit", "inherit"], env });
if (pre.status !== 0) process.exit(pre.status ?? 1);

const r = spawnSync("npx", ["prisma", "db", "push", "--skip-generate"], { stdio: "inherit", env });
if (r.status !== 0) process.exit(r.status ?? 1);

// Ajuste único: produtos antigos cobrados "por mês" passam a ser recorrentes (mensal).
// Marca cada empresa ajustada para nunca repetir (e não afeta empresas criadas depois).
const backfill = `
UPDATE "Product" p SET billing = 'RECURRING', "interval" = 'MONTHLY'
FROM "Organization" o
WHERE o.id = p."orgId" AND NOT (o.settings ? 'billingBackfilled') AND o."createdAt" < '2026-11-14'
  AND p.billing = 'ONE_TIME' AND p."interval" IS NULL AND p.unit ~* 'm[eê]s$';
UPDATE "Organization" SET settings = settings || '{"billingBackfilled": true}'::jsonb
WHERE NOT (settings ? 'billingBackfilled') AND "createdAt" < '2026-11-14';

-- Concessão única: a conta de Marcelo Furtado passa a ser superadmin da plataforma.
-- Só age se houver exatamente uma conta com esse nome, criada antes desta mudança (um cadastro novo
-- com o mesmo nome não ganha o acesso), e só enquanto nenhuma conta foi marcada como superadmin.
-- Depois disso, conceder ou retirar é feito pela tela de usuários.
UPDATE "User" SET superadmin = true
WHERE lower(btrim(name)) LIKE 'marcelo%furtado%' AND "createdAt" < '2026-12-12'
  AND NOT EXISTS (SELECT 1 FROM "User" WHERE superadmin)
  AND (SELECT count(*) FROM "User" WHERE lower(btrim(name)) LIKE 'marcelo%furtado%' AND "createdAt" < '2026-12-12') = 1;
`;
const b = spawnSync("npx", ["prisma", "db", "execute", "--stdin", "--schema", "prisma/schema.prisma"], { input: backfill, stdio: ["pipe", "inherit", "inherit"], env });
process.exit(b.status ?? 1);
