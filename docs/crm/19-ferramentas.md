# 19 · Ferramentas de qualidade

## O que existe

| Ferramenta | Comando | O que verifica | Quando rodar |
|---|---|---|---|
| Verificação completa | `npm run check` | Tipos, lint e testes de unidade | Antes de todo envio |
| Build | `npm run build` | Compila e sincroniza a estrutura do banco configurado | Antes de todo envio |
| Testes de unidade | `npm test` | Lógica pura: fuso, repetição, parcelas, fórmulas, CSV (`tests/logic.test.ts`) | A cada mudança em `src/lib` |
| Testes de integração | `npm run test:integration` | Ações de servidor com sessão simulada contra um banco **local**: isolamento entre empresas, posse dos registros, lixeira e auditoria (`tests/integration/`) | A cada mudança em `src/actions` ou `src/lib/tenant.ts` |
| Teste de fumaça | `npm run test:smoke` | Entra no sistema e abre todas as telas, as três visões de cada módulo e as exportações. Em cada uma confere código HTTP, endereço final, título, um elemento da tela, avisos de erro do sistema, erros de JavaScript, arquivos que não carregaram e respostas 5xx (`scripts/smoke-checks.mjs`) | Antes de envios grandes |
| Autoteste do teste de fumaça | `npm run test:smoke:autoteste` | Sobe um servidor local com páginas quebradas de propósito e prova que o teste de fumaça reprova cada uma (redirecionamento indevido, volta ao login, erro 500, erro de JavaScript, tela de erro com HTTP 200…) | Ao mexer em `scripts/smoke*.mjs` |
| Teste de ponta a ponta | `npm run test:e2e` | Usa o sistema pelo navegador como uma pessoa usaria: cria, edita, exclui e restaura registros, confere permissões, isolamento entre empresas, integrações com simuladores locais e as telas em celular (`scripts/e2e.mjs`) | Antes de envios grandes e ao mexer em fluxos |

### Teste de fumaça: como usar

```bash
BASE_URL=http://localhost:3000 SMOKE_EMAIL=demo@nucleo.app SMOKE_PASSWORD=demo1234 npm run test:smoke
```

- Precisa do sistema rodando e do Playwright instalado na máquina.
- Não altera dados, mas **rode só contra banco de demonstração**, nunca contra dados de clientes.
- Uma tela só é aprovada se responder 200 **no endereço pedido**, com o título esperado e sem aviso de erro. Antes de 25/12/2026, uma tela que redirecionasse para outra (inclusive de volta ao login) era contada como aprovada, desde que a página final respondesse 200.
- As telas restritas ao superadmin (`/settings/modules`, `/settings/usage`, `/clients`) são conferidas nos dois sentidos: com `SMOKE_SUPERADMIN=1` precisam abrir; sem a variável, precisam recusar o acesso levando a Ajustes.
- Sem módulos instalados, as telas de módulo não são visitadas e o teste **avisa** isso no resultado. Com `SMOKE_EXIGE_MODULOS=1`, a falta de módulos reprova a execução (um superadmin instala em *Ajustes → Módulos*).
- Termina com erro se houver qualquer problema **ou** se nenhuma conferência tiver sido feita.
- Última execução: ver `20-progresso.md` (25/12/2026).

### Teste de ponta a ponta: como usar

```bash
npm run test:e2e
```

```bash
npm run test:e2e -- auth crm vendas
```

- **Só roda contra `localhost`** (o script se recusa a rodar em outro endereço) e **grava dados**: use um banco local com os dados de demonstração (`npm run db:seed`), nunca um banco de clientes.
- Rode com `NUCLEO_ISOLADO=1` no `.env`: nenhum e-mail, mensagem ou cobrança sai da máquina.
- Partes: `auth`, `crm`, `vendas`, `operacao`, `config`, `superadmin`, `integracoes`, `seguranca`, `responsivo`. Sem argumento, roda todas.
- Cada execução se apresenta ao sistema com um endereço de origem sorteado (cabeçalho `x-forwarded-for`), para que execuções seguidas não somem no mesmo contador do limite de tentativas. O banco local precisa ter a tabela `RateLimit` (`npx prisma db push`); sem ela, a verificação do limite na parte `auth` reprova.
- A parte `superadmin` usa a conta `super@nucleo.test` (criada pelo próprio teste). Para ela funcionar, o `.env` local precisa de `SUPERADMIN_EMAILS="super@nucleo.test"`, `ALLOW_SUPERADMIN_SIGNUP=true` e `ALLOW_SIGNUP=true`. **Nunca** use esses valores em produção.
- A parte `integracoes` precisa, no `.env` local, de `LEADS_INTAKE_TOKEN`, `LEADS_INTAKE_ORG="acme"`, `CRON_SECRET`, `ASAAS_WEBHOOK_TOKEN` (valores quaisquer, só para o teste) e `WHATSAPP_GRAPH_URL="http://127.0.0.1:4011"`: o teste sobe nessa porta um simulador da API da Meta e confere a assinatura das mensagens recebidas e o envio da resposta.
- Termina com erro se alguma conferência reprovar ou se nenhuma for aprovada. Conferências que não puderam ser feitas aparecem como "ignoradas", com o motivo.
- Em desenvolvimento (`npm run dev`), a primeira subida do servidor depois de editar o `.env` às vezes fica recarregando a página sem parar; reiniciar o servidor resolve. Não acontece em `npm run start`.

