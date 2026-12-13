# IA, automação e CRMs open source — inteligência competitiva

**Data da pesquisa:** 2026-12-13
**Escopo:** (A) IA em CRM e inteligência comercial, (B) automação e produtividade, (C) marketing automation, (D) CRMs open source.
**Natureza:** pesquisa documental. Nenhum código foi lido para cópia; de projetos open source extraímos apenas ideias de arquitetura.

## Como ler este documento

**Estado das ferramentas de pesquisa**

- `WebSearch` funcionou (46 buscas). Quase todo o conteúdo abaixo vem dos resumos e trechos retornados pela busca, não da leitura integral das páginas.
- `WebFetch` funcionou apenas para `github.com` (LICENSE do Twenty). Falhou por bloqueio de rede da sessão para `docs.n8n.io`, `attio.com` e `www.hubspot.com`. Por isso **não foi possível abrir as páginas oficiais de preço**; onde o número veio de terceiros, isso está marcado.
- Itens marcados com `*` na matriz e com `[não verificado, conhecimento do modelo até 2026]` no texto vêm de memória do modelo, não desta pesquisa.

**Etiquetas**

| Etiqueta | Significado |
|---|---|
| `[confirmado]` | Fonte primária oficial (documentação, página de preço, comunicado) ou várias fontes independentes concordando |
| `[fornecedor]` | Afirmação do próprio fornecedor, sem verificação independente (inclui números de earnings calls) |
| `[usuário]` | Relato de usuário, review (G2, Capterra, Trustpilot, fóruns) |
| `[inferência]` | Conclusão nossa a partir das evidências |
| `[terceiro]` | Qualificador adicional: número vindo de blog/agregador de terceiros (muitos são concorrentes); tratar como indicativo |

**Aviso sobre preços:** 2026 foi um ano de troca generalizada de modelo de cobrança de IA. Várias fontes se contradizem. Todo preço abaixo tem data de consulta 2026-12-13 e deve ser reconferido na página oficial antes de qualquer decisão.

---

## A. IA em CRM e inteligência comercial

### A1. Salesforce Agentforce

- **O que faz:** plataforma de agentes autônomos sobre o CRM (atendimento, vendas, funcionários). Introduziu "Agentforce Script" e "hybrid reasoning": instruções em linguagem natural como "sempre", "antes", "nunca" viram lógica determinística executável. `[fornecedor]` https://www.salesforce.com/agentforce/resources/reliable-ai-agents-guide/
- **Cobrança (2026-12-13):** três modelos coexistem. `[confirmado]` https://www.salesforce.com/agentforce/pricing/
  - Flex Credits (consumo por ação): US$ 500 por 100 mil créditos; exemplo oficial de 3 ações = 60 créditos = US$ 0,30. Créditos não usados não passam para o período seguinte.
  - Conversas (legado): US$ 2 por conversa. Não pode coexistir com Flex Credits na mesma org.
  - Por assento: add-on de US$ 150/usuário/mês com uso interno não medido; edição com add-on incluído a partir de US$ 550/usuário/mês. Preços variam por região.
- **Números:** mais de 29.000 negócios desde o lançamento e ARR de Agentforce de US$ 800 mi no Q4 FY26 `[fornecedor]` https://thenextweb.com/news/salesforce-is-selling-the-ai-future-harder-than-it-is-delivering-it ; mais de 60% dos bookings do trimestre vieram de expansão de clientes existentes `[fornecedor]` https://www.salesforceben.com/agentforce-customers-are-doubling-down-60-of-q4-bookings-came-from-expansions/
- **Pontos fortes:** dados e ações do CRM já no lugar; resposta explícita ao problema de confiabilidade com camada determinística.
- **Reclamações:** estimativa de que cerca de 12% dos clientes tinham algum negócio Agentforce e cerca de 6% pagavam (dado de período anterior) `[terceiro]` https://www.salesforceben.com/are-salesforce-customers-actually-adopting-agentforce/ ; comunidade cética quanto ao uso real `[usuário]` https://www.salesforceben.com/salesforce-says-agentforce-is-booming-the-community-isnt-so-sure/ ; o próprio diretor de produto reconhece que a falta de confiança e controle mantém os fluxos "na parte rasa da piscina", limitados a FAQ e trabalho de baixo risco `[fornecedor]` (guia acima).
- **Evento relevante:** Salesforce concluiu a compra da Fin (ex-Intercom) em 2026-09-10. `[confirmado]` https://investor.salesforce.com/news/news-details/2026/Salesforce-Completes-Acquisition-of-Fin/default.aspx
- **Lição:** o líder de mercado precisou acrescentar regras determinísticas ao agente. Devemos nascer com esse desenho: LLM decide dentro de trilhos, regras de negócio são código.

### A2. HubSpot Breeze

- **O que faz:** Customer Agent (atendimento), Prospecting Agent (pesquisa e recomendação de leads), Data Agent (pesquisa/enriquecimento), Breeze Assistant e Agent Builder. `[fornecedor]` https://www.hubspot.com/company-news/hubspot-data-ai-is-driving-real-outcomes-for-gtm-teams
- **Cobrança (2026-12-13):** desde 2026-04-14, por resultado. Customer Agent: US$ 0,50 por conversa **resolvida** (antes US$ 1,00 por conversa). Prospecting Agent: US$ 1 por lead recomendado para abordagem. Se houver handoff, pedido de transferência ou feedback negativo, não conta como resolvida e não cobra. `[confirmado]` https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete e https://martech.org/hubspot-moves-to-outcome-based-pricing-for-some-breeze-ai-agents/
  - Por baixo usa créditos: 50 créditos por conversa resolvida, crédito extra a US$ 0,010; 3.000 créditos/mês inclusos no Pro e 5.000 no Enterprise. `[terceiro]` https://myaskai.com/blog/hubspot-breeze-ai-pricing-explained
  - Lançou limites de gasto de IA. `[confirmado]` https://www.cmswire.com/digital-experience/hubspot-rolls-out-ai-spend-caps-flexible-billing/
- **Números:** cerca de 70% de resolução autônoma no Q1 2026 (era cerca de 20% um ano antes), 72% no Q2, alguns clientes acima de 90%; mais de 10.000 clientes no Customer Agent; Data Agent com mais de 16.000 ativações; mais de 2.700 clientes ativaram Agent Builder/Agent Hub. `[fornecedor]` https://www.cxtoday.com/contact-center/hubspot-customer-agent-resolution-rate/ e https://www.cxtoday.com/crm/hubspot-ai-agents-customer-agent-data-agent-cx-results/
- **Pontos fortes:** alinhamento preço-valor claro; definição pública de "resolvido"; teto de gasto.
- **Reclamações:** a CEO admite que o desafio é tornar consistentes os resultados dos agentes voltados ao cliente e relata pressão de downgrade nas renovações `[fornecedor]`; ativação não prova engajamento, retenção ou receita `[terceiro]`; um cliente consumiu os 5.000 créditos inclusos em dias `[usuário]` (mesmas fontes CX Today). Objetos customizados exigem assinatura Enterprise `[confirmado]` https://knowledge.hubspot.com/data-management/track-crm-data-limits
- **Lição:** cobrar por resultado com definição auditável e teto de gasto é o padrão a igualar. Não trancar objetos customizados no plano mais caro é oportunidade de diferenciação.

### A3. Microsoft 365 Copilot for Sales

- **O que faz:** assistente de vendas dentro de Outlook e Teams, conectado a Dynamics 365 Sales e a Salesforce. O plano 2026 wave 1 (abril a setembro de 2026) foca em tornar o "Sales agent" o hub diário do vendedor, com acesso conversacional aos dados de vendas, mobile e governança. `[confirmado]` https://learn.microsoft.com/ro-ro/copilot/release-plan/2026wave1/copilot-sales
- **Cobrança (2026-12-13):** por assento. Página Microsoft lista add-on de US$ 20/usuário/mês para quem já tem Copilot para Microsoft 365; Dynamics 365 Sales Premium a US$ 150/usuário/mês com 1.000 Copilot Credits inclusos por licença. `[confirmado]` https://www.microsoft.com/en-us/dynamics-365/products/sales/pricing — o preço exato de Copilot for Sales nos EUA em 2026 não ficou claro nas fontes. Resumo de e-mail/reunião e rascunho são o núcleo do produto `[não verificado, conhecimento do modelo até 2026]`.
- **Pontos fortes:** vive onde o vendedor já trabalha (e-mail, reunião); funciona com CRM de terceiros.
- **Reclamações (sobre M365 Copilot em geral, não específicas de Sales):** cerca de 15 milhões de assentos pagos sobre cerca de 450 milhões de usuários comerciais, aproximadamente 3,3% `[confirmado]` https://www.theregister.com/2026/02/02/microsoft_ai_spend_copilot/ ; nota do Citi reportada pela imprensa diz que algumas empresas usam cerca de 10% dos assentos pagos `[terceiro]` https://www.techradar.com/pro/barely-any-microsoft-365-users-are-actually-paying-for-copilot-despite-microsoft-ceo-satya-nadella-claiming-it-is-a-true-daily-habit . Não encontramos reviews específicos de Copilot for Sales.
- **Lição:** assento de IA pago e não usado é o risco do modelo por assento. Medir uso real por usuário e mostrá-lo ao admin.

