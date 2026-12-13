# 21 · Próximos passos

## Para a próxima sessão de trabalho

Ordem recomendada. As quatro primeiras não dependem de nenhuma decisão externa.

1. **T-014** aceite de proposta atômico e **T-015** estoque consistente (P0, pequenas).
2. **T-010** esteira de integração contínua: é a única barreira antes da produção com o trabalho direto em `main`.
3. **T-006** teste de isolamento entre empresas.
4. **T-004** registro de auditoria e lixeira.
5. **T-020** "Meu dia" e **T-021** esquecidos: primeira entrega de produto com valor visível.

## Decisões que travam tarefas P0

| Decisão | Trava | Opções |
|---|---|---|
| Plano da Vercel ou serviço de fila | T-017 agendador | Vercel Pro (cron de 5 min) ou Upstash QStash |
| Armazenamento de arquivos | T-016 anexos | Vercel Blob ou S3 |
| Onde contar tentativas | T-001 limite | Upstash ou tabela no Postgres |
| Acesso ao banco de produção | T-005 migrações, T-009 backup | uma execução assistida |
| Branch padrão e branches antigos | organização do repositório | ajuste manual no GitHub |

## Partes da missão ainda não produzidas

A missão original pede mais do que cabe em uma sessão. O que ficou de fora, para não parecer que foi feito:

| Item | Situação |
|---|---|
| `07-banco-de-dados.md`: modelo por entidade e diagramas | não escrito; o schema atual está em `prisma/schema.prisma` |
| `08-design-system.md` e medição de tarefas de uso | não escrito; nenhuma tarefa foi cronometrada com usuários |
| `09-inteligencia-artificial.md`: arquitetura dos agentes | só os princípios, em `adr/003` |
| `10-automacoes.md`: projeto do editor visual | só os padrões a adotar, em `pesquisas/ia-automacao-e-open-source.md` |
| `11-integracoes.md` | não escrito |
| `16-testes.md`, `18-riscos.md` | cobertos em parte por `19-ferramentas.md` e `01-diagnostico-atual.md` |
| Testes de carga e custos por cenário de capacidade | não executados; exigem ambiente separado |
| Auditoria de acessibilidade WCAG 2.2 | não executada |
| Avaliação item a item de LGPD, ASVS, ISO 27001 e SOC 2 | não feita |
| Validação das dores e das apostas com clientes | não feita |
| Conferência de preços dos concorrentes nas páginas oficiais | impossível neste ambiente (rede bloqueada) |
| Testes práticos dos produtos concorrentes | não feitos |

## Para melhorar a pesquisa

Liberar na rede do ambiente os domínios dos fornecedores (lista em cada arquivo de `pesquisas/`, seção "Limitações") e reconferir os preços antes de qualquer uso comercial.