## Critérios para considerar uma entrega concluída

Aplicar os que couberem e registrar em `20-progresso.md` os que não puderam ser executados:

- [ ] Fluxo principal testado no navegador, não só compilado
- [ ] Casos alternativos e erros tratados
- [ ] Permissões e isolamento entre empresas conferidos
- [ ] Dados conferidos no banco depois do teste
- [ ] `npm run check` e `npm run build` passam
- [ ] Teste de unidade para a lógica nova
- [ ] Documentação atualizada (`20-progresso.md` e o que mais mudar)

## Ferramentas avaliadas e não criadas

| Ferramenta | Decisão | Motivo |
|---|---|---|
| Gerador de módulos e de CRUD | não criar | O sistema de módulos configuráveis já cumpre esse papel em tempo de execução |
| Biblioteca própria de testes | não criar | O executor de testes do Node (`node:test`) basta e não acrescenta dependência |
| Teste de isolamento entre empresas | criado | `tests/integration/isolamento.itest.ts` |
| Regressão visual | adiar | Sem equipe de design definindo telas de referência |
| Teste de acessibilidade automatizado | criar depois de T-010 | axe-core via Playwright é a opção madura |
| Gerador de dados sintéticos | já existe | `npm run db:seed` (exige as variáveis do `.env` exportadas no terminal) |
| Avaliação das respostas da IA | criar junto com T-031 | Só faz sentido quando houver mais de um recurso de IA |

## Scripts de instalação aprovados (`allowScripts`)

O npm passou a exigir aprovação explícita dos pacotes que rodam scripts ao instalar; na versão 12, os não aprovados são bloqueados. O `package.json` aprova quatro, na versão exata em uso: `prisma`, `@prisma/client`, `@prisma/engines` e `esbuild`.

**Ao atualizar qualquer um deles,** a aprovação antiga deixa de valer e o aviso volta. Para reaprovar, com o npm atual:

```bash
npx npm@latest install-scripts ls
```

```bash
npx npm@latest install-scripts approve prisma @prisma/client @prisma/engines esbuild
```

Remova do `package.json` as linhas das versões antigas e envie a alteração. Aprove só pacotes que você reconhece: o script roda com acesso à máquina de build.

## Limitações conhecidas

- O teste de ponta a ponta não cobre: envio real de e-mail, WhatsApp e cobrança (só simuladores locais), a foto na assinatura de contratos (o navegador de teste não tem câmera), o assistente de IA do WhatsApp e o cadastro incorporado da Meta.
- Os testes de integração cobrem negócios, contatos, empresas, atividades, notas, usuários, funis, registros de módulo e lixeira. WhatsApp, propostas, contratos, formulário público e arquivos ainda não têm teste (T-053).

### Testes de integração: como funcionam

- `tests/integration/harness.ts` substitui `next/headers`, `next/cache` e `next/navigation` por simulações e assina um cookie de sessão. Com isso as ações de servidor rodam no executor de testes do Node, sem subir o Next.
- **Só rodam se `DATABASE_URL` apontar para `localhost`.** Em qualquer outro banco, encerram sem executar nada. Não entram em `npm test` nem no build da Vercel.
- Cada execução cria duas empresas descartáveis e as apaga no fim.
- Usam um recurso experimental do Node (`--experimental-test-module-mocks`); se uma versão futura mudar a interface, o ponto de ajuste é o `harness.ts`.
- Para escrever um teste novo: `await load()`, `makeOrg("Nome")`, `actAs(usuario, empresa)` e chame a ação.
- O build (`npm run build`) roda `npm run check` antes de sincronizar o banco: se tipos, lint ou testes falharem, o deploy da Vercel falha e a versão anterior continua no ar. O fluxo `.github/workflows/verificacao.yml` repete a verificação no GitHub.
- `npm run db:seed` não lê o `.env` sozinho.