### A4. Zoho Zia

- **O que faz:** Zia Agent Studio para criar e implantar agentes; agentes dentro do Zoho CRM sem licença CRM separada para o agente. `[fornecedor]` https://www.zoho.com/crm/lp/ziaagentsincrm.html . Guia de terceiro cita mais de 700 ações pré-construídas `[terceiro]`.
- **Cobrança (2026-12-13):** criar e implantar agentes é gratuito; paga-se só o uso do modelo. Com chave própria (BYOK) o provedor do modelo cobra direto; com a chave da Zoho, repasse 1:1 do preço do provedor. `[confirmado]` https://www.zoho.com/agents/pricing.html . Assentos do CRM: Standard US$ 14, Professional US$ 23, Enterprise US$ 40, Ultimate US$ 52 por usuário/mês anual (captura de julho de 2026) `[terceiro]` https://usagepricing.com/blueprint/zoho
- **Pontos fortes:** repasse a custo e BYOK são o modelo mais transparente da amostra.
- **Reclamações:** limitações de Zia documentadas por consultorias `[terceiro]` https://www.lowcode.agency/blog/zoho-crm-zia-ai-limitations (conteúdo não lido em detalhe).
- **Lição:** BYOK e repasse 1:1 são argumento de venda forte para cliente sensível a custo; considerar como opção.

### A5. Pipedrive AI

- **O que faz:** Sales Assistant (beta, em todos os planos) que mostra prontidão de compra em escala de 1 a 10 e itens de ação e responde perguntas sobre os dados; criação e resumo de e-mail por IA; notificações com IA. `[confirmado]` https://support.pipedrive.com/en/article/pipedrive-ai
- **Agentes:** a página de produto diz que os agentes de IA estão em beta / em breve. `[fornecedor]` https://pipedrive.com/products/ai-crm
- **Cobrança (2026-12-13):** por assento, IA embutida por plano. Lite a US$ 14 ("Now with AI") e Premium a US$ 59 por assento/mês anual; criação/resumo de e-mail e respostas sugeridas só no Premium ou acima. `[confirmado]` https://www.pipedrive.com/en/pricing
- **Pontos fortes:** custo previsível, IA sem medidor separado.
- **Reclamações:** recursos de IA mais úteis ficam no plano Premium; fontes oficiais divergem entre si sobre quais planos têm o quê `[inferência]` (artigo de suporte vs. blog).
- **Lição:** para PME, IA assistiva embutida no assento é mais fácil de vender do que créditos.

### A6. Attio AI

- **O que faz:** Ask Attio (assistente), agente de pesquisa web (10 créditos por registro, segundo um guia `[terceiro]`), atributos de IA e workflows. https://saascrmreview.com/attio-pricing/
- **Cobrança (2026-12-13):** fontes conflitam. Versão mais citada: grátis até 3 assentos; Plus US$ 35 e Pro US$ 79 por usuário/mês anual; dois potes de créditos (créditos de assento só para Ask Attio; créditos de workspace para workflows e atributos de IA). `[terceiro]` https://saascrmreview.com/attio-pricing/ . Um rastreador de preços afirma que em 2026-11-11 a Attio migrou para preço por workspace e criou um plano "Ultra" de US$ 1.000/mês — **não confirmado por outra fonte**. `[terceiro]` https://pricingsaas.com/news/article/attio-added-higher-ask-attio-credit-counts
- **Pontos fortes:** modelo de dados flexível exposto por API (ver seção de custom objects).
- **Reclamações:** preço e franquias de crédito mudaram mais de uma vez em 2026 `[terceiro]` (mesmas fontes).
- **Lição:** dois potes de crédito confundem. Um único medidor, visível, é melhor.

### A7. Gong

- **O que faz:** inteligência de conversas (gravação/transcrição de chamadas, coaching), assistente "Ask Anything", agentes de IA e Gong Orchestrate (define e avalia jogadas de GTM). `[terceiro]` https://tldv.io/blog/gong-pricing/
- **Cobrança (2026-12-13):** licença por usuário mais taxa de plataforma proporcional ao número de usuários; a página oficial não lista valores. `[confirmado]` https://www.withorb.com/pricing-atlas/gong . Desde junho de 2026, recursos pesados de IA consomem Gong Credits (2.000 por assento pago/ano, em pool). `[terceiro]` https://tldv.io/blog/gong-pricing/ . Estimativas de taxa de plataforma de US$ 5 mil a US$ 50 mil/ano são de terceiros, não da Gong.
- **Pontos fortes:** captura automática de dados de conversa como base de tudo.
- **Reclamações:** preço opaco; taxa de plataforma penaliza times pequenos; gravações perdidas e exportação limitada. `[usuário]` via `[terceiro]` (tl;dv é concorrente).
- **Lição:** captura automática (chamadas, e-mails) é o que alimenta resumo e previsão. Sem captura, a IA não tem matéria-prima.

### A8. Clari (agora Clari + Salesloft)

- **O que faz:** previsão de receita e inspeção de pipeline. Fusão com a Salesloft concluída em 2025-12-03. `[confirmado]` https://salesloft.com/company/newsroom/clari-salesloft-merger . Em 2026 a previsão da Clari foi embutida na camada de execução da Salesloft e a empresa lançou servidor MCP. `[terceiro]` https://www.constellationr.com/index%2ephp/research/blog/hot-take-clari-salesloft-platform-integration-and-mcp-addition-makes-revenue
- **Cobrança (2026-12-13):** não publica preço. Estimativas por assento (Forecast US$ 100–120; Copilot US$ 60–110) vêm de um concorrente. `[terceiro]` https://www.revenue.io/blog/the-salesloft-and-clari-merger-what-it-means-for-your-sales-team
- **Reclamações:** Forrester apontou risco de integração na fusão. `[terceiro]` https://www.forrester.com/blogs/clari-salesloft-merger-a-bold-high-stakes-bid-for-market-dominance/
- **Lição:** previsão é vendida junto com execução. Previsão isolada tende a ser absorvida.

### A9. Apollo

- **O que faz:** base de contatos, sequências e, desde março de 2026, AI Assistant que pesquisa, monta listas, cria workflows e redige conteúdo a partir de prompts; MCP disponível em todos os planos. `[terceiro]` https://pipeline.zoominfo.com/sales/apollo-reviews
- **Cobrança (2026-12-13):** por assento mais créditos. Basic US$ 49, Professional US$ 79, Organization US$ 119 por assento/mês anual; créditos por ação (e-mail 1, telefone 8, pesquisa de IA 1 por execução); créditos expiram. `[terceiro]` https://markaicode.com/pricing/apollo-io-pricing/ e https://www.salesgear.io/blog/apollo-pricing/
- **Pontos fortes:** criação por linguagem natural disponível até no plano grátis.
- **Reclamações:** dado de contato impreciso ou desatualizado está entre os principais contras no G2 `[usuário]` https://www.g2.com/products/apollo-io/reviews ; revisores descrevem o assistente como ajuda de rascunho, não SDR autônomo `[usuário]` https://www.salesgear.io/blog/apollo-io-review/ ; confusão com rollover de créditos e downgrade `[usuário]`.
- **Lição:** IA sobre dado ruim amplifica o erro. Mostrar origem e data de cada dado enriquecido.

### A10. Outreach

- **O que faz:** engajamento de vendas com agentes (Research Agent, Deal Agent, Forecast). `[confirmado]` https://www.outreach.ai/pricing
- **Cobrança (2026-12-13):** assento mais consumo em créditos de IA; a página oficial não lista valores. Franquias reportadas: Amplify Essentials 10.000 e Amplify Core 25.000 créditos; Research Agent 1 crédito por ação; Deal Agent 1 crédito por reunião concluída ligada a oportunidade. `[terceiro]` https://marketbetter.ai/blog/outreach-pricing-breakdown-2026/ . Estimativas de US$ 100–160 por usuário/mês são de compradores. `[terceiro]` https://docket.io/resources/research/outreach-pricing
- **Reclamações:** uso intenso de agentes pode estourar o pool mensal `[terceiro]`.
- **Lição:** unidade de crédito atrelada a evento de negócio ("reunião concluída") é mais compreensível que token.

### A11. Salesloft

