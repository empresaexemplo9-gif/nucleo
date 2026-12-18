# ADR-002 · Migrações versionadas no lugar de `prisma db push`

- **Situação:** aceita, **não implementada** (13/12/2026)
- **Contexto:** o build executa `prisma db push`, que altera a estrutura do banco para igualar o schema do branch que está sendo publicado. Em 12/12/2026 isso bloqueou deploys: o preview de um branch criou uma coluna, e todos os outros branches passaram a falhar porque o `db push` deles tentaria apagá-la. Tudo indica que preview e produção usam o mesmo banco.
- **Decisão:** adotar Prisma Migrate. Cada mudança de estrutura vira um arquivo de migração revisado junto com o código. O build de produção aplica só migrações pendentes (`prisma migrate deploy`). Previews usam um banco separado.
- **Por quê:** histórico, revisão e reversão das mudanças; fim da alteração do banco de produção por branches de teste.
- **Como migrar sem perda:** (1) gerar a migração inicial a partir do schema atual; (2) marcá-la como já aplicada em produção (`migrate resolve --applied`); (3) trocar o script de build; (4) apontar previews para outro banco.
- **Risco:** o passo 2 precisa ser executado uma vez contra o banco de produção, por alguém com acesso. Exige autorização.
- **Até lá:** só mudanças aditivas (colunas opcionais e tabelas novas) e nunca `--accept-data-loss`.


## Situação em 18/12/2026

Primeiro passo implementado: o build deixou de alterar o banco. A estrutura passou a ser aplicada por um comando separado, com plano e confirmação (`scripts/db-migrate.mjs`), e as transições de dados que viviam no build ficaram em `prisma/transicoes/`. Ainda **não** há histórico versionado de migrações (`prisma migrate`): adotar exige uma linha de base tirada do banco de produção, o que depende de acesso a ele. Detalhes em `../23-publicacao-e-banco.md`.
