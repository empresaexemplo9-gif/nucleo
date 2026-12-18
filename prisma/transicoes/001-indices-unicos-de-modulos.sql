-- ESTRUTURA (roda ANTES da sincronização do schema). Idempotente; em banco novo não faz nada.
-- O Prisma recusa, sem --accept-data-loss, criar restrição única em tabela existente, mesmo com a coluna vazia.
-- Criando as colunas e os índices antes, a sincronização não vê diferença e segue sem aquela opção.
DO $$ BEGIN
  IF to_regclass('public."CustomModule"') IS NOT NULL THEN
    ALTER TABLE "CustomModule" ADD COLUMN IF NOT EXISTS "formToken" TEXT;
    ALTER TABLE "CustomModule" ADD COLUMN IF NOT EXISTS "feedToken" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "CustomModule_formToken_key" ON "CustomModule"("formToken");
    CREATE UNIQUE INDEX IF NOT EXISTS "CustomModule_feedToken_key" ON "CustomModule"("feedToken");
  END IF;
END $$;