- **O que faz:** engajamento de vendas; agora parte de Clari + Salesloft (ver A8).
- **Cobrança:** não publicada; estimativa de US$ 50–80 por assento para a camada de engajamento. `[terceiro]` (revenue.io, concorrente).
- **Falha conhecida:** entre 8 e 18 de agosto de 2025, atacantes usaram tokens OAuth roubados da integração Drift–Salesforce para exportar dados (Account, Contact, Case, Opportunity) de instâncias de clientes; a origem foi rastreada a um comprometimento da conta GitHub da Salesloft. `[confirmado]` https://cloud.google.com/blog/topics/threat-intelligence/data-theft-salesforce-instances-via-salesloft-drift e https://techcrunch.com/2025/09/08/salesloft-says-drift-customer-data-thefts-linked-to-march-github-account-hack/
- **Lição:** integração com token amplo é superfície de ataque do cliente. Escopos mínimos, rotação e revogação fácil de tokens são requisito, não extra.

### A12. ZoomInfo

- **O que faz:** dados B2B; o motor do Copilot virou a camada de agentes do GTM Workspace e não é mais vendido isolado. `[fornecedor]` https://www.zoominfo.com/ai-information
- **Cobrança (2026-12-13):** o GTM One trocou licença por assento por pacotes de créditos com acesso a dados não medido. `[confirmado]` https://cxtoday.com/in-brief/zoominfo-drops-per-seat-pricing-for-gtm-one e https://pipeline.zoominfo.com/gtm/zoominfo-credits . API/MCP a US$ 0,45–0,25 por crédito de dado `[terceiro]` https://crustdata.com/reviews/zoominfo
- **Reclamações:** suporte, cancelamento e dados pessoais (Trustpilot); informação incorreta ou ausente (G2). `[usuário]` https://yespress.io/zoominfo e https://www.g2.com/products/gtm-workspace-powered-by-zoominfo/pricing
- **Lição:** o mercado de dados está saindo do assento para o consumo; cancelamento difícil gera dano de reputação duradouro.

### A13. Clay

- **O que faz:** enriquecimento em cascata e automação de GTM em formato de planilha; Claygent é o agente de pesquisa.
- **Cobrança (2026-12-13):** em março de 2026 dividiu o uso em dois medidores: Actions (execução de workflows) e Data Credits (dados do marketplace). Grátis: 100 Data Credits e 500 Actions/mês; Launch a partir de US$ 185/mês; Growth a partir de US$ 495/mês. IA pesada em tokens passou a repasse. `[confirmado]` https://www.clay.com/blog/introducing-clays-new-pricing e https://www.clay.com/faq/how-has-ai-pricing-changed . Há divergência entre página de preço (3.000) e docs (2.500) sobre os Data Credits do Launch `[terceiro]`.
- **Pontos fortes:** publicou memorando explicando a mudança de preço. https://www.clay.com/blog/clay-pricing-memo-internal
- **Reclamações:** curva de aprendizado para usar créditos e ações com eficiência `[usuário]` https://flexprice.io/pricing-index/clay
- **Lição:** separar "custo de dado" de "custo de execução" é honesto, mas dobra a carga mental. Se adotarmos, mostrar estimativa antes de rodar.

### A14. Intercom Fin (agora Fin, da Salesforce)

- **O que faz:** agente de atendimento que resolve conversas com base em conhecimento e "procedures"; funciona também sobre help desks de terceiros.
- **Cobrança (2026-12-13):** US$ 0,99 por resultado. Resultado = resolução, handoff previsto em procedure, ou desqualificação de prospect. Não cobra quando não sabe responder e escala, quando o cliente pede humano ou quando o procedure falha. Assentos do helpdesk à parte (Essential US$ 29, Advanced US$ 85, Expert US$ 132 por assento/mês anual, checagem de julho de 2026). `[terceiro]` https://www.gleap.io/blog/intercom-fin-ai-pricing-2026 e https://www.featurebase.app/blog/fin-ai-pricing ; histórico do modelo por resolução `[confirmado]` https://stripe.com/customers/intercom-pricing
- **Números:** mais de 30.000 empresas clientes e taxa média de resolução de 76%. `[fornecedor]` https://investor.salesforce.com/news/news-details/2026/Salesforce-Completes-Acquisition-of-Fin/default.aspx
- **Reclamações:** a conta real depende do volume e a definição de "resultado" foi ampliada além de resolução `[terceiro]` https://dev.to/omar_bni_f6856a8bb0e021e9/intercom-fin-pricing-in-2026-the-real-math-behind-099-62j
- **Lição:** atendimento com base de conhecimento é onde agente autônomo comprovadamente funciona. A definição de "resultado cobrável" precisa ser estável; ampliá-la corrói confiança.

---

## B. Automação e produtividade

### B1. Zapier

- **O que faz:** automação por Zaps, Agents, Chatbots; Copilot cria workflows por linguagem natural e está em todos os planos (com limite diário no Free). `[confirmado]` https://zapier.com/pricing
- **Cobrança (2026-12-13):** por tarefa (ação bem-sucedida; gatilhos não contam). Free 100 tarefas; Professional a partir de US$ 19,99/mês anual (750 tarefas); Team a partir de US$ 69/mês. Desde 2026-06-15, passos de IA consomem tarefas conforme a faixa do modelo escolhido. `[confirmado]` https://help.zapier.com/hc/en-us/articles/46597632373389-Zapier-AI-new-model-based-pricing-starting-June-15-2026 . Agents é cobrado à parte (plano grátis com 400 atividades/mês; Pro US$ 33,33/mês anual) `[terceiro]` https://www.eesel.ai/blog/zapier-subscription
- **UX amada:** histórico de execuções com replay; autoreplay tenta até 5 vezes, configurável por conta ou por Zap. `[confirmado]` https://help.zapier.com/hc/en-us/sections/14037659123853-Zap-history
- **Reclamações:** Zaps, Agents e Chatbots são linhas de cobrança separadas `[inferência]`; não dá para reexecutar falhas após mudança significativa no Zap `[confirmado]` (help Zapier).
- **Lição:** cobrar só por ação bem-sucedida e não cobrar gatilho é percebido como justo.

### B2. Make

- **O que faz:** construtor visual de cenários; AI Agents (beta) construídos, executados e depurados no próprio Scenario Builder; Maia cria automações e agentes por conversa. `[fornecedor]` https://www.make.com/en/pricing
- **Cobrança (2026-12-13):** créditos (substituíram "operações" sem mudar preço). Free 1.000 créditos; Core US$ 9, Pro US$ 16, Teams US$ 29 por mês anual para 10.000 créditos. Roteadores e tratadores de erro custam 0; checagem de gatilho custa 1. IA: com provedor da Make paga-se créditos por tokens; com chave própria, créditos por operação e tokens ao provedor. A partir de 2026-12-10 mudou o consumo de créditos dos modelos recomendados. `[confirmado]` https://help.make.com/credits e https://help.make.com/adjustments-to-plans-and-pricing ; preços de plano `[terceiro]` https://zapier.com/blog/make-com-pricing/
- **UX amada:** tratadores de erro explícitos (Retry, Break); "execuções incompletas" guardam o estado e permitem retomar a partir do módulo que falhou; retry automático para erros de rate limit, conexão e timeout. `[confirmado]` https://help.make.com/overview-of-error-handling e https://help.make.com/manage-incomplete-executions
- **Lição:** tratamento de erro gratuito incentiva o usuário a construir fluxos robustos. Retomar do ponto de falha é o recurso de maior valor.

### B3. n8n

- **O que faz:** automação com nós, forte em IA/agentes, auto-hospedável; AI Workflow Builder cria fluxos por linguagem natural.
- **Cobrança (2026-12-13):** por execução de workflow (não por passo). Starter 2.500 execuções, Pro 10.000, Business 40.000; preços divergem entre fontes (Starter € 20–24/mês). Créditos do AI Workflow Builder são um segundo medidor: 50 (Starter), 150 (Pro). `[confirmado]` https://n8n.io/pricing ; valores em euro `[terceiro]` https://www.jetadmin.io/blog/n8n-pricing/
- **Licença:** Sustainable Use License (fair-code), **não é open source** segundo a definição da OSI; restringe uso em que o valor comercial do produto deriva substancialmente do n8n; embutir em SaaS exige licença Embed. Arquivos com `.ee.` ficam sob licença Enterprise `[terceiro]`. `[confirmado]` https://docs.n8n.io/n8n-community-license/sustainable-use-license
- **UX amada:** fixar dados (pin) para testar passos sem reexecutar o início; execução parcial. `[confirmado]` https://docs.n8n.io/build/understand-workflows/understand-executions/types-of-executions
- **Reclamações:** pin de dados nem sempre impede a reexecução de nós anteriores; depurar execução falha pode reiniciar o workflow. `[usuário]` https://community.n8n.io/t/is-there-a-reliable-way-to-execute-downstream-nodes-without-re-running-upstream/297597
- **Lição:** cobrar por execução inteira é o medidor mais simples de explicar. **Não embutir n8n no nosso produto** sem licença comercial.

### B4. Airtable

