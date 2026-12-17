# 19 · Ferramentas de qualidade

## O que existe

| Ferramenta | Comando | O que verifica | Quando rodar |
|---|---|---|---|
| Verificação completa | `npm run check` | Tipos, lint e testes de unidade | Antes de todo envio |
| Build | `npm run build` | Compila e sincroniza a estrutura do banco configurado | Antes de todo envio |
| Testes de unidade | `npm test` | Lógica pura: fuso, repetição, parcelas, fórmulas, CSV (`tests/logic.test.ts`) | A cada mudança em `src/lib` |
| Testes de integração | `npm run test:integration` | Ações de servidor com sessão simulada contra um banco **local**: isolamento entre empresas, posse dos registros, lixeira e auditoria (`tests/integration/`) | A cada mudança em `src/actions` ou `src/lib/tenant.ts` |
| Teste de fumaça | `npm run test:smoke` | Entra no sistema e abre todas as telas, as três visões de cada módulo e as exportações; falha em erro de servidor ou de JavaScript | Antes de envios grandes |

### Teste de fumaça: como usar

```bash
BASE_URL=http://localhost:3000 SMOKE_EMAIL=demo@nucleo.app SMOKE_PASSWORD=demo1234 npm run test:smoke
```

- Precisa do sistema rodando e do Playwright instalado na máquina.
- Não altera dados, mas **rode só contra banco de demonstração**, nunca contra dados de clientes.
- Para cobrir os módulos, o usuário precisa ter módulos instalados (um superadmin instala em *Ajustes → Módulos*).
- Última execução: 223 telas e rotas, 0 problemas (13/12/2026, banco local com os 60 módulos).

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

- Os testes de integração cobrem negócios, contatos, empresas, atividades, notas, usuários, funis, registros de módulo e lixeira. WhatsApp, propostas, contratos, formulário público e arquivos ainda não têm teste (T-053).

### Testes de integração: como funcionam

- `tests/integration/harness.ts` substitui `next/headers`, `next/cache` e `next/navigation` por simulações e assina um cookie de sessão. Com isso as ações de servidor rodam no executor de testes do Node, sem subir o Next.
- **Só rodam se `DATABASE_URL` apontar para `localhost`.** Em qualquer outro banco, encerram sem executar nada. Não entram em `npm test` nem no build da Vercel.
- Cada execução cria duas empresas descartáveis e as apaga no fim.
- Usam um recurso experimental do Node (`--experimental-test-module-mocks`); se uma versão futura mudar a interface, o ponto de ajuste é o `harness.ts`.
- Para escrever um teste novo: `await load()`, `makeOrg("Nome")`, `actAs(usuario, empresa)` e chame a ação.
- O build (`npm run build`) roda `npm run check` antes de sincronizar o banco: se tipos, lint ou testes falharem, o deploy da Vercel falha e a versão anterior continua no ar. O fluxo `.github/workflows/verificacao.yml` repete a verificação no GitHub.
- `npm run db:seed` não lê o `.env` sozinho.
