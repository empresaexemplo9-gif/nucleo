# 21 · Próximos passos

## Para a próxima sessão de trabalho

Ordem recomendada. As quatro primeiras não dependem de nenhuma decisão externa.

Entregues em 13/12: T-003, T-004, T-006, T-010, T-014, T-015, T-020 e T-021. **Todos os P0 que não dependem de decisão externa estão entregues.** Seguem, em P1:

Entregue depois: T-012 (duplicados e mesclagem).

Entregue em 17/12: T-040 (medição de uso). Reavaliar o "Meu dia" quando houver 4 semanas de dados.

1. **T-053** ampliar os testes de integração para WhatsApp, propostas e contratos.
2. **T-034** fuso da empresa sem variável global e **T-035** paginação do painel e dos relatórios.
3. **T-022** distribuição de leads e tempo de primeira resposta.

## Pendências da publicação de 19/12/2026

- Conferir em produção, logado: ficha de um cliente, Central do cliente e Ajustes → Uso das empresas.
- **Asaas:** não ativado. Com a chave de testes, exercitar o fluxo real (emissão, aviso, estorno) antes de usar a chave de produção.
- **Banco próprio para prévias:** criar um branch no Neon, apontar as variáveis de prévia para ele e declarar o identificador em `NUCLEO_BANCO_ISOLADO`. Até lá não há prévia autenticada.
- **Transições 101 e 102:** rodar as duas consultas de conferência de `23-publicacao-e-banco.md` no banco de produção.
- **Prisma 7:** os 4 avisos de `npm audit` que restam só saem com a troca de versão principal; planejar como tarefa própria.
- **Serviços e assistência técnica:** lacunas vistas no piloto (aceite sem assinatura nem data, conclusão sem exigir aceite, início e fim sem campo próprio) estão em `20-progresso.md`, rodada 12.

## Decisões que travam tarefas P0

| Decisão | Trava | Opções |
|---|---|---|
| Plano da Vercel ou serviço de fila | T-017 agendador | Vercel Pro (cron de 5 min) ou Upstash QStash |
| Armazenamento de arquivos | T-016 anexos | Vercel Blob ou S3 |
| ~~Onde contar tentativas~~ | T-001 limite | decidido em 25/12: tabela no Postgres. Falta só criar a tabela `RateLimit` em produção |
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