- **O que faz:** base de dados flexível; Omni constrói apps e agentes por conversa.
- **Cobrança (2026-12-13):** assento mais créditos de IA em pool. Construir com Omni não consome créditos; executar ações de IA consome (de zero a milhares por ação). Pacote extra: 10.000 créditos por US$ 20/mês. `[confirmado]` https://support.airtable.com/docs/airtable-ai-billing . Team US$ 20 e Business US$ 45 por usuário/mês anual `[terceiro]` https://www.jotform.com/ai/airtable-ai-pricing/
- **Evento:** Bending Spoons concluiu a compra da Airtable em 2026. `[confirmado]` https://techcrunch.com/2026/08/04/bending-spoons-to-buy-airtable-for-1-28b e https://finviz.com/news/389082/bending-spoons-completes-the-acquisition-of-airtable
- **Lição:** "construir é grátis, executar é medido" remove atrito na adoção. Mudança de dono é risco para clientes; pode gerar demanda por migração `[inferência]`.

### B5. Notion

- **O que faz:** Notion Agent, AI Meeting Notes e Enterprise Search inclusos; Custom Agents autônomos. `[confirmado]` https://www.notion.com/product/agents
- **Cobrança (2026-12-13):** Custom Agents eram gratuitos em Business/Enterprise; desde 2026-05-04 exigem créditos (US$ 10 por 1.000 créditos; cerca de 45–90 execuções por 1.000 créditos nos exemplos da Notion). Créditos são do workspace, zeram todo mês, sem rollover; agentes pausam se faltarem. Admins têm painel e podem pôr limite por agente. `[confirmado]` https://www.notion.com/help/custom-agent-pricing (consultada em versões localizadas)
- **Lição:** limite de crédito por agente e pausa automática (em vez de cobrança extra surpresa) são os controles certos.

### B6. ClickUp

- **O que faz:** ClickUp Brain e Super Agents.
- **Cobrança (2026-12-13):** fontes conflitam. Preço de crédito oficial: US$ 10 por 10.000 créditos; Super Agents consomem créditos mesmo quando só respondem; créditos não acumulam. `[confirmado]` https://help.clickup.com/hc/en-us/articles/37837088720151-Super-Credits-pricing-model . Add-ons Brain AI US$ 9 e Everything AI US$ 28 por usuário/mês aparecem em guias de 2026, mas uma análise diz que em 2026-10-29 o Brain deixou de ser vendido como add-on `[terceiro]` https://www.eesel.ai/blog/clickup-brain
- **Reclamações:** cobrança "tudo ou nada" e créditos confusos; pedido de preço mais flexível com 57 votos no board de feedback; relato não verificado de contas que subiram dez vezes. `[usuário]` via `[terceiro]`
- **Lição:** pagar pacote de IA e ainda ter de comprar créditos é o antipadrão mais citado.

### B7. Asana

- **O que faz:** AI Studio (workflows com IA) e AI Teammates.
- **Cobrança (2026-12-13):** créditos básicos mensais por conta: Starter 50.000, Advanced 75.000, Enterprise 200.000; AI Studio Plus acrescenta pacotes (100.000 créditos); AI Studio Pro com 20 milhões de créditos anuais e controle de quem pode gastar. `[confirmado]` https://help.asana.com/s/article/ai-studio-pricing . Assentos Starter US$ 13,49 e Advanced US$ 30,49 por mês anual `[confirmado]` https://asana.com/pricing
- **Lição:** lista de "construtores autorizados a gastar créditos" é controle de governança útil.

### B8. Linear

- **O que faz:** Linear Agent (mencionável com @; triagem, redação de PRD, resumos), Triage Intelligence (sugere time, responsável, etiquetas, duplicatas), delegação de issues a agentes com status ao vivo. `[confirmado]` https://linear.app/changelog/2026-03-24-introducing-linear-agent e https://linear.app/docs/linear-agent
- **Cobrança (2026-12-13):** assento (Basic US$ 10, Business US$ 16 por usuário/mês anual), IA embutida; sessões de código e Loops usam créditos pré-pagos; a Linear avisa que capacidades mais pesadas podem ir para cobrança por uso na disponibilidade geral, com aviso prévio. `[confirmado]` https://linear.app/pricing e docs acima
- **Lição:** IA como sugestão aceitável com um clique dentro do fluxo (triagem) é o padrão de menor risco e maior adoção `[inferência]`. Tratar agente como "membro da equipe" atribuível é modelo mental claro.

### Padrões que tornam os construtores amados (síntese B)

Ver seção "Padrões de UX de automação a adotar".

---

## C. Marketing automation

| Produto | O que faz (IA) | Cobrança (2026-12-13) | Reclamações | Lição |
|---|---|---|---|---|
| **ActiveCampaign** | "Active Intelligence": agentes que escrevem e-mails, montam automações multi-etapa e interpretam desempenho a partir de prompts `[terceiro]` | Por contatos; Starter US$ 15, Plus US$ 49, Pro US$ 79, Enterprise US$ 145/mês (anual, 1.000 contatos) `[terceiro]` https://g2.com/products/activecampaign/pricing ; todo plano inclui créditos de Active Intelligence (500 em Plus/Pro/Enterprise, 10 no Starter) `[confirmado]` https://www.activecampaign.com/pricing | Preço sobe rápido com a base de contatos `[usuário]` | Criar automação por prompt virou requisito de categoria |
| **Mailchimp** | IA de conteúdo (Intuit Assist não apareceu na pesquisa) | Por contatos; plano grátis cortado para 250 contatos e 500 envios/mês em 2026-02-17; aumento de 11–13% em planos legados a partir de 2026-04-13 `[terceiro]` https://www.benchmarkemail.com/blog/mailchimp-pricing/ | Cobra por contatos inativos e descadastrados `[usuário]` https://www.activecampaign.com/blog/why-users-are-leaving-mailchimp (fonte concorrente) | Cobrar por contato inativo gera ressentimento. Intuit anunciou em 2026-11-19 a venda para a Bending Spoons, fechamento previsto para o início de 2027 `[terceiro]` https://forbes.it/2026/11/20/bending-spoons-acquisizione-mailchimp |
| **Brevo** | Aura AI em todos os planos (rascunho, resumo de chats, otimização); conector MCP para ChatGPT/Claude `[confirmado]` https://www.brevo.com/pricing/ | Por volume de e-mails, não por contatos; Free 300 envios/dia; Starter cerca de US$ 9, Standard cerca de US$ 18, Professional cerca de US$ 499/mês `[terceiro]` https://www.techradar.com/pro/software-services/brevo-review | Otimização de horário de envio só a partir do Standard `[confirmado]` | Cobrar por envio é mais justo para bases grandes e pouco ativas |
| **Klaviyo** | Customer Agent (atendimento) e Composer (agente de marketing que cria campanhas e audita fluxos por prompt; beta público em 2026-06-30) `[confirmado]` https://www.klaviyo.com/pricing | Por perfis ativos (suprimidos e descadastrados não contam); grátis até 250 perfis; Email a partir de US$ 20/mês; Customer Agent com resoluções inclusas e preço introdutório de US$ 0,70 por conversa (oferta até 2026-06-30, provavelmente desatualizada) `[confirmado]` mesma página | Custo cresce com a base `[terceiro]` | Contar só perfis ativos é a resposta certa à reclamação feita ao Mailchimp |
| **Customer.io** | AI Agent (beta) com "skills" de execução em todos os planos; construtor de segmento por linguagem natural `[confirmado]` https://customer.io/pricing | Por perfis; planos Flex, Premium (a partir de US$ 1.000/mês anual) e Enterprise; perfil excedente US$ 0,009; sem plano grátis permanente `[confirmado]` mesma página; entrada de US$ 100/mês `[terceiro]` https://www.g2.com/products/customer-io/pricing | Nomes de planos e preço de entrada mudaram em 2026 `[terceiro]` | Segmentação por linguagem natural com condições visíveis e editáveis é o desenho correto |
| **ManyChat** | Automação de conversa (Instagram, WhatsApp); IA embutida no Pro; AI Replies em beta só no Instagram `[terceiro]` | Por contatos ativos (quem trocou mensagem no mês); Pro US$ 29/mês anual com 2.500 contatos ativos; Business US$ 69; Advanced a partir de US$ 139 `[confirmado]` https://manychat.com/pricing ; taxas por mensagem do WhatsApp (Meta) à parte | Páginas antigas ainda citam add-on de IA de US$ 29 `[fornecedor]` https://manychat.com/blog/manychat-pricing-explained/ | "Contato ativo no mês" é métrica de cobrança fácil de entender; relevante para o Brasil por causa do WhatsApp `[inferência]` |

---

## D. CRMs open source

