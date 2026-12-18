-- PRIVILÉGIO (opcional, sob demanda: --dados=102). Concede acesso de superadmin: revise antes de rodar.
-- Só age se houver exatamente uma conta com esse nome criada antes de 12/12/2026 e enquanto NENHUMA conta
-- for superadmin. Depois da primeira concessão não faz mais nada; conceder ou retirar é pela tela de usuários.
UPDATE "User" SET superadmin = true
WHERE lower(btrim(name)) LIKE 'marcelo%furtado%' AND "createdAt" < '2026-12-12'
  AND NOT EXISTS (SELECT 1 FROM "User" WHERE superadmin)
  AND (SELECT count(*) FROM "User" WHERE lower(btrim(name)) LIKE 'marcelo%furtado%' AND "createdAt" < '2026-12-12') = 1;
