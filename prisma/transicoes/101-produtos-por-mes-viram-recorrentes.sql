-- DADOS (opcional, sob demanda: --dados=101). Idempotente: cada empresa é marcada e nunca é ajustada de novo.
-- Produtos antigos cobrados "por mês" passam a ser recorrentes (mensal), só em empresas criadas antes de 14/11/2026.
UPDATE "Product" p SET billing = 'RECURRING', "interval" = 'MONTHLY'
FROM "Organization" o
WHERE o.id = p."orgId" AND NOT (o.settings ? 'billingBackfilled') AND o."createdAt" < '2026-11-14'
  AND p.billing = 'ONE_TIME' AND p."interval" IS NULL AND p.unit ~* 'm[eê]s$';
UPDATE "Organization" SET settings = settings || '{"billingBackfilled": true}'::jsonb
WHERE NOT (settings ? 'billingBackfilled') AND "createdAt" < '2026-11-14';