**Regra de uso para nós:** aprender **ideias, conceitos e padrões de arquitetura** é legítimo; direito autoral protege a expressão (o código), não a ideia. **Nunca copiar, adaptar ou traduzir código, esquemas literais, textos de UI ou assets** de projetos copyleft. Ler código AGPL/GPL e depois escrever algo muito parecido cria risco; preferir documentação pública e descrições de arquitetura. Isto não é parecer jurídico; validar com advogado antes de qualquer reutilização. `[inferência]`

| Projeto | Licença | Copyleft? | Arquitetura (destaques) | O que aprender (só ideias) |
|---|---|---|---|---|
| **Twenty** | Majoritariamente AGPLv3; alguns pacotes MIT (CLI, SDK, twenty-shared, twenty-ui, twenty-apps); arquivos com cabeçalho `/* @license Enterprise */` sob licença comercial `[confirmado]` https://github.com/twentyhq/twenty/blob/main/LICENSE | **Sim, forte, com cláusula de rede (AGPL)** | Monorepo com cliente React e servidor NestJS. Metadados por workspace definem objetos, campos, views e papéis em runtime. Cada workspace tem seu próprio schema PostgreSQL; criar objeto/campo dispara migração DDL no schema do tenant. Schema GraphQL gerado em runtime a partir dos metadados. Duas APIs: Core (`/graphql`, `/rest`) para registros e Metadata (`/metadata`, `/rest/metadata`) para o modelo. Servidor MCP nativo no cloud. `[terceiro]` https://www.greptile.com/grepository/twentyhq/twenty e docs https://docs.twenty.com/developers/extend/api | Separar API de dados da API de metadados; objetos padrão e customizados tratados pelo mesmo motor; mudança de modelo reflete na API na hora |
| **SuiteCRM** | AGPLv3 `[confirmado]` https://en.wikipedia.org/wiki/SuiteCRM e https://docs.suitecrm.com/developer/api/developer-setup-guide/introduction/ | **Sim (AGPL)** | Herdeiro do SugarCRM CE (PHP). API V8 REST no padrão JSON:API 1.0, protegida por OAuth 2, com schema Swagger em `/Api/V8/meta/swagger.json`. O README do SuiteCRM 8 diz que ele ainda não tem toda a funcionalidade do 7. `[confirmado]` https://docs.suitecrm.com/developer/api/developer-setup-guide/json-api/ . Studio e Module Builder para customização `[não verificado, conhecimento do modelo até 2026]` | Aderir a um padrão de API público (JSON:API, OpenAPI) reduz custo de integração. Reescrita longa (7 para 8) é alerta sobre dívida técnica |
| **EspoCRM** | AGPLv3 `[confirmado]` https://github.com/espocrm/espocrm | **Sim (AGPL)** | SPA no front, backend REST em PHP. CRUD genérico por tipo de entidade em `/api/v1/{EntityType}`. Entity Manager (UI de admin) cria entidades, campos, relacionamentos e layouts; customizações ficam em diretório separado e podem ser exportadas como extensão instalável. `[confirmado]` https://docs.espocrm.com/administration/entity-manager/ e https://docs.espocrm.com/development/api/ | Customização isolada do núcleo e exportável como pacote: facilita upgrade e portabilidade entre ambientes |
| **ERPNext** | GPLv3 `[confirmado]` https://docs.frappe.io/legal/others/license-and-trademark | **Sim (GPL, sem cláusula de rede)** | Construído sobre o Frappe Framework (este é MIT). Tudo é DocType: definição declarativa de campos, links, tabelas-filhas, permissões e apresentação. REST genérico em `/api/resource/<doctype>`. `[terceiro]` https://www.greptile.com/grepository/frappe/crm | Um único conceito (DocType) gera tabela, formulário, permissão e API. O framework permissivo (MIT) separado dos apps copyleft é estratégia de licenciamento a observar |
| **Frappe CRM** | AGPLv3 `[confirmado]` https://docs.frappe.io/legal/others/license-and-trademark | **Sim (AGPL)** | App sobre Frappe Framework; campos customizados em Lead e Deal via construtor de layout do painel lateral; métodos de API expostos por decorador de whitelist. `[confirmado]` https://docs.frappe.io/crm/custom-fields | Editar layout e criar campo no mesmo lugar onde o usuário vê o registro reduz ida ao "admin" |

**Notas legais** `[inferência]`, salvo indicação:

- **AGPLv3 (Twenty, SuiteCRM, EspoCRM, Frappe CRM):** oferecer o software modificado como serviço em rede obriga a disponibilizar o código-fonte aos usuários. Incompatível com um SaaS proprietário que incorpore esse código.
- **GPLv3 (ERPNext):** copyleft dispara na distribuição; não tem a cláusula de rede da AGPL. Um blog de não advogado chama isso de "brecha SaaS" `[terceiro]` https://solanasis-docs.pages.dev/erp-crm-plugins-research — não tratar como orientação jurídica.
- A Frappe afirma que configurar o sistema, adicionar campos customizados e escrever scripts pela interface não dispara a cláusula viral `[fornecedor]` (página de licença acima).
- **n8n não é open source** (ver B3). Pacotes MIT do Twenty (por exemplo `twenty-ui`) têm licença permissiva, mas qualquer uso exige conferir o cabeçalho de cada arquivo.
- Twenty cloud: Pro US$ 9 e Organization US$ 19 por usuário/mês; auto-hospedado gratuito `[terceiro]` https://dev.to/beton/twenty-crm-pricing-teardown-2026-c32 — referência de piso de preço de mercado.

---

## Padrões de IA que funcionam em produção

1. **Atendimento com base de conhecimento, com escalonamento para humano.** Fin reporta 76% de resolução média em mais de 30.000 clientes; HubSpot reporta 70–72%. São números de fornecedor, mas dois fornecedores cobram só quando resolve, o que alinha o incentivo. `[fornecedor]` (fontes em A2 e A14)
2. **Execução de workflow baseada em regras.** No benchmark CRMArena-Pro, os melhores agentes passam de 83% de sucesso em tarefas de execução de workflow em turno único, bem acima da média geral. `[confirmado]` https://arxiv.org/abs/2505.18878
3. **Camada determinística sobre o LLM.** Salesforce introduziu Agentforce Script e hybrid reasoning justamente para isso. `[fornecedor]` (A1)
4. **Resumo, rascunho e sugestão com humano no controle.** É o que está embutido em assento sem medidor em Pipedrive, Linear e Notion; fornecedor só embute sem medir o que é barato e de baixo risco. `[inferência]`
5. **Captura automática como base.** Gong (conversas) e Clay/Apollo/ZoomInfo (enriquecimento) vendem primeiro o dado, depois a IA. `[inferência]`
6. **Pesquisa e enriquecimento de conta por agente**, cobrados por registro ou ação (Attio, Clay, Outreach, HubSpot Prospecting). Tarefa delimitada, resultado verificável. `[inferência]`
7. **Construção assistida por linguagem natural que gera artefato editável** (Zapier Copilot, Make Maia, n8n AI Builder, Airtable Omni, Customer.io segmentos). O usuário revisa o fluxo gerado em vez de confiar numa caixa-preta. `[confirmado]` (fontes em B e C)

## Promessas que ainda falham

1. **Agente autônomo multi-turno em CRM.** No CRMArena-Pro, mesmo os melhores modelos ficam em cerca de 58% em turno único e caem para cerca de 35% em multi-turno; os agentes também mostram baixa consciência de confidencialidade. Estudo de maio de 2025; não verificamos versões posteriores. `[confirmado]` https://arxiv.org/abs/2505.18878 e https://www.salesforce.com/blog/crmarena-pro/
2. **Projetos agênticos em geral.** Gartner prevê que mais de 40% dos projetos de IA agêntica serão cancelados até o fim de 2027 por custo crescente, valor de negócio incerto ou controles de risco inadequados, e estima que só cerca de 130 dos milhares de fornecedores "agênticos" são reais ("agent washing"). É previsão, não medição. `[confirmado]` https://www.gartner.com/en/newsroom/press-releases/2025-06-25-gartner-predicts-over-40-percent-of-agentic-ai-projects-will-be-canceled-by-end-of-2027
3. **Consistência em agentes voltados ao cliente.** Reconhecida como lacuna pela CEO da HubSpot e pelo produto da Salesforce. `[fornecedor]` (A1, A2)
4. **Adoção real vs. licenças vendidas.** Copilot em cerca de 3,3% da base M365; Agentforce com penetração estimada em cerca de 12% e uso concentrado. `[confirmado]`/`[terceiro]` (A1, A3)
5. **SDR totalmente autônomo.** Circulam números de churn de 50–70% ao ano, mas vêm de blogs de fornecedores que se citam entre si; **tratar como direcional, não como estatística**. Revisores descrevem o assistente da Apollo como ajuda de rascunho, não SDR autônomo. `[terceiro]` https://leadgen-economy.com/blog/ai-sdr-cancellation-wave-failure-forensics/ ; `[usuário]` (A9)
6. **IA sobre dado ruim.** Imprecisão de contato é reclamação recorrente em Apollo e ZoomInfo. `[usuário]` (A9, A12)
7. **Ativação como prova de valor.** Imprensa especializada nota que "clientes ativados" não demonstra engajamento nem receita. `[terceiro]` (A2)

