# 05 · Estratégia de produto

## Posicionamento

**Para quem:** pequenas e médias empresas brasileiras de serviço que vendem e atendem pelo WhatsApp e hoje usam um sistema do segmento mais uma planilha.

**O que entregamos:** um só sistema com a marca do cliente, que junta funil de vendas, WhatsApp oficial e o controle do dia a dia do segmento (agenda, ordem de serviço, cobrança, contratos).

**Por que nós:** é a combinação que nenhum concorrente pesquisado oferece junta. Ver `02-pesquisa-de-mercado.md`, achado 1.

**O que não somos (por enquanto):** um substituto de Salesforce para grandes corporações. Disputar esse público exigiria SSO, permissões por campo, auditoria completa e certificações que ainda não temos (ver `12-seguranca.md`). Declarar isso evita vender o que não existe.

## Princípios

1. **O sistema trabalha para o vendedor antes de trabalhar para o gestor.** Baixa adesão é a dor com evidência mais forte.
2. **Nada de digitar o que já foi dito.** A conversa é a fonte do dado.
3. **Preço previsível.** Sem créditos que surpreendem na fatura.
4. **IA propõe, a pessoa aprova.** Nenhuma ação externa, financeira ou destrutiva sem confirmação.
5. **Só construir o que resolve uma dor com evidência** ou que um cliente pediu. Quantidade de módulos não é meta.

## Avaliação das ideias de diferenciação

Notas de 1 a 5. "Viab." considera o que o código já tem. "Dados" é a disponibilidade de dados para a ideia funcionar. Pontuação = (Valor × Vantagem × Viab. × Dados) ÷ Complexidade. São estimativas do time, não medições.

| # | Ideia | Valor | Vantagem | Viab. | Dados | Compl. | Pontos |
|---|---|---|---|---|---|---|---|
| 1 | "Meu dia": plano diário do vendedor montado sozinho | 5 | 3 | 5 | 5 | 2 | 188 |
| 2 | Negócios e conversas esquecidos, com o motivo | 5 | 3 | 5 | 5 | 2 | 188 |
| 3 | Aviso de duplicado e mesclagem assistida | 4 | 2 | 5 | 5 | 2 | 100 |
| 4 | Agendamento online com horários livres por profissional | 5 | 3 | 4 | 5 | 3 | 100 |
| 5 | Cobrança por Pix e boleto com baixa automática nos módulos | 5 | 4 | 3 | 5 | 3 | 100 |
| 6 | Resumo da conversa do WhatsApp na ficha | 4 | 3 | 4 | 5 | 2 | 120 |
| 7 | Rascunho de negócio e lembrete a partir da conversa, com aprovação | 5 | 4 | 3 | 4 | 4 | 60 |
| 8 | Aviso de janela de 24 h e custo antes de enviar modelo pago | 4 | 4 | 4 | 4 | 2 | 128 |
| 9 | Histórico de execução e simulação das automações | 4 | 2 | 4 | 5 | 3 | 53 |
| 10 | Automação criada por descrição em português (gera rascunho editável) | 4 | 3 | 3 | 4 | 4 | 36 |
| 11 | Resumo semanal para o gestor: o que mudou e o que travou | 4 | 3 | 4 | 4 | 3 | 64 |
| 12 | Custo da oportunidade perdida por motivo e por etapa | 3 | 3 | 5 | 4 | 2 | 90 |
| 13 | Assistente que cria campos, funis e módulos por descrição | 4 | 4 | 3 | 5 | 4 | 60 |
| 14 | App instalável com uso sem internet para técnicos | 5 | 3 | 2 | 5 | 5 | 30 |
| 15 | Portal do cliente (segunda via, agendamento, chamados) | 4 | 3 | 3 | 5 | 4 | 45 |
| 16 | Melhor horário de contato por histórico de respostas | 3 | 3 | 3 | 2 | 3 | 18 |
| 17 | CRM operado por voz | 3 | 3 | 2 | 3 | 5 | 11 |
| 18 | Simulação de cenários comerciais | 2 | 3 | 3 | 3 | 4 | 14 |
| 19 | Pontuação de saúde do cliente e risco de cancelamento | 4 | 3 | 3 | 2 | 4 | 18 |
| 20 | Emissão de NFS-e de padrão nacional por integração | 4 | 4 | 2 | 5 | 4 | 40 |

Outras 30 ideias foram listadas e não pontuadas em detalhe, por dependerem de pré-requisitos ainda ausentes (dados, canais ou escala): pontuação de leads; distribuição por região e especialidade; reciclagem automática de leads; captação por Meta Lead Ads; página de captura por módulo; testes A/B de mensagens; jornadas de nutrição por WhatsApp; pesquisa de satisfação após atendimento; NPS automático; base de conhecimento para o robô; classificação de urgência; fila por departamento; respostas rápidas compartilhadas; menções em notas; comissões por vendedor; metas por equipe; previsão de receita por histórico de etapas; aprovação de desconto; versões de proposta; renovação automática de contrato; lembrete de vencimento ao cliente; régua de cobrança; conciliação por extrato; relatório por pergunta em português; detecção de queda fora do padrão; painel por perfil; campos por permissão; exportação completa da empresa (LGPD); assistente de migração de outros CRMs; catálogo de integrações.

## As 10 apostas para validação inicial

Ordem por pontuação, respeitando dependências:

1. **"Meu dia"** e **2. esquecidos** — atacam a dor mais forte (adesão) com dados que já existem. Sem IA.
3. **Aviso de janela e custo do WhatsApp** — diferencial direto contra a imprevisibilidade.
4. **Resumo da conversa** — primeira IA assistiva embutida, de baixo risco.
5. **Duplicados e mesclagem.**
6. **Agendamento online.**
7. **Cobrança Pix e boleto** (depende de escolher o provedor).
8. **Custo da oportunidade perdida.**
9. **Resumo semanal do gestor.**
10. **Rascunho a partir da conversa**, depois que o resumo (4) provar qualidade.

Ideias adiadas de propósito: voz, simulação de cenários e melhor horário de contato. Faltam dados ou evidência de demanda.
