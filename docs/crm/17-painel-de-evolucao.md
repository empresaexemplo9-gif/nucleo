# 17 · Painel de evolução

Estado em 13/12/2026. Escala de 0 a 10, com os mesmos critérios de `01-diagnostico-atual.md`: 0 ausente · 2 falhas graves · 4 caminho principal funciona · 6 sólido para pequenas empresas · 8 comparável aos líderes · 10 referência.

A meta é para o fim da Fase 4 do roadmap. Não há percentuais de conclusão: cada nota tem uma evidência e uma próxima melhoria.

| Dimensão | Atual | Meta | Evidência da nota atual | Referência | Lacuna principal | Próxima melhoria | Prior. |
|---|---|---|---|---|---|---|---|
| Gestão de clientes | 5 | 6 | Cadastro, linha do tempo, duplicados com mesclagem, lixeira e exportação por titular testados | Attio | Consentimento, vários telefones por contato | T-013 | P2 |
| Gestão de leads | 3 | 6 | Lead automático pelo WhatsApp; sem distribuição nem pontuação | HubSpot | Distribuição e tempo de resposta | T-022 | P1 |
| Gestão comercial | 6 | 7 | Funil, propostas, contratos, metas e "Meu dia" testados | Pipedrive | Previsão, comissões | T-022 | P1 |
| Atendimento | 3 | 5 | Módulo de chamados; sem SLA nem base de conhecimento | Zendesk | SLA e satisfação | fase 4 | P2 |
| Omnichannel | 3 | 5 | Só WhatsApp, sem mídia | Kommo | Mídia | T-024 | P1 |
| Marketing | 1 | 2 | Só campanhas no pacote de moda | RD Station Marketing | Fora do foco atual | — | P4 |
| Automações | 4 | 6 | Regras lineares e agendador diário | Zapier, Make | Histórico e frequência | T-017, T-033 | P0 |
| Inteligência artificial | 2 | 5 | Só o robô do WhatsApp | Fin, HubSpot | IA assistiva na ficha | T-031 | P2 |
| Business Intelligence | 4 | 5 | Painel e relatórios fixos | Salesforce | Consultas sem limite | T-035 | P1 |
| Financeiro | 3 | 6 | Módulos de lançamentos e mensalidades; sem cobrança real | Asaas (não pesquisado) | Pix e boleto | T-026 | P2 |
| Integrações | 1 | 5 | WhatsApp, IA e e-mail; sem API | HubSpot | API e webhooks | T-030 | P1 |
| Experiência do usuário | ND | 7 | Não medida com usuários | Pipedrive, Linear | Medição de tarefas | T-041 | P2 |
| Experiência mobile | 4 | 6 | Layout responsivo, não testado em aparelho | não determinado | App instalável | T-028 | P2 |
| Personalização | 7 | 8 | 60 modelos, campos, fórmulas e marca testados | Attio, Creatio | Objetos e funil no mesmo motor | fase 6 | P3 |
| Segurança | 6 | 8 | 15 controles implementados, 10 pendentes (`12-seguranca.md`); isolamento coberto por teste | — | Limite de tentativas, verificação de e-mail | T-001, T-002 | P0 |
| Escalabilidade | 3 | 5 | Sem fila; consultas sem limite; nenhum teste de carga | — | Fila e paginação | T-017, T-035 | P0 |
| Desempenho | ND | 6 | Não medido | — | Medição | T-052 | P3 |
| Confiabilidade | 4 | 6 | Lixeira de 30 dias e auditoria; sem monitoramento; backup não verificado | — | Monitoramento e restauração | T-050, T-009 | P1 |
| Qualidade de código | 6 | 7 | Tipos e lint limpos | — | Arquivos muito grandes | contínuo | P2 |
| Cobertura de testes | 3 | 5 | 14 de unidade, 27 de integração (isolamento, lixeira, auditoria, LGPD, duplicados, cadastro do WhatsApp), fumaça com 226 rotas | — | WhatsApp, propostas e contratos sem teste | T-053 | P1 |
| Documentação | 5 | 7 | README e `docs/crm` | — | Documentos 07 a 11 | `21-proximos-passos.md` | P2 |
| Competitividade | 4 | 6 | À frente em vertical e personalização; atrás em automação, IA e relatórios | RD Station CRM, Kommo | As três áreas atrás | fases 2 a 6 | P1 |
| Inovação | 3 | 6 | Combinação vertical + WhatsApp + funil é rara; nada exclusivo ainda | — | "Meu dia", custo do WhatsApp | T-020, T-023 | P1 |

## Indicadores mensuráveis a acompanhar

| Indicador | Valor em 13/12/2026 | Como medir |
|---|---|---|
| Testes automatizados | 21 de unidade, 30 de integração, 1 de fumaça | `npm test`, `npm run test:integration`, `npm run test:smoke` |
| Rotas sem erro no teste de fumaça | 227 de 227 | `npm run test:smoke` |
| Defeitos P0 abertos | 4 (T-001, 005, 016, 017), todos dependentes de decisão externa | `15-backlog.md` |
| Controles de segurança pendentes | 10 | `12-seguranca.md` |
| Erros de tipo e de lint | 0 | `npm run check` |
| Usuários ativos por semana | medido desde 17/12/2026 em *Ajustes → Uso das empresas*; ainda sem histórico | tabela `UsageDay` |
| Tempo das tarefas reais (cadastrar cliente, criar negócio…) | não medido | depende de T-041 |