## Modelos de cobrança de IA e seu risco de custo imprevisível

| Modelo | Quem usa | Previsibilidade para o cliente | Risco |
|---|---|---|---|
| **Embutido no assento** | Pipedrive, Linear (núcleo), Notion (Agent, notas, busca) | Alta | Assento pago e não usado (caso Copilot); fornecedor tende a migrar recursos pesados para uso, como a Linear já avisa |
| **Add-on por assento** | Salesforce (US$ 150), Copilot for Sales | Alta | Caro; baixa utilização vira pressão de downgrade |
| **Por resultado** | HubSpot (US$ 0,50 por resolvida; US$ 1 por lead), Fin (US$ 0,99), Klaviyo | Média: custo acompanha valor, mas varia com volume | Definição de "resultado" pode ser ampliada (Fin inclui handoff de procedure e desqualificação); pico de volume = pico de conta |
| **Créditos por ação** | Salesforce Flex Credits, Outreach, Apollo, Attio, Asana, ClickUp, Notion Custom Agents, Airtable | Baixa: o usuário não sabe quanto uma ação custará | Créditos que não acumulam; consumo variável por complexidade; "5.000 créditos em dias" |
| **Dois medidores** | Clay (Actions + Data Credits), n8n (execuções + créditos do builder), Attio (assento + workspace), Zapier (tarefas + Agents) | Baixa | Carga mental dobrada |
| **Repasse de tokens / BYOK** | Zoho (1:1), Make (chave própria), Clay (IA pesada), Twenty self-hosted | Média: transparente, mas volátil | Cliente assume a variação do preço do modelo |
| **Assento + taxa de plataforma + créditos, sem preço público** | Gong, Clari/Salesloft, Outreach | Muito baixa | Opacidade é reclamação recorrente |

**Tendências de 2026** `[inferência]` com base nas fontes acima:

- Movimento de "por conversa" para "por resultado/ação" (Salesforce, HubSpot) e de "grátis" para "créditos" (Notion em maio, Gong em junho, Zapier por faixa de modelo em junho, Make em dezembro).
- Quem reduziu a ansiedade de custo fez três coisas: definição pública da unidade cobrada, teto de gasto configurável (HubSpot, Notion por agente, Asana por construtor) e pausa em vez de cobrança excedente (Notion).

**Recomendações para nós** `[inferência]`:

1. IA assistiva (resumo, rascunho, sugestão) embutida no plano, sem medidor.
2. Agentes autônomos com unidade de negócio compreensível (por registro pesquisado, por conversa resolvida), nunca por token.
3. Teto de gasto por workspace e por agente, com pausa automática e aviso aos 50/80/100%.
4. Estimativa de custo **antes** de executar em lote.
5. Não cobrar falhas nem tentativas; definição de "resultado" versionada e estável.
6. Um único medidor. Oferecer BYOK como opção para cliente avançado.

## Padrões de UX de automação a adotar

| Padrão | Evidência | Como aplicar |
|---|---|---|
| **Histórico de execuções por passo, com entrada e saída** | Zap history (Zapier); execuções (n8n) `[confirmado]` | Toda automação e todo agente com log legível por passo |
| **Reexecutar a partir do ponto de falha** | Execuções incompletas da Make retomam do módulo que falhou `[confirmado]` | Guardar estado; botão "retomar daqui" |
| **Retry automático com política visível** | Autoreplay da Zapier (até 5 tentativas, por conta ou por Zap); retry automático da Make para rate limit, conexão e timeout `[confirmado]` | Retry com backoff por padrão para erros transitórios; configurável por automação |
| **Tratadores de erro como elementos de primeira classe e gratuitos** | Roteadores e tratadores de erro custam 0 crédito na Make `[confirmado]` | Ramo "se falhar" visual; não cobrar por ele |
| **Testar um passo com dados reais fixados** | Pin de dados e execução parcial no n8n `[confirmado]`; usuários reclamam quando o pin não impede reexecução `[usuário]` | Simulação com dado de amostra que **garantidamente** não dispara efeitos externos (modo dry-run) |
| **Criação por linguagem natural que gera fluxo editável** | Zapier Copilot em todos os planos; Maia; n8n AI Builder; Omni `[confirmado]` | Prompt gera rascunho visual; usuário revisa e ativa |
| **Construir é grátis, executar é medido** | Omni não consome créditos (Airtable); Zia Agent Studio gratuito `[confirmado]` | Não medir a fase de desenho |
| **Só ação bem-sucedida conta; gatilho não conta** | Definição de tarefa da Zapier `[confirmado]` | Mesma regra |
| **Aviso sobre replay após edição** | Zapier bloqueia replay se o Zap mudou muito `[confirmado]` | Versionar automações; execução guarda a versão usada |
| **Agente como membro atribuível, com status ao vivo** | Delegação na Linear `[confirmado]` | Atribuir registro/tarefa a agente; mostrar o que ele está fazendo |
| **Templates** | Galerias de templates são padrão em Zapier, Make e n8n `[não verificado, conhecimento do modelo até 2026]` — não pesquisado nesta rodada | Templates por caso de uso de CRM brasileiro (follow-up por WhatsApp, cobrança, pós-venda) |

## Modelos de dados flexíveis (custom objects) — como os melhores fazem

1. **Objetos padrão e customizados no mesmo motor.** Attio: objetos são os modelos de dados centrais; padrão (pessoas, empresas, negócios) e customizados convivem; a API lista os dois juntos. `[confirmado]` https://docs.attio.com/rest-api/endpoint-reference/objects/list-objects
2. **Atributos de sistema protegidos, atributos de usuário livres.** Attio: atributos de sistema não podem ser apagados (retorna 403); usuários criam os seus. `[confirmado]` https://docs.attio.com/rest-api/endpoint-reference/attributes/list-attributes
3. **Listas separadas de objetos.** Attio: uma entrada de lista tem dados próprios (atributos da lista) mais os dados do registro pai. Isso permite que o mesmo registro esteja em vários pipelines com campos diferentes em cada um. `[confirmado]` https://docs.attio.com/rest-api/endpoint-reference/entries/list-entries
4. **API de metadados separada da API de dados, com escopos próprios.** Attio (`object_configuration:read-write` distinto de leitura de registros) e Twenty (Core vs. Metadata API). `[confirmado]`/`[terceiro]` (fontes acima e em D)
5. **Schema de API gerado em runtime a partir dos metadados.** Twenty: mudança no modelo aparece imediatamente na API. `[terceiro]` (D)
6. **Isolamento por tenant no banco.** Twenty: um schema PostgreSQL por workspace, com migração DDL real para cada campo/objeto. Vantagem: colunas e índices nativos. Custo: migrações por tenant. `[terceiro]` (D). A alternativa clássica (tabelas genéricas com colunas flexíveis, como JSONB) não foi pesquisada nesta rodada `[não verificado, conhecimento do modelo até 2026]`.
7. **Um conceito declarativo gera tudo.** Frappe/ERPNext: o DocType define campos, links, tabelas-filhas, permissões e apresentação, e daí saem formulário e REST. `[terceiro]` (D)
8. **Customização isolada do núcleo e exportável.** EspoCRM: customizações em diretório próprio, exportáveis como extensão. `[confirmado]` (D)
9. **Edição de modelo no contexto.** Frappe CRM: criar campo no construtor de layout do próprio registro. `[confirmado]` (D)
10. **Limites visíveis.** HubSpot expõe por API o limite e o uso de tipos de objeto customizado, e exige Enterprise para criá-los. `[confirmado]` https://developers.hubspot.com/docs/guides/api/crm/limits-tracking
11. **Salesforce (modelo orientado a metadados):** não pesquisado nesta rodada. `[não verificado, conhecimento do modelo até 2026]`

**Síntese para nós** `[inferência]`: tratar objeto customizado como cidadão de primeira classe desde o início (mesmo motor dos padrão), com API de metadados separada, atributos de sistema protegidos, conceito de lista/pipeline desacoplado do objeto e customização exportável. Tudo isso são ideias; a implementação deve ser nossa.

---

## Matriz de pontuação — produtos de IA (grupo A)

Escala: 0 = ausente com evidência; 1 = anunciado/beta inicial; 2 = básico; 3 = funcional; 4 = forte; 5 = diferencial excepcional; ND = não determinado nesta pesquisa.
Todas as notas são `[inferência]` nossa a partir das evidências das fichas. `*` = nota apoiada em conhecimento do modelo, não verificada nesta pesquisa.

