# 06 · Arquitetura

## Arquitetura atual (verificada no código)

```
Navegador ──► Next.js 16 na Vercel (região gru1)
               ├─ Páginas de servidor (leitura direta do banco via Prisma)
               ├─ Server Actions (110 ações: toda a escrita)
               ├─ Rotas de API: exportação, arquivos, webhook do WhatsApp, agendador
               └─ proxy.ts (bloqueia rotas privadas sem sessão)
                        │
                        ▼
               PostgreSQL (Neon) ── 39 tabelas, todas com orgId
                        ▲
   Meta (WhatsApp) ─────┘ webhook        Anthropic (robô com IA)        Resend (e-mail, opcional)
```

- **Isolamento entre empresas:** coluna `orgId` em todas as tabelas, filtrada em cada consulta. Não há isolamento no banco (RLS). As validações de vínculo ficam em `src/lib/tenant.ts`.
- **Sessão:** JWT em cookie por 30 dias; cai quando a senha muda.
- **Processamento em segundo plano:** um agendador diário da Vercel e uma chamada oportunista enquanto alguém usa o sistema. Não há fila.
- **Arquivos:** gravados como bytes no Postgres.
- **Estrutura do banco:** aplicada fora do build, por `scripts/db-migrate.mjs` (plano + aplicação confirmada); transições de dados em `prisma/transicoes/`. Ver `23-publicacao-e-banco.md`.

## Problemas estruturais, por ordem de risco

1. **Sem histórico de migrações** (ADR-002). Mudança de estrutura não tem revisão nem reversão, e o banco é o mesmo para preview e produção.
2. **Sem fila.** Envio de WhatsApp, automações e webhooks dependem de requisições de usuário ou de um agendador diário.
3. **Arquivos no banco.** Limite de 4,5 MB por requisição e crescimento do Postgres.
4. **Fuso como variável global do processo** (`src/lib/format.ts`). Errado em servidor compartilhado entre empresas de fusos diferentes.
5. **Consultas sem limite** em painel e relatórios.
6. **Sem observabilidade.** Erros só aparecem em `console.error`.

## Arquitetura alvo

Mantém o monólito (ADR-001) e acrescenta, nesta ordem:

| Peça | Para quê | Opção recomendada | Alternativa |
|---|---|---|---|
| Migrações versionadas | Mudar o banco com revisão e reversão | Prisma Migrate | — |
| Banco separado para preview | Testes não tocam dados de clientes | Branch do Neon por preview | Banco fixo de homologação |
| Armazenamento de arquivos | Anexos grandes, fora do banco | Vercel Blob | S3 ou R2 |
| Fila e agendamento | Envios, automações, webhooks com retentativa | Upstash QStash (HTTP, sem servidor) | Vercel Cron a cada 5 min (exige plano Pro) |
| Registro de auditoria | Quem fez o quê; base da lixeira | Tabela `AuditLog` escrita nas ações | — |
| Monitoramento de erros | Saber das falhas antes do cliente | Sentry | Logs da Vercel com alertas |
| Limite de requisições | Login, formulário público, API | Upstash Ratelimit | Tabela no Postgres |
| API pública | Integrações | Rotas REST versionadas (`/api/v1`) com chave por empresa | — |
| Busca | Busca global rápida | Índices `pg_trgm` no Postgres | Serviço de busca dedicado, só se o Postgres não bastar |

Nenhuma dessas peças foi contratada. As que têm custo dependem de autorização (ver `00-visao-geral.md`, decisões pendentes).

**O que não recomendamos agora:** microsserviços, barramento de eventos, data warehouse e busca vetorial. Não há volume nem equipe que justifiquem, e cada um acrescenta custo de operação.

## Cenários de capacidade

**Estas são estimativas de engenharia, não medições.** Nenhum teste de carga foi executado. "Simultâneos" supõe 10% dos usuários ativos no horário de pico.

| Usuários cadastrados | Ativos/dia (premissa 40%) | Simultâneos | Primeiro gargalo esperado | O que precisa existir |
|---|---|---|---|---|
| 10 | 4 | 1 | nenhum | arquitetura atual |
| 100 | 40 | 4 | agendador diário | fila ou agendador de 5 min |
| 1.000 | 400 | 40 | consultas sem limite no painel; arquivos no banco | paginação, agregações no banco, armazenamento externo |
| 10.000 | 4.000 | 400 | conexões do Postgres; exportações síncronas | pool de conexões, exportação em segundo plano, índices revisados |
| 100.000 | 40.000 | 4.000 | um banco só; webhook do WhatsApp em pico | réplicas de leitura, fila dedicada de webhooks, cache |
| 1 milhão | 400.000 | 40.000 | arquitetura de banco único | particionamento por empresa, serviços separados para mensageria |

Custos por cenário não foram estimados: dependem de preços de fornecedores que não pudemos consultar nesta sessão. Ver `13-estrategia-comercial.md` para a estrutura do cálculo.

**Como validar:** teste de carga com dados sintéticos em ambiente separado (tarefa T-052), medindo tempo de resposta das 10 telas mais usadas e do webhook.
