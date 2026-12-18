# Publicação, banco e isolamento

Regras para publicar sem que o build mexa em dados e sem que um ambiente de teste alcance clientes reais.

## 1. O build não toca no banco

`npm run build` = `prisma generate` + verificação (`npm run check`) + `next build`. Não sincroniza estrutura, não roda ajuste de dados e não concede privilégio. Antes (até a revisão `9aa7ab1`), o build rodava `scripts/db-push.mjs`, que fazia as quatro coisas abaixo a cada publicação, inclusive em prévias:

| O que o build fazia | Para onde foi | Quando roda |
|---|---|---|
| Colunas `formToken`/`feedToken` e índices únicos de `CustomModule` criados à mão antes do `db push` | `prisma/transicoes/001-indices-unicos-de-modulos.sql` | Sempre, como preparo, em `db:aplicar` |
| `prisma db push` (estrutura) | `scripts/db-migrate.mjs` | `db:aplicar`, com confirmação |
| Produtos com unidade "mês" marcados como recorrentes | `prisma/transicoes/101-produtos-por-mes-viram-recorrentes.sql` | Só a pedido (`--dados=101`) |
| Promoção de um usuário a superadmin quando não havia nenhum | `prisma/transicoes/102-primeiro-superadmin.sql` | Só a pedido (`--dados=102`) |

As transições 101 e 102 são idempotentes e já rodaram em todo build de produção até `9aa7ab1`; em tese não há nada pendente nelas. Isso **não foi conferido no banco de produção** (sem acesso a ele nesta entrega). Conferir antes de dar como resolvido:

```sql
-- 101: empresas antigas ainda sem o ajuste de produtos por mês (esperado: 0)
select count(*) from "Organization" where not (settings ? 'billingBackfilled') and "createdAt" < '2026-11-14';
-- 102: existe pelo menos um superadmin (esperado: 1 ou mais)
select count(*) from "User" where superadmin;
```

## 2. Aplicar mudanças de estrutura

```bash
npm run db:plano                                         # mostra o banco de destino e o SQL; não altera nada
npm run db:aplicar -- --confirmar=<banco@servidor>       # aplica o preparo e a estrutura
node scripts/db-migrate.mjs --dados=101 --confirmar=<banco@servidor>   # uma transição de dados, quando necessária
```

- O comando recusa rodar dentro do build ou na Vercel, recusa quando a conexão com pool e a direta apontam para bancos diferentes e exige repetir o identificador do banco mostrado no plano.
- Nunca usa `--accept-data-loss`: se o plano mostrar remoção de coluna ou tabela, a aplicação para.
- Ordem de publicação: **banco primeiro, código depois**. As mudanças são aditivas, então o código antigo continua funcionando com a estrutura nova.

## 3. Isolamento de prévias e testes

Um ambiente é **isolado** quando `NUCLEO_ISOLADO=1` ou quando roda na Vercel fora de produção. Nele (`src/lib/isolation.ts`):

- o agendador não roda (nem pelo cron, nem pelo disparo que acontece ao abrir uma página autenticada);
- e-mail fica desligado; WhatsApp (Meta) e Asaas só aceitam endereço local (simulador). Qualquer outro destino é recusado antes da chamada;
- o banco só abre se for local ou se o endereço em uso contiver o identificador declarado em `NUCLEO_BANCO_ISOLADO`. Se contiver o de `NUCLEO_BANCO_PRODUCAO`, não abre.

Endereços diferentes não provam bancos diferentes (dois endereços podem levar ao mesmo banco). Antes de abrir uma prévia autenticada, compare no painel do provedor o identificador real (no Neon, projeto + branch + endpoint `ep-…`) dos bancos de build e de execução da prévia com os de produção, olhando `CRM_DATABASE_URL`, `CRM_DATABASE_URL_UNPOOLED`, `DATABASE_URL` e `DATABASE_URL_UNPOOLED` em cada ambiente.

**Situação em 18/12/2026:** na Vercel, `CRM_DATABASE_URL` e `CRM_DATABASE_URL_UNPOOLED` estão marcadas para produção **e** prévia, ou seja, a prévia usa o banco de produção. Com o código desta entrega a prévia se recusa a abrir esse banco. Prévia autenticada continua bloqueada até existir um banco próprio (branch do Neon) declarado em `NUCLEO_BANCO_ISOLADO`.

## 4. Asaas: estados de uma cobrança

| Situação | Como aparece | O que o sistema faz |
|---|---|---|
| Tentativa registrada, sem resposta | "em verificação" | Não emite de novo. Na próxima emissão consulta o Asaas pela referência; se achar uma única cobrança compatível, vincula; se não achar nada após 15 min, libera |
| Reconciliação sem conclusão (mais de uma cobrança, valor diferente, parcelas a mais ou a menos) | "revisar no Asaas" | Bloqueia a emissão automática até alguém vincular a cobrança certa (`pay_…`) ou liberar |
| Paga e confirmada (cartão) | "Pago · a liquidar" | Conta como pago, não como recebido |
| Paga e recebida | "Pago" | Entra no total recebido |
| Contestação, estorno parcial, apagada depois de paga | "revisar no Asaas" | Não muda a situação sozinho |

Cada aviso do Asaas é aplicado uma vez só (pelo `id` da entrega) e avisos mais antigos que a situação atual são ignorados.

## 5. Antes de publicar em produção

1. Backup verificável: no Neon, criar um branch a partir do estado atual de produção (ou anotar o instante para restauração pontual) e confirmar que ele abre e tem as contagens esperadas.
2. `npm run db:plano` contra produção: conferir que o plano só tem `ADD COLUMN` / `CREATE TABLE` / `CREATE INDEX`.
3. `npm run db:aplicar -- --confirmar=…`.
4. Publicar o código (push na `main`).
5. Conferir login, ficha de um cliente e `/settings/usage`.

**Reversão do código:** na Vercel, promover a publicação anterior (`9aa7ab1`), ou reverter os commits. Atenção: o código anterior volta a rodar `db push` no build; como a estrutura nova é só aditiva e ele não usa `--accept-data-loss`, o build antigo **falha** em vez de apagar as colunas novas se elas tiverem dados. Preferir "promover a publicação anterior" (sem build novo).
**Reversão do banco:** as colunas e a tabela novas são opcionais e ignoradas pelo código antigo; não é preciso removê-las. Se for necessário, restaurar a partir do branch de backup do passo 1.