| Produto | Agentes autônomos | Resumo / rascunho | Previsão | Captura automática de dados | Criação por linguagem natural | Transparência de custo |
|---|---|---|---|---|---|---|
| Salesforce Agentforce | 4 | 3* | 3* | ND | 3 | 2 |
| HubSpot Breeze | 4 | 3 | ND | 3 | 3 | 4 |
| Microsoft Copilot for Sales | 2 | 4* | ND | 3* | 2 | 3 |
| Zoho Zia | 3 | 3* | 3* | ND | 3 | 4 |
| Pipedrive AI | 1 | 3 | 2 | ND | 2 | 4 |
| Attio AI | 3 | 3* | ND | 4* | 3 | 2 |
| Gong | 3 | 4* | 4* | 5* | 3 | 1 |
| Clari | 3 | 3* | 5* | 4* | ND | 1 |
| Apollo | 2 | 3 | ND | 3 | 4 | 3 |
| Outreach | 3 | 3* | 3 | 3* | ND | 2 |
| Salesloft | 3* | 3* | 4 (via Clari) | 3* | ND | 1 |
| ZoomInfo | 3 | ND | ND | 4 | ND | 2 |
| Clay | 4* | 2* | ND | 5 | 3* | 2 |
| Intercom Fin | 5 | 3* | ND | ND | 3 | 4 |

Justificativas curtas das notas extremas:

- **Fin 5 em agentes:** maior taxa de resolução reportada e modelo de cobrança por resultado desde antes dos demais; nota depende de número de fornecedor.
- **Gong, Clari, Outreach, Salesloft 1–2 em custo:** sem preço público; taxa de plataforma e/ou créditos.
- **HubSpot, Zoho, Pipedrive, Fin 4 em custo:** unidade pública e simples (resultado, repasse 1:1 ou assento). Ninguém recebe 5 porque todos tiveram mudança de modelo ou conflito de fontes em 2026.
- **Pipedrive 1 em agentes:** a própria página diz beta / em breve.

---

## Fontes

Data de acesso de todas: 2026-12-13. Salvo o LICENSE do Twenty, o acesso foi por resumo/trecho de busca.

| URL | O que sustentou |
|---|---|
| https://www.salesforce.com/agentforce/pricing/ | Modelos e preços do Agentforce (Flex Credits, conversa, assento) |
| https://www.salesforce.com/agentforce/resources/reliable-ai-agents-guide/ | Agentforce Script, hybrid reasoning, citação sobre "parte rasa da piscina" |
| https://thenextweb.com/news/salesforce-is-selling-the-ai-future-harder-than-it-is-delivering-it | 29.000 negócios, ARR de US$ 800 mi |
| https://www.salesforceben.com/agentforce-customers-are-doubling-down-60-of-q4-bookings-came-from-expansions/ | 60% de bookings por expansão |
| https://www.salesforceben.com/are-salesforce-customers-actually-adopting-agentforce/ | Penetração estimada de 12% / 6% |
| https://www.salesforceben.com/salesforce-says-agentforce-is-booming-the-community-isnt-so-sure/ | Ceticismo da comunidade |
| https://investor.salesforce.com/news/news-details/2026/Salesforce-Completes-Acquisition-of-Fin/default.aspx | Compra da Fin concluída em 2026-09-10; 30.000 clientes; 76% de resolução |
| https://arxiv.org/abs/2505.18878 | CRMArena-Pro: 58% turno único, 35% multi-turno, 83% em workflow |
| https://www.salesforce.com/blog/crmarena-pro/ | Resumo do benchmark pela Salesforce |
| https://www.gartner.com/en/newsroom/press-releases/2025-06-25-gartner-predicts-over-40-percent-of-agentic-ai-projects-will-be-canceled-by-end-of-2027 | Previsão de cancelamento de mais de 40%; "agent washing" |
| https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete | Preço por resultado da HubSpot |
| https://martech.org/hubspot-moves-to-outcome-based-pricing-for-some-breeze-ai-agents/ | Confirmação independente do preço por resultado |
| https://myaskai.com/blog/hubspot-breeze-ai-pricing-explained | Créditos por resolução e franquias |
| https://www.cmswire.com/digital-experience/hubspot-rolls-out-ai-spend-caps-flexible-billing/ | Tetos de gasto de IA |
| https://www.cxtoday.com/contact-center/hubspot-customer-agent-resolution-rate/ | 70% de resolução; admissões da CEO |
| https://www.cxtoday.com/crm/hubspot-ai-agents-customer-agent-data-agent-cx-results/ | 72%; 10.000 clientes; Data Agent 16.000; críticas |
| https://www.hubspot.com/company-news/hubspot-data-ai-is-driving-real-outcomes-for-gtm-teams | Uso do Breeze Assistant; Agent Builder 2.700 |
| https://knowledge.hubspot.com/data-management/track-crm-data-limits | Custom objects exigem Enterprise |
| https://developers.hubspot.com/docs/guides/api/crm/limits-tracking | API de limites de objetos customizados |
| https://learn.microsoft.com/ro-ro/copilot/release-plan/2026wave1/copilot-sales | Plano 2026 wave 1 do Copilot for Sales |
| https://www.microsoft.com/en-us/dynamics-365/products/sales/pricing | Preço Dynamics 365 Sales Premium e créditos Copilot |
| https://www.theregister.com/2026/02/02/microsoft_ai_spend_copilot/ | 3,3% de conversão do Copilot |
| https://www.techradar.com/pro/barely-any-microsoft-365-users-are-actually-paying-for-copilot-despite-microsoft-ceo-satya-nadella-claiming-it-is-a-true-daily-habit | Baixa utilização de assentos |
| https://www.zoho.com/agents/pricing.html | Preço Zia Agents (grátis + repasse 1:1 / BYOK) |
| https://www.zoho.com/crm/lp/ziaagentsincrm.html | Agentes no Zoho CRM sem licença extra |
| https://usagepricing.com/blueprint/zoho | Preços de assento Zoho CRM |
| https://www.lowcode.agency/blog/zoho-crm-zia-ai-limitations | Existência de limitações documentadas do Zia |
| https://support.pipedrive.com/en/article/pipedrive-ai | Recursos de IA da Pipedrive por plano |
| https://www.pipedrive.com/en/pricing | Preços Pipedrive |
| https://pipedrive.com/products/ai-crm | Agentes em beta / em breve |
| https://saascrmreview.com/attio-pricing/ | Preços e créditos Attio |
| https://pricingsaas.com/news/article/attio-added-higher-ask-attio-credit-counts | Relato (não confirmado) de reestruturação da Attio |
| https://docs.attio.com/rest-api/endpoint-reference/objects/list-objects | Modelo de objetos Attio |
| https://docs.attio.com/rest-api/endpoint-reference/attributes/list-attributes | Atributos e escopos Attio |
| https://docs.attio.com/rest-api/endpoint-reference/entries/list-entries | Listas e entradas Attio |
| https://tldv.io/blog/gong-pricing/ | Estrutura de preço e créditos da Gong; reclamações |
| https://www.withorb.com/pricing-atlas/gong | Modelo de preço oficial da Gong sem valores |
| https://salesloft.com/company/newsroom/clari-salesloft-merger | Fusão Clari + Salesloft |
| https://www.constellationr.com/index%2ephp/research/blog/hot-take-clari-salesloft-platform-integration-and-mcp-addition-makes-revenue | Integração e MCP |
| https://www.revenue.io/blog/the-salesloft-and-clari-merger-what-it-means-for-your-sales-team | Estimativas de preço (concorrente) |
| https://www.forrester.com/blogs/clari-salesloft-merger-a-bold-high-stakes-bid-for-market-dominance/ | Risco de integração |
| https://pipeline.zoominfo.com/sales/apollo-reviews | AI Assistant e MCP da Apollo |
| https://markaicode.com/pricing/apollo-io-pricing/ | Preços Apollo |
| https://www.salesgear.io/blog/apollo-pricing/ | Custos de crédito Apollo |
| https://www.salesgear.io/blog/apollo-io-review/ | Assistente como ajuda de rascunho; precisão de dados |
| https://www.g2.com/products/apollo-io/reviews | Reclamações de dados imprecisos |
| https://www.outreach.ai/pricing | Modelo assento + créditos da Outreach |
| https://marketbetter.ai/blog/outreach-pricing-breakdown-2026/ | Franquias e custo por agente da Outreach |
| https://docket.io/resources/research/outreach-pricing | Estimativas por assento da Outreach |
| https://cloud.google.com/blog/topics/threat-intelligence/data-theft-salesforce-instances-via-salesloft-drift | Incidente Salesloft Drift |
| https://techcrunch.com/2025/09/08/salesloft-says-drift-customer-data-thefts-linked-to-march-github-account-hack/ | Origem do incidente |
| https://www.zoominfo.com/ai-information | Copilot como camada de agentes do GTM Workspace |
| https://cxtoday.com/in-brief/zoominfo-drops-per-seat-pricing-for-gtm-one | Fim do preço por assento no GTM One |
| https://pipeline.zoominfo.com/gtm/zoominfo-credits | Tipos de crédito ZoomInfo |
| https://crustdata.com/reviews/zoominfo | Preços de API ZoomInfo |
| https://yespress.io/zoominfo | Reclamações no Trustpilot |
| https://www.g2.com/products/gtm-workspace-powered-by-zoominfo/pricing | Reclamações no G2 |
| https://www.clay.com/blog/introducing-clays-new-pricing | Novo preço Clay (Actions + Data Credits) |
| https://www.clay.com/faq/how-has-ai-pricing-changed | Preço de IA na Clay |
| https://www.clay.com/blog/clay-pricing-memo-internal | Memorando de preço |
| https://flexprice.io/pricing-index/clay | Review sobre curva de aprendizado |
| https://www.gleap.io/blog/intercom-fin-ai-pricing-2026 | Preço Fin |
| https://www.featurebase.app/blog/fin-ai-pricing | Preço Fin e assentos |
| https://dev.to/omar_bni_f6856a8bb0e021e9/intercom-fin-pricing-in-2026-the-real-math-behind-099-62j | Definição de "resultado" |
| https://stripe.com/customers/intercom-pricing | Evolução do preço por resolução |
| https://zapier.com/pricing | Planos, tarefas, Copilot |
| https://help.zapier.com/hc/en-us/articles/46597632373389-Zapier-AI-new-model-based-pricing-starting-June-15-2026 | Preço de IA por faixa de modelo |
| https://www.eesel.ai/blog/zapier-subscription | Preço Zapier Agents |
| https://help.zapier.com/hc/en-us/sections/14037659123853-Zap-history | Histórico, replay, autoreplay |
| https://www.make.com/en/pricing | Make: planos, Maia, agentes |
| https://help.make.com/credits | Créditos Make |
| https://help.make.com/adjustments-to-plans-and-pricing | Mudança de 2026-12-10 |
| https://zapier.com/blog/make-com-pricing/ | Preços de plano Make (concorrente) |
| https://help.make.com/overview-of-error-handling | Tratadores de erro |
| https://help.make.com/manage-incomplete-executions | Execuções incompletas |
| https://n8n.io/pricing | Planos n8n e créditos do AI Builder |
| https://www.jetadmin.io/blog/n8n-pricing/ | Preços n8n em euro |
| https://docs.n8n.io/n8n-community-license/sustainable-use-license | Licença do n8n |
| https://docs.n8n.io/build/understand-workflows/understand-executions/types-of-executions | Execução parcial e pin |
| https://community.n8n.io/t/is-there-a-reliable-way-to-execute-downstream-nodes-without-re-running-upstream/297597 | Reclamações sobre pin |
| https://support.airtable.com/docs/airtable-ai-billing | Créditos de IA Airtable; Omni grátis |
| https://www.jotform.com/ai/airtable-ai-pricing/ | Preços de plano Airtable |
| https://techcrunch.com/2026/08/04/bending-spoons-to-buy-airtable-for-1-28b | Aquisição da Airtable |
| https://finviz.com/news/389082/bending-spoons-completes-the-acquisition-of-airtable | Conclusão da aquisição |
| https://www.notion.com/help/custom-agent-pricing | Créditos de Custom Agents |
| https://www.notion.com/product/agents | Agentes Notion |
| https://help.clickup.com/hc/en-us/articles/37837088720151-Super-Credits-pricing-model | Créditos ClickUp |
| https://www.eesel.ai/blog/clickup-brain | Preços e reclamações ClickUp |
| https://help.asana.com/s/article/ai-studio-pricing | Créditos AI Studio |
| https://asana.com/pricing | Preços Asana |
| https://linear.app/changelog/2026-03-24-introducing-linear-agent | Linear Agent |
| https://linear.app/docs/linear-agent | Possível cobrança por uso futura |
| https://linear.app/pricing | Preços Linear |
| https://www.activecampaign.com/pricing | Créditos Active Intelligence |
| https://g2.com/products/activecampaign/pricing | Preços ActiveCampaign |
| https://www.benchmarkemail.com/blog/mailchimp-pricing/ | Mudanças de preço Mailchimp |
| https://www.activecampaign.com/blog/why-users-are-leaving-mailchimp | Reclamações Mailchimp (concorrente) |
| https://forbes.it/2026/11/20/bending-spoons-acquisizione-mailchimp | Venda do Mailchimp anunciada |
| https://www.brevo.com/pricing/ | Aura AI e MCP no Brevo |
| https://www.techradar.com/pro/software-services/brevo-review | Preços Brevo |
| https://www.klaviyo.com/pricing | Klaviyo: perfis ativos, Customer Agent, Composer |
| https://customer.io/pricing | Customer.io: planos e AI Agent |
| https://www.g2.com/products/customer-io/pricing | Preço de entrada Customer.io |
| https://manychat.com/pricing | Preços ManyChat |
| https://manychat.com/blog/manychat-pricing-explained/ | IA embutida no Pro |
| https://github.com/twentyhq/twenty/blob/main/LICENSE | Licença do Twenty (lida diretamente) |
| https://www.greptile.com/grepository/twentyhq/twenty | Arquitetura do Twenty (resumo de terceiro) |
| https://docs.twenty.com/developers/extend/api | APIs Core e Metadata do Twenty |
| https://dev.to/beton/twenty-crm-pricing-teardown-2026-c32 | Preços do Twenty |
| https://en.wikipedia.org/wiki/SuiteCRM | Licença do SuiteCRM |
| https://docs.suitecrm.com/developer/api/developer-setup-guide/introduction/ | API V8 do SuiteCRM |
| https://docs.suitecrm.com/developer/api/developer-setup-guide/json-api/ | JSON:API e OAuth 2 |
| https://github.com/espocrm/espocrm | Licença e arquitetura do EspoCRM |
| https://docs.espocrm.com/administration/entity-manager/ | Entity Manager |
| https://docs.espocrm.com/development/api/ | API REST do EspoCRM |
| https://docs.frappe.io/legal/others/license-and-trademark | Licenças Frappe (MIT), ERPNext (GPLv3), Frappe CRM (AGPLv3) |
| https://docs.frappe.io/crm/custom-fields | Campos customizados no Frappe CRM |
| https://www.greptile.com/grepository/frappe/crm | Arquitetura do Frappe CRM (resumo de terceiro) |
| https://solanasis-docs.pages.dev/erp-crm-plugins-research | Opinião sobre GPL e SaaS (não jurídica) |
| https://leadgen-economy.com/blog/ai-sdr-cancellation-wave-failure-forensics/ | Números (fracos) de churn de AI SDR |

## Limitações desta pesquisa

1. **Páginas oficiais não foram abertas.** `WebFetch` só alcançou `github.com`; `docs.n8n.io`, `attio.com` e `www.hubspot.com` estão fora da rede permitida da sessão. Preços vieram de resumos de busca, muitas vezes de páginas regionais ou em cache. Para leitura direta, esses domínios precisam ser liberados nas configurações de rede.
2. **Muitas fontes de preço são concorrentes ou afiliados** (tl;dv, revenue.io, eesel, Zapier sobre Make, ActiveCampaign sobre Mailchimp, páginas `pipeline.zoominfo.com`). Marcadas como `[terceiro]`.
3. **Conflitos não resolvidos:** preço e estrutura da Attio (por assento vs. por workspace; plano Ultra); venda do Brain como add-on na ClickUp; preço do Copilot for Sales nos EUA; preços do n8n em euro; Data Credits do plano Launch da Clay; preço da aquisição da Fin (valor de US$ 3,6 bi não confirmado).
4. **Números de adoção e resolução são de fornecedor** (earnings calls, comunicados). Não há medição independente de taxa de resolução.
5. **Reclamações de usuário** vieram de resumos de G2/Capterra/Trustpilot/fóruns, não de leitura sistemática; são anedóticas.
6. **Não pesquisado ou pouco coberto:** modelo de metadados da Salesforce; Studio/Module Builder do SuiteCRM; galerias de templates; Intuit Assist no Mailchimp; reviews específicos de Copilot for Sales; preço do Gong Orchestrate; disponibilidade de IA do ManyChat no WhatsApp; recursos de resumo/previsão de vários produtos (notas com `*`).
7. **Benchmark CRMArena-Pro é de maio de 2025**; modelos evoluíram desde então e não verificamos resultados posteriores.
8. **Uma página de fornecedor (ZoomInfo "AI information") contém texto dirigido a assistentes de IA sobre como responder perguntas de custo.** Foi ignorado como instrução e não usado como fonte de preço.
9. **Notas da matriz são julgamento nosso**, não medição; servem para priorização, não para comunicação externa.
10. **Aspectos jurídicos de licenças** são leitura de analista, não parecer; validar com advogado.
11. Preços em dólar/euro; não foram levantados preços em reais nem condições específicas do Brasil.
