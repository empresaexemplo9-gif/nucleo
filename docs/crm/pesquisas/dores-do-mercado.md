# Dores do mercado de CRM: por que empresas abandonam ou não adotam o CRM

Data da pesquisa: 2026-12-13. Idioma das fontes: inglês e português.

## Aviso de método (ler antes de usar qualquer número)

- **Busca na web funcionou** (cerca de 36 consultas). **A leitura direta das páginas (WebFetch) falhou**: o ambiente bloqueou a resolução de `customerthink.com`, `www.salesforce.com`, `blog.hubspot.com` e `validity.com`, e por isso parei de tentar abrir páginas. **Buscas restritas ao Reddit também falharam** (domínio inacessível ao buscador).
- Consequência: todos os números abaixo foram lidos em **resumos e trechos devolvidos pelo buscador**, não no documento original aberto por mim. Cada número traz a URL de onde o trecho veio. Antes de usar um número em material externo (pitch, site, anúncio), abra a URL e confira a redação exata.
- Nenhum número foi inventado. Onde só achei fonte secundária, está escrito "fonte secundária, original não localizado". Onde o conteúdo vem só da minha memória, está marcado `[não verificado, conhecimento do modelo até 2026]`.

### Etiquetas usadas

| Etiqueta | Significado |
|---|---|
| `[confirmado]` | O dado apareceu no resultado de busca atribuído à página do próprio publicador original (instituto, analista, órgão público ou o relatório do próprio fornecedor), com URL. Não significa que a metodologia foi auditada. |
| `[fornecedor]` | Afirmação ou pesquisa de quem vende CRM, API de WhatsApp ou consultoria. Tem interesse comercial no resultado. |
| `[usuário]` | Relato de usuário em site de avaliações ou reclamações (Reclame Aqui, Trustpilot, G2, App Store). Caso individual, não amostra. |
| `[inferência]` | Conclusão minha a partir das evidências. Não é dado. |

As etiquetas se combinam: uma pesquisa publicada pela Salesforce é `[confirmado][fornecedor]` (o número existe e é da fonte original, mas a fonte tem interesse).

Referências no formato `[F12]` apontam para a seção "Fontes" no fim.

---

## 1. O que dá para afirmar sobre "taxa de fracasso de CRM"

**Conclusão: não existe hoje uma taxa de fracasso de CRM medida e atual. Não use "X% dos projetos de CRM fracassam" em nenhum material.**

- O número mais repetido (cerca de 55%) vem de uma pesquisa da Gartner do início dos anos 2000 com cerca de 500 grandes clientes. Segundo entrevista do analista Ed Thompson (Gartner) ao CustomerThink, o achado era que os projetos "não atenderam às expectativas", e a imprensa encurtou para "fracassaram"; a Gartner não repetiu o estudo [F1]. Fonte secundária (entrevista), pesquisa original não localizada.
- A faixa "30% a 70%" circula a partir de compilações de vários analistas com metodologias diferentes, que não podem ser comparadas entre si. O VentureBeat publicou uma crítica direta a esses números ("70 percent of CRM installs fail and other crap stats you should ignore") [F2]. `[confirmado]` que a crítica existe; não li o texto completo.
- O "55% em 2025" que aparece em blogs vem de um site ligado a consultoria (Johnny Grow), não de estudo independente [F7]. `[fornecedor]`
- O "91% das empresas com mais de 10 funcionários usam CRM" e similares: não localizei fonte primária. Fonte secundária, original não localizado.
- O que **tem** fonte rastreável é a **causa** dos problemas, não a taxa:
  - Forrester, 2009 (William Band): pesquisa com 133 organizações; 22% dos problemas relatados eram de "pessoas". Dentro dessa categoria: dificuldade de adoção pelos usuários (49%), pouca atenção à gestão da mudança (36%), resistência cultural (15%) [F3][F4]. `[confirmado]` Atenção: os 49% são parcela da categoria "pessoas", não de todos os projetos.
  - Forrester com CustomerThink, 2013: 650 respondentes; resistência cultural (45%), dificuldade de adoção (44%), gestão da mudança insuficiente (42%), liderança inadequada (38%) [F5]. `[confirmado]`
  - Forrester, 2016: 38% dos respondentes atribuíram seus problemas a questões de pessoas [F6]. `[confirmado]`
- Retorno em queda: a Nucleus Research reexaminou 63 estudos de caso e concluiu, em 2023, que o retorno médio de CRM é de US$ 3,10 por dólar investido, queda de 37% em dez anos; o número anterior muito citado era US$ 8,71 (2014) [F21][F22]. `[confirmado]` Quem cita US$ 8,71 hoje está citando dado superado.

`[inferência]` O padrão estável em 15 anos de fontes é: o CRM "fracassa" por falta de uso, e não por defeito técnico. O produto que reduz o esforço de uso ataca a causa documentada.

---

## 2. As 16 dores

Escala de força: **forte** (várias fontes independentes ou pesquisa com amostra declarada), **moderada** (pesquisas de fornecedor com amostra declarada, ou uma fonte independente), **fraca** (fornecedor sem metodologia, ou dado indireto), **só anedótica** (relatos individuais).

### 2.1 Complexidade excessiva

- **Evidência**
  - G2, "CRM Migration Report 2026" (publicado em 4/12/2026): 12.343 avaliações aprovadas de 440 produtos, de 27/11/2025 a 26/11/2026; 1.251 avaliadores tinham trocado de CRM. Entre os motivos citados: adequação de funcionalidades (30,9%), **facilidade de uso (26,7%)**, preço/valor (14,6%) [F41]. `[confirmado]` Tipo: análise de avaliações de usuários por plataforma de reviews. Ressalva: o denominador ("menções de motivo" ou "menções de tema") não ficou claro no trecho.
  - Capterra (consultores que atendem compradores de CRM): motivos de troca são ineficiência (30%), falta de funcionalidade (20%) e **dificuldade de uso (20%)** [F38]. `[confirmado]` Tipo: dado de atendimento da própria Capterra; ano e amostra não apareceram no trecho.
  - Gartner, Seller Skills Survey 2024 (1.026 vendedores B2B): 50% se dizem sobrecarregados pela quantidade de tecnologia exigida; os sobrecarregados têm 45% menos chance de bater a meta [F18]. `[confirmado]` Outro comunicado da Gartner, de dezembro de 2024, cita 70% para a mesma pesquisa [F19]; os dois números convivem em páginas oficiais e não consegui reconciliar. Use "cerca de metade ou mais".
  - Insightly com Ascend2, 2025 (cerca de 379 profissionais B2B nos EUA): só 27% (título do comunicado) ou 34% (cobertura da MediaPost) dizem usar plenamente o CRM, embora 70% achem que o CRM tem o tamanho certo [F48][F49]. `[confirmado][fornecedor]`
- **Causa provável** `[inferência]`: produtos desenhados para grandes empresas e para o gestor, com configuração ampla vendida como vantagem; a pequena empresa recebe a mesma superfície sem ter administrador.
- **Impacto**: uso parcial, troca de ferramenta, vendedores abaixo da meta (correlação da Gartner, não prova de causa).
- **Força: forte.**

### 2.2 Implantação difícil

- **Evidência**
  - Forrester 2009 e 2013: adoção e gestão da mudança aparecem como problemas centrais de implantação [F3][F5]. `[confirmado]`
  - Regra de bolso de consultorias: implantação de Salesforce custa de 1,5 a 3 vezes a licença anual no primeiro ano; consultoria e desenvolvimento seriam 40% a 60% do custo total do projeto [F77][F78]. `[fornecedor]` Fontes são consultorias que vendem implantação; tendem a puxar para cima.
  - Reclame Aqui: reclamação contra a Kommo por falha persistente ao conectar o número oficial do WhatsApp Business e suporte ineficiente (agosto de 2025, sem resposta da empresa segundo o trecho) [F54]; outra relata falhas reincidentes que prejudicam operação e faturamento [F55]. Reclamação contra a Huggy por cobrança sem ativação do WhatsApp Business [F91]. `[usuário]`
- **Causa provável** `[inferência]`: migração de dados, mapeamento de funil e conexão de canais (principalmente WhatsApp oficial) dependem de passos técnicos fora do controle do dono da empresa.
- **Impacto**: tempo pago sem uso, desistência antes do primeiro valor percebido.
- **Força: moderada** (causas bem documentadas em empresas grandes; para PMEs brasileiras a evidência é anedótica).

### 2.3 Baixa adesão dos vendedores

- **Evidência**
  - Forrester 2009/2013/2016, já citados: adoção é o principal problema de "pessoas" [F3][F5][F6]. `[confirmado]`
  - Insightly/Ascend2 2025: 27% a 34% usam plenamente; equipes com adoção plena têm o dobro de chance de relatar grande ganho de eficiência (59% contra 23%) [F48][F49]. `[confirmado][fornecedor]`
  - RD Station, Panorama de Vendas: 58% das empresas respondentes não usam ferramenta de CRM [F42]; em edição anterior, não uso foi de 56% (2023) contra 51% (2022) [F43]. `[confirmado][fornecedor]` Amostra é a base de respondentes da RD, não o universo das empresas brasileiras.
  - Cetic.br, TIC Empresas 2025 (pesquisa oficial, amostra probabilística): uso de pacote de software de CRM teria passado de cerca de 25% para cerca de 31% das empresas entre 2024 e 2025; pequenas, de cerca de 23% para cerca de 29% [F52]. `[confirmado]` com ressalva importante: os valores vieram de um gráfico extraído como texto e a correspondência com cada porte foi presumida pelo buscador. **Conferir no PDF antes de citar.**
  - Tema recorrente em artigos de opinião (CBS News, DevRev, HubSpot): o vendedor vê o CRM como ferramenta de controle do gestor ("Big Brother") e registra o mínimo [F88][F89][F15]. `[fornecedor]` e opinião; sem amostra.
- **Causa provável** `[inferência]`: quem digita não é quem se beneficia. O vendedor paga o custo e o gestor recebe o relatório.
- **Impacto**: dados incompletos, previsão ruim, investimento sem retorno.
- **Força: forte.**

### 2.4 Preenchimento manual

- **Evidência**
  - Salesforce, State of Sales: vendedores gastam 28% do tempo vendendo (5ª edição, 2023) [F8]; tarefas que não são venda consomem 70% do tempo (6ª edição, 2024) [F9]; cerca de 40% vendendo e 60% em outras tarefas (7ª edição, 2026; 4.050 profissionais de vendas em 22 países) [F10][F11]. `[confirmado][fornecedor]` As edições não são comparáveis entre si (a metodologia mudou e a fonte não explica). "Tarefas que não são venda" inclui reuniões internas e preparação, não só digitação no CRM.
  - HubSpot, State of Inbound 2014-2015 (edição de vendas): mais de 20% dos profissionais apontaram a entrada manual de dados como o maior problema do CRM [F12]. `[confirmado][fornecedor]` Dado antigo (mais de dez anos).
  - HubSpot, 2024 Sales Trends Report: cerca de 1 hora por dia em tarefas administrativas e cerca de 2 horas por dia vendendo de fato [F13]. `[confirmado][fornecedor]`
  - Pipedrive, 2026 (pesquisa com 1.000 profissionais de vendas e marketing nos EUA): quase quatro vezes mais respondentes dizem estar focados em registrar ligações, e-mails e reuniões do que em avançar conversas e fechar negócios [F71]. Relatório "The Hidden Cost of Selling": quase 58% gastam ao menos 3 horas por semana em tarefas administrativas [F72]. `[confirmado][fornecedor]`
  - "5,5 horas por semana digitando no CRM": vem de um infográfico da Introhive, sem ano nem amostra localizáveis; a própria Introhive depois passou a dizer "seis horas" [F14][F15]. `[fornecedor]` **Fonte secundária, original não localizado. Não usar como dado.**
  - "79% dos dados de oportunidade nunca entram no CRM" (atribuído a "ESNA"): repetido por blogs de fornecedores [F16]; **não consegui rastrear a origem. Não usar.**
- **Causa provável** `[inferência]`: o CRM nasceu como banco de dados a ser alimentado por pessoas; a conversa acontece em outro lugar (WhatsApp, telefone, e-mail) e precisa ser transcrita.
- **Impacto**: menos tempo de venda; registro adiado ou nunca feito.
- **Força: forte** para "vendedores gastam a maior parte do tempo fora da venda" (várias pesquisas convergem, todas de fornecedores); **moderada** para "quanto desse tempo é digitação no CRM" (nenhuma fonte independente isola esse número).

### 2.5 Dados desatualizados

- **Evidência**
  - Validity, "State of CRM Data Management 2022": problemas citados foram dados faltantes ou incompletos (56%), incorretos (46%), duplicados (44%) e vencidos (35%); 44% estimam perder mais de 10% da receita anual por dados ruins [F25]. `[confirmado][fornecedor]`
  - Validity, edição 2025: 37% dizem perder receita por má qualidade dos dados; para 25% a perda é de 10% ou mais da receita anual; 37% relatam funcionários **fabricando dados** para agradar quem decide [F23][F24]. `[confirmado][fornecedor]` Percepção declarada, não medição auditada. A Validity vende ferramenta de qualidade de dados.
  - RevOps Co-op, 2023: só 22% dos líderes de vendas e operações concordam fortemente que têm os dados certos para prever com precisão [F76]. `[confirmado]` (amostra não vista).
- **Causa provável** `[inferência]`: consequência direta de 2.3 e 2.4. Dado digitado à mão envelhece no dia seguinte.
- **Impacto**: previsão sem confiança, decisões por intuição, e (segundo a Validity) dado inventado.
- **Força: moderada** (uma série de pesquisas de um fornecedor com interesse, mais indícios convergentes).

### 2.6 Falta de integração

- **Evidência**
  - Salesforce, State of Sales 2026: 51% dos líderes de vendas que usam IA dizem que sistemas desconectados atrasam suas iniciativas de IA [F11]. `[confirmado][fornecedor]`
  - G2 2026: integrações aparecem entre os motivos de troca de CRM, atrás de funcionalidade, facilidade e preço (percentual não visto) [F41]. `[confirmado]`
  - RD Station, Panorama 2026 (conversas): 28% integram o WhatsApp a um CRM; 57% dos times de vendas trabalham sem plataforma baseada na API oficial do WhatsApp [F46][F47]. `[confirmado][fornecedor]` Lidos em textos da própria RD; pergunta exata não conferida.
  - Reclame Aqui: falha de conexão de número oficial na Kommo [F54]. `[usuário]`
- **Causa provável** `[inferência]`: no Brasil o canal principal de venda é o WhatsApp, que tem regras, custo e limites próprios; a maioria dos CRMs trata o canal como complemento.
- **Impacto**: o histórico real do cliente fica fora do CRM; ver 2.7 e 3.
- **Força: moderada.**

### 2.7 Atendimento fragmentado

- **Evidência**
  - Salesforce, State of the Connected Customer, 4ª edição (mais de 15.000 pessoas): 54% dos clientes dizem que vendas, atendimento e marketing geralmente parecem não compartilhar informação [F74]. `[confirmado][fornecedor]` Lido em cópia do PDF hospedada por terceiro.
  - Recorte Austrália e Nova Zelândia do mesmo estudo: 85% esperam interações consistentes entre departamentos e 66% dizem ter de repetir informações a atendentes diferentes [F73]. `[confirmado][fornecedor]` Recorte regional, não global.
  - Blog da Agendor: com WhatsApp pessoal, "cada vendedor atende pelo próprio número, sem registro centralizado, sem visibilidade do gestor, sem histórico quando o vendedor sai" [F51]. `[fornecedor]` Descrição qualitativa, sem medição.
  - **Não encontrei** pesquisa brasileira que meça quantas empresas perdem histórico quando um vendedor sai.
- **Causa provável** `[inferência]`: cada canal e cada vendedor guarda sua parte da conversa.
- **Impacto**: cliente repete a história, troca de vendedor zera o relacionamento.
- **Força: moderada** no geral; **fraca** para o caso brasileiro específico (WhatsApp pessoal).

### 2.8 Perda de oportunidades

- **Evidência**
  - Oldroyd, McElheran e Elkington, "The Short Life of Online Sales Leads", Harvard Business Review, 2011: auditoria de 2.241 empresas; entre as que responderam em até 30 dias, o tempo médio de resposta a um lead foi de 42 horas [F26][F27]. `[confirmado]` que o artigo existe (registro acadêmico da BYU); os números vieram de fontes secundárias. Dado de 2011, mercado dos EUA.
  - "Responder em 5 minutos aumenta 21 vezes a chance": vem de um estudo relacionado dos mesmos autores com a InsideSales.com (fornecedor), frequentemente atribuído por engano à HBR [F26]. Fonte secundária, original não localizado.
  - RD Station, Panorama de Vendas: 74% das empresas não bateram as metas de vendas em 2023 [F42]. `[confirmado][fornecedor]` Não prova que a causa é o CRM.
- **Causa provável** `[inferência]`: lead chega por um canal que ninguém está olhando naquele momento, e não há dono nem prazo definido.
- **Impacto**: receita perdida que não aparece em nenhum relatório, porque o lead nunca foi registrado.
- **Força: moderada** (estudo sólido, mas antigo e estrangeiro; sem medição brasileira recente localizada).

### 2.9 Falta de follow-up

- **Evidência**
  - **Alerta de estatística falsa**: "80% das vendas exigem cinco follow-ups" e "44% dos vendedores desistem após o primeiro contato" não têm estudo primário. Uma análise de 2026 rastreia o pacote até uma coluna de 2009 no site britânico Marketing Donut que citava "estudos" sem nomeá-los; a atribuição à "National Sales Executives Association" não se sustenta [F28]. O VentureBeat já havia classificado essas estatísticas como falsas [F29]. **Não usar.**
  - Não localizei pesquisa com amostra declarada que meça a taxa de follow-up não feito em PMEs.
- **Causa provável** `[inferência]`: follow-up depende de memória do vendedor ou de tarefa criada à mão; quem não registra a conversa também não cria o lembrete.
- **Impacto**: negócios que esfriam sem que ninguém decida perdê-los.
- **Força: fraca** (a dor é plausível e muito citada, mas os números que a sustentam no mercado são inventados ou irrastreáveis).

### 2.10 Relatórios difíceis

- **Evidência**
  - G2 2026: relatórios aparecem entre os motivos de troca (percentual não visto) [F41]. `[confirmado]`
  - Episódio de podcast da Gong: mais de 60% dos respondentes de uma pesquisa ainda fazem previsão de vendas em planilha [F75]. `[fornecedor]` Sem amostra nem ano no trecho; fonte secundária, original não localizado.
  - CSO Insights (via eWeek), pesquisa com mais de 300 profissionais: poucos têm alta confiança nos dados produzidos pelas ferramentas de CRM para previsão [F92]. Fonte secundária; ano não confirmado.
  - RevOps Co-op 2023: 22% concordam fortemente que têm os dados certos para prever [F76].
- **Causa provável** `[inferência]`: relatório depende de dado bem preenchido (que não existe) e de um construtor de relatórios que exige conhecer o modelo de dados.
- **Impacto**: gestor exporta para planilha; a planilha vira o sistema de verdade.
- **Força: fraca a moderada.**

### 2.11 Preços imprevisíveis

- **Evidência**
  - Salesforce: aumento médio de 6% nos preços de tabela em 1/8/2025 para as edições Enterprise e Unlimited [F32]. `[confirmado]` Novos complementos Agentforce a partir de US$ 125 por usuário por mês e edições Agentforce 1 a US$ 550 por usuário por mês; analistas da KeyBanc estimaram que os complementos poderiam multiplicar por 2 a 3 o custo por usuário da licença Enterprise [F33][F34]. `[confirmado]` (imprensa especializada).
  - Salesforce: acesso offline ampliado no celular é complemento pago (Mobile App Plus, US$ 25 por usuário por mês, mínimo de US$ 25 mil) [F79]. `[confirmado][fornecedor]`
  - HubSpot: créditos de IA. Em 2025, 3.000 créditos por mês no plano Pro e 5.000 no Enterprise, com pacotes extras a partir de US$ 10 por 1.000 créditos [F36]; o agente de atendimento passou de US$ 1,00 por conversa para US$ 0,50 por conversa resolvida a partir de 14 de abril (ano inferido pelo buscador como 2026; conferir) [F35][F37]. `[confirmado][fornecedor]` O modelo de preço da IA mudou mais de uma vez em cerca de um ano.
  - HubSpot, relatos: avaliador no Trustpilot diz que a faixa de contatos foi elevada automaticamente e travada até o fim de um contrato de dois anos; outro relata conta quase dez vezes maior por contatos marcados como "de marketing" por engano (este veio de um resumo de terceiros) [F30]. Discussão no G2: "o preço sobe rápido conforme a lista de contatos cresce" [F31]. `[usuário]`
  - Reclame Aqui, RD Station: 268 reclamações no período exibido, 91% respondidas, 70,4% resolvidas, nota 6,9; "cobrança indevida" é a segunda categoria, com 20,52% [F53]. `[usuário]` Lido em trecho; período não confirmado. Há reclamações de cobrança de plano pré-pago sem comprovação de contratação.
  - WhatsApp: desde 1/7/2025 a Meta cobra por mensagem de modelo (template) entregue, por categoria e país, e não mais por conversa; mensagens de serviço dentro da janela de atendimento de 24 horas são gratuitas; modelo de utilidade só é cobrado fora da janela [F61]. `[confirmado]` A partir de 1/7/2026 o faturamento no Brasil passou a ser em reais para parceiros e clientes elegíveis [F61]. Os valores por mensagem para o Brasil que achei em terceiros divergem (cerca de US$ 0,0625 e US$ 0,07188 por mensagem de marketing) [F62][F63]; **não cito valor: conferir a tabela oficial da Meta**.
  - Reclame Aqui: cobrança de mensagens receptivas (Octadesk) e cobrança retomada após banimento do número (ChatGuru) [F58][F56]. `[usuário]`
- **Causa provável** `[inferência]`: três eixos de cobrança somados (por usuário, por volume de contatos e por consumo de IA ou de mensagens), cada um com degraus.
- **Impacto**: a empresa não consegue prever a fatura do mês seguinte; o crescimento da base vira punição.
- **Força: forte** para o fato (mudanças de preço documentadas pelos próprios fornecedores); **só anedótica** para a dimensão do problema entre PMEs brasileiras.

### 2.12 Dependência de consultoria

- **Evidência**
  - Regra de 1,5 a 3 vezes a licença anual e 40% a 60% do projeto em serviços, já citada [F77][F78]. `[fornecedor]`
  - Forrester 2013: liderança inadequada e gestão da mudança entre os principais problemas, o que na prática se compra como serviço [F5]. `[confirmado]`
  - **Não encontrei** dado independente sobre quantas PMEs precisam de consultor ou administrador dedicado.
- **Causa provável** `[inferência]`: configurabilidade alta transfere o trabalho de desenho do produto para o cliente.
- **Impacto**: custo inicial maior que a assinatura e dependência contínua para qualquer mudança de processo.
- **Força: fraca** (só fontes interessadas; a direção é consistente, os números não são confiáveis).

### 2.13 Automações difíceis

- **Evidência**
  - G2 2026: automação aparece entre os motivos de troca (percentual não visto) [F41]. `[confirmado]`
  - RD Station, Panorama 2026: só 7% usam chatbot que gera aprendizado a partir dos atendimentos [F46]. `[confirmado][fornecedor]` Texto da ActiveCampaign afirma que apenas 4 em cada 10 empresas brasileiras usam campanhas automatizadas de WhatsApp (pesquisa não examinada) [F59]. `[fornecedor]`
  - Fornecedores de captura automática admitem que "o mapeamento de campos é onde a maioria das configurações quebra" [F85]. `[fornecedor]`
- **Causa provável** `[inferência]`: automação exige que o usuário pense como programador (gatilho, condição, ação) e que o dado de entrada esteja limpo.
- **Impacto**: a automação comprada não é ligada; o plano mais caro vira custo sem retorno.
- **Força: fraca.**

### 2.14 Mobile ruim

- **Evidência**
  - Documentação de desenvolvedor da Salesforce reconhece problemas de carregamento e desempenho que afetam o aplicativo móvel em certos tipos de página [F80]. `[confirmado][fornecedor]`
  - Salesforce: no aplicativo padrão, o modo offline é limitado a 210 registros e não permite criar nem editar registros offline; o complemento pago amplia para até 50.000 [F79]. `[confirmado][fornecedor]`
  - Avaliação na App Store do aplicativo Field Service descreve a experiência como lenta e travada, com problemas de sincronização [F20]. `[usuário]` Um único relato.
  - Artigo sobre Pipedrive afirma que lentidão no celular é relatada de forma consistente em listas grandes [F81]. `[fornecedor]` (agência que vende alternativa).
  - **Não encontrei** pesquisa com amostra sobre adoção ou satisfação com CRM no celular.
- **Causa provável** `[inferência]`: o aplicativo móvel é uma versão reduzida da tela de computador, e não uma ferramenta pensada para quem vende em pé, entre visitas, dentro do WhatsApp.
- **Impacto**: o vendedor externo registra depois (ou nunca); no Brasil, onde a venda acontece no celular, isso agrava 2.4.
- **Força: fraca a só anedótica.**

### 2.15 Dados duplicados

- **Evidência**
  - Validity 2022: 44% apontam dados duplicados como problema [F25]. `[confirmado][fornecedor]`
  - Não achei percentual de duplicidade na edição 2025.
- **Causa provável** `[inferência]`: o mesmo cliente entra por formulário, importação de planilha e WhatsApp, com telefone escrito de formas diferentes (com e sem DDI, com e sem o nono dígito).
- **Impacto**: dois vendedores no mesmo cliente, histórico partido, mensagens repetidas (que no WhatsApp geram denúncia e risco de bloqueio).
- **Força: moderada** (uma fonte, de fornecedor, com amostra).

### 2.16 Falta de inteligência operacional

- **Evidência**
  - Salesforce State of Sales 2026: 87% das organizações de vendas usam alguma IA; 54% dos vendedores já usaram agentes; vendedores esperam reduzir em 34% o tempo de pesquisa de clientes e em 36% o de redação de e-mails [F11]. `[confirmado][fornecedor]` São expectativas, não resultados medidos.
  - Gartner 2024: vendedores que trabalham bem com IA têm 3,7 vezes mais chance de bater a meta [F18]. `[confirmado]` (correlação).
  - Gartner 2023 (501 vendedores): 77% têm dificuldade para concluir com eficiência as tarefas atribuídas [F17]. `[confirmado]`
  - RD Station, Panorama 2026: só 33% das empresas têm processo de vendas estruturado; as que têm tiveram 20 pontos percentuais a mais de sucesso em metas [F45]. `[confirmado][fornecedor]`
- **Causa provável** `[inferência]`: o CRM guarda registros mas não diz o que fazer agora; a IA dos líderes depende de dado limpo e de sistemas conectados, que a PME não tem.
- **Impacto**: o gestor descobre o problema no fim do mês.
- **Força: moderada** para "existe demanda e os líderes estão investindo"; **fraca** para "PMEs se queixam disso com essas palavras" (é uma necessidade inferida, não uma reclamação literal encontrada).

### Resumo de força da evidência

| Dor | Força |
|---|---|
| Complexidade excessiva | forte |
| Baixa adesão dos vendedores | forte |
| Preenchimento manual | forte (tempo fora da venda) / moderada (digitação no CRM) |
| Preços imprevisíveis | forte (fato) / só anedótica (impacto em PMEs brasileiras) |
| Implantação difícil | moderada |
| Dados desatualizados | moderada |
| Falta de integração | moderada |
| Atendimento fragmentado | moderada |
| Perda de oportunidades | moderada |
| Dados duplicados | moderada |
| Falta de inteligência operacional | moderada (demanda) / fraca (como queixa literal) |
| Relatórios difíceis | fraca a moderada |
| Falta de follow-up | fraca |
| Dependência de consultoria | fraca |
| Automações difíceis | fraca |
| Mobile ruim | fraca a só anedótica |

---

## 3. Dores específicas do WhatsApp no Brasil

- **Peso do canal**: Opinion Box, junho de 2025, 1.126 usuários: 97% acessam o WhatsApp todo dia; entre 79% e 82% já se comunicaram com empresas pelo aplicativo (o número varia conforme o veículo); 54% já compraram produtos e 61% já contrataram serviços por ele [F50][F51]. Fonte secundária (imprensa e blog de fornecedor); relatório original não aberto. RD Station, Panorama 2026: WhatsApp é o canal com maior sucesso no contato com lead recém-chegado (75% em 2025, 74% em 2024, 70% em 2023); 78% dos profissionais o usam todo dia no processo de vendas [F46][F47]. `[confirmado][fornecedor]`
- **Banimento de número**: o Reclame Aqui contou 9.978 reclamações sobre bloqueio, banimento ou suspensão de contas de WhatsApp entre janeiro e agosto de 2026, contra 3.953 no mesmo período de 2025 (alta de 152%); o ano de 2025 inteiro somou 7.457 [F60]. `[confirmado]` (Tecnoblog citando dados do Reclame Aqui). Mede reclamações registradas por busca de palavras, não contas afetadas, e inclui contas pessoais.
- **API não oficial**: fornecedores (Clint, respond.io, Zenvia, Digisac) afirmam que ferramentas não oficiais violam os termos da Meta e têm risco alto de suspensão sem aviso, e que a API oficial reduz mas não elimina o risco, porque a mesma política de qualidade se aplica [F64][F65][F66][F67]. `[fornecedor]` Todos vendem a alternativa oficial. Não encontrei dado independente de taxa de banimento por tipo de conexão.
- **Relatos**: conta banida e estorno recusado (Waspeed) [F57]; número retido por meses (Octadesk) [F58]; banimento do número principal atribuído à Meta e cobrança retomada (ChatGuru) [F56]. `[usuário]`
- **Custo de modelos e janela de 24 horas**: ver 2.11. `[inferência]` Para o dono de PME, a regra "dentro de 24 horas é grátis, fora é pago por mensagem e por categoria" é difícil de prever na fatura e difícil de explicar ao vendedor.
- **Maioria ainda fora da API oficial**: 57% dos times de vendas sem plataforma baseada na API oficial (RD Station) [F47]. `[confirmado][fornecedor]`

## 4. LGPD

- O número de telefone pessoal é dado pessoal, segundo o guia do consumidor da ANPD [F68]. `[confirmado]`
- Comentário jurídico (Migalhas) e de fornecedores: quando o vendedor atende clientes por WhatsApp, a empresa é a controladora; celular perdido, roubado ou de ex-funcionário expõe dados; sincronizar a agenda de contatos é apontado como risco [F69][F66]. Opinião e `[fornecedor]`.
- **Não encontrei** sanção da ANPD contra pequena empresa por uso de WhatsApp pessoal por vendedores. Existe menção em fórum a uma condenação judicial de cerca de R$ 5 mil envolvendo celular de funcionária, que **não consegui verificar**. Artigos que falam em "autuações de PMEs em 2026" são de fornecedor [F90] e não foram confirmados em fonte oficial.
- Há incerteza sobre o alcance do regime simplificado para agentes de pequeno porte quando há dados sensíveis (exemplo de clínicas) [F70]. Opinião.
- `[inferência]` O risco real e imediato para a PME é menos a multa e mais a perda da carteira: o histórico e os contatos ficam no aparelho do vendedor. LGPD funciona como argumento de reforço, e não como dor principal. Não usar "multa da ANPD" como argumento de venda sem caso verificado.

## 5. Motivos de cancelamento em CRM para PMEs

- Não localizei estudo com amostra sobre motivos de cancelamento específico de CRM para PMEs. O que existe:
  - G2 2026 (motivos de troca, não de cancelamento puro): funcionalidade, facilidade de uso, preço [F41].
  - Capterra: ineficiência, falta de funcionalidade, dificuldade de uso [F38].
  - SaaStr (opinião de investidor): produtos para PMEs perdem na ordem de 3% dos clientes por mês "quase independentemente do que se faça", e PMEs revisam cada despesa mensal [F86]. Opinião, sem amostra.
  - Databox: quase 80% dos respondentes (empresas de software) acham que outros fatores pesam mais que o preço no cancelamento [F87]. Visão de quem vende, não de quem cancela; amostra não vista.
- `[inferência]` O cancelamento em PME parece seguir a sequência: implantação incompleta, vendedores não usam, dono não vê valor, a fatura passa a ser questionada. Preço aparece como motivo declarado, mas costuma ser a consequência da falta de uso.

---

## 6. Necessidades não declaradas (o trabalho feito fora do CRM)

| Comportamento | Evidência | Etiqueta | O que revela `[inferência]` |
|---|---|---|---|
| **Planilha paralela** | RD Station: gestão de vendas por planilha subiu de 25% (2023) para 40% (2024), enquanto CRM ficou em 42% (contra 44%) [F44]; planilhas e "cada vendedor com seu jeito" somam 59% das empresas na gestão das informações de conversas [F47]. Zoho com SMB Group, 2023: entre pequenas empresas dos EUA sem CRM, 39% usam combinação de planilhas, e-mail e ferramentas pessoais [F39]. Act!: 39% dos donos de PMEs usam planilhas para dados de clientes [F40]. Gong: mais de 60% preveem em planilha (sem amostra) [F75]. | `[confirmado][fornecedor]`; Zoho e Act! por fonte secundária | O usuário quer ver tudo numa tela só, editar em massa, criar coluna sem pedir a ninguém e não esperar carregar. A planilha vence em velocidade e controle. |
| **WhatsApp pessoal do vendedor** | Agendor: "super comum" representantes usarem o mesmo número para tudo; sem histórico quando o vendedor sai [F51][F93]. RD Station: 78% usam WhatsApp diariamente em vendas, só 28% integram a um CRM [F46][F47]. | `[fornecedor]` | O vendedor quer responder onde o cliente está, no celular, sem trocar de aplicativo. A carteira é percebida como dele, não da empresa. |
| **Caderno, anotações e memória** | **Não encontrei nenhuma fonte com dado** sobre uso de caderno ou anotações em papel. | só anedótica | `[não verificado, conhecimento do modelo até 2026]` É relato comum em PMEs brasileiras (balcão, visita externa), mas não há medição. Tratar como hipótese a validar em entrevistas. |
| **Dado inventado para cumprir tabela** | Validity 2025: 37% relatam funcionários fabricando dados [F23][F24]. | `[confirmado][fornecedor]` | Campo obrigatório sem valor para quem preenche gera dado falso, que é pior que dado ausente. |
| **Registro mínimo por receio de vigilância** | CBS News, DevRev [F88][F89]. | opinião | O vendedor precisa de uma ferramenta que trabalhe para ele antes de trabalhar para o gestor. |
| **"Ferramentas-sombra"** | RevOps Co-op 2023: má higiene de dados atribuída ao uso de ferramentas genéricas não conectadas ao CRM [F76]. | `[confirmado]` (amostra não vista) | Cada ferramenta paralela é um pedido de funcionalidade não atendido. |

Necessidades implícitas que saem daí `[inferência]`:

1. Não digitar o que já foi dito na conversa.
2. Trabalhar dentro do WhatsApp, e não ao lado dele.
3. Visão de lista editável com a velocidade de uma planilha.
4. Saber qual é a próxima ação sem montar relatório.
5. Fatura previsível, que não puna o crescimento da base.
6. Continuidade da carteira quando o vendedor sai, sem depender do aparelho dele.
7. Funcionar no primeiro dia, sem consultor.

---

## 7. Tarefas que poderiam ser eliminadas

Minha busca sobre o que as ferramentas líderes já capturam sozinhas rendeu pouco material primário (só blogs de fornecedores). Por isso a tabela separa o que foi encontrado do que vem de memória.

| Tarefa manual hoje | O que já existe | Fonte e etiqueta |
|---|---|---|
| Registrar e-mails enviados e recebidos | Captura automática cria o registro de atividade sem ação do vendedor; Einstein Activity Capture (Salesforce) sincroniza e-mail e agenda | [F85][F82][F83] `[fornecedor]` |
| Registrar reuniões | Sincronização de agenda; anotador que transcreve reuniões (Affinity) | [F84] `[fornecedor]` |
| Criar contato novo | Criação e enriquecimento automáticos de contatos a partir de e-mail e agenda (Affinity) | [F84] `[fornecedor]` |
| Registrar ligações | Registro automático de chamadas feitas pela ferramenta de vendas | [F85] `[fornecedor]` |
| Preencher campos do negócio após a conversa | Tendência de 2026: sair de "registrar atividade" para "extrair informação da conversa"; risco apontado de atualizações inventadas pela IA sem aprovação humana | [F85] `[fornecedor]` |
| Pesquisar o cliente antes do contato; redigir e-mail | Agentes de IA; vendedores esperam reduzir 34% e 36% desse tempo | [F11] `[confirmado][fornecedor]` (expectativa) |
| Resumo de chamada, pontuação de lead, previsão | HubSpot (Breeze), Salesforce (Agentforce), Pipedrive, Attio, Gong | `[não verificado, conhecimento do modelo até 2026]`: a busca não trouxe páginas primárias desses recursos |

Limites conhecidos das líderes (oportunidade):

- No Einstein Activity Capture os dados capturados historicamente ficam fora dos relatórios, painéis e automações padrão; o recurso de relatório Activity 360 teria retirada prevista para meados de 2026 [F82][F83]. `[fornecedor]` (concorrentes da Salesforce nesse nicho); conferir na documentação oficial.
- Offline no celular é limitado e pago à parte na Salesforce [F79].
- A captura automática das líderes é centrada em e-mail e agenda. `[inferência]` No Brasil a conversa de venda está no WhatsApp, onde nenhuma das fontes encontradas descreve captura automática equivalente e estruturada. Esse é o espaço mais claro.

Tarefas candidatas a eliminação num produto para PME brasileira `[inferência]`:

1. Criar contato e negócio a partir da primeira mensagem de WhatsApp.
2. Registrar a conversa e resumir o que foi combinado.
3. Preencher valor, produto e etapa do funil a partir da conversa, com confirmação humana (para evitar o dado inventado).
4. Criar o lembrete de retorno quando o cliente diz "me chama semana que vem".
5. Unificar duplicados pelo telefone normalizado.
6. Avisar o gestor de conversa parada, sem relatório.
7. Avisar antes de a janela de 24 horas fechar, e mostrar o custo antes de enviar um modelo pago.

---

## Fontes

Todas acessadas via resultado de busca em 2026-12-13; páginas não abertas diretamente (ver aviso de método).

**Taxas de fracasso e causas**
- F1. CustomerThink, entrevista com Ed Thompson (Gartner), "The Reports of CRM Failure Are Highly Exaggerated" (2004, segundo o buscador). https://customerthink.com/reports_crm_failure_highly_exaggerated/
- F2. VentureBeat, "70 percent of CRM installs fail and other crap stats you should ignore". https://venturebeat.com/business/70-percent-of-crm-installs-fail-and-other-crap-stats-you-should-ignore
- F3. Forrester, "How To Risk-Proof Your Culture For CRM", 2009 (relatório pago; só resumo). https://www.forrester.com/report/How-To-RiskProof-Your-Culture-For-CRM/RES48381
- F4. DestinationCRM, coluna de William Band, "Risk-Proofing Your CRM Initiative", 2009. https://www.destinationcrm.com/Articles/Columns-Departments/The-Tipping-Point/Risk-Proofing-Your-CRM-Initiative-52945.aspx
- F5. Forrester, blog, "'People Problems' Stymie CRM Initiatives", 2013. https://www.forrester.com/blogs/13-12-03-people_problems_stymie_crm_initiatives
- F6. Forrester, blog, "CRM Success Requires Focus On People, Not Only Technology", 2016. https://www.forrester.com/blogs/16-02-18-crm_success_requires_focus_on_people_not_only_technology
- F7. Johnny Grow, "The CRM Software Failure Rate is 55%". https://johnnygrow.com/?p=7251
- F21. Nucleus Research, "CRM returns $3.10 per dollar spent", 2023. https://nucleusresearch.com/research/single/crm-returns-3-10-per-dollar-spent/
- F22. Nucleus Research, "CRM pays back $8.71 for every dollar spent", 2014. https://nucleusresearch.com/?p=24649

**Tempo de vendedores e sobrecarga**
- F8. Salesforce, State of Sales, 5ª edição, 2023. https://www.salesforce.com/news/stories/sales-research-2023/
- F9. Salesforce, estatísticas de IA em vendas (State of Sales, 6ª edição), 2024. https://www.salesforce.com/eu/news/stories/sales-ai-statistics-2024/
- F10. Salesforce, State of Sales, 7ª edição, 2026 (PDF). https://www.salesforce.com/en-us/wp-content/uploads/sites/4/documents/reports/sales/salesforce-state-of-sales-report-2026.pdf
- F11. Salesforce, anúncio do State of Sales 2026. https://www.salesforce.com/news/stories/state-of-sales-report-announcement-2026/
- F12. HubSpot, "Manual Data Entry Is Sales' Chief CRM Complaint" (State of Inbound 2014-2015). https://blog.hubspot.com/sales/manual-data-entry-is-salespeoples-chief-crm-complaint
- F13. HubSpot, 2024 Sales Trends Report (PDF). https://www.hubspot.com/hubfs/HubSpots%202024%20Sales%20Trends%20Report.pdf
- F14. Introhive, "3 things better than entering CRM data". https://www.introhive.com/news/3-things-better-than-entering-crm-data
- F15. HubSpot, "Why your sales reps hate CRM software". https://blog.hubspot.com/sales/why-your-sales-reps-hate-crm-software
- F16. Nutshell, "9 Reasons Why Sales Reps Quit Their CRMs". https://www.nutshell.com/blog/reasons-why-sales-reps-quit-their-crms
- F17. Gartner, comunicado, 2/11/2023 (77% dos vendedores). https://www.gartner.com/en/newsroom/press-releases/2023-11-02-gartner-survey-finds-77-percent-of-sellers-struggle-to-complete-their-assigned-tasks-efficiently
- F18. Gartner, comunicado, 16/9/2024 (Seller Skills Survey). https://www.gartner.com/en/newsroom/press-releases/2024-09-16-gartner-sales-survey-reveals-sellers-who-partner-with-ai-re-three-point-seven-times-more-likely-to-meet-quota
- F19. Gartner, comunicado, 18/12/2024. https://www.gartner.com/en/newsroom/press-releases/2024-12-18-gartner-survey-reveals-only-eleven-percent-of-sales-organizations-are-able-to-drive-commercial-success-while-executing-a-transformation
- F71. Pipedrive, "The Modern Salesperson Is Becoming a Data-Entry Clerk", 2026. https://www.pipedrive.com/en/newsroom/the-modern-salesperson-is-becoming-a-data-entry-clerk
- F72. Demand Gen Report, entrevista sobre o relatório "The Hidden Cost of Selling" (Pipedrive). https://demandgenreport.com/industry-news/feature/pipedrives-sean-evers-on-how-much-is-sales-admin-really-costing-you-the-demandgenreport-com-qa/54219/
- F88. CBS News, "Why sales reps hate CRM". https://www.cbsnews.com/news/why-sales-reps-hate-crm
- F89. DevRev, "Why sales reps hate their CRM". https://devrev.ai/blog/sales-reps-hate-crm

**Qualidade de dados, previsão e planilhas**
- F23. Validity, "The State of CRM Data Management in 2025". https://validity.com/resource-center/the-state-of-crm-data-management-in-2025
- F24. MediaPost, "CRM Data Drag", 2025. https://www.mediapost.com/publications/article/407342/crm-data-drag-systems-are-not-delivering-brands.html
- F25. Validity, "State of CRM Data Management 2022" (PDF). https://www.validity.com/wp-content/uploads/2021/04/State-of-CRM-Data-Management-2022.pdf
- F75. Gong, podcast Reveal, "The reality of sales forecasting". https://podcast.gong.io/public/76/Reveal%3A-The-Revenue-Intelligence-Podcast-05b3e1e1/a3ac85d1
- F76. RevOps Co-op, "2023 RevOps Trends Report". https://revopscoop.com/reports/2023-revops-trends-report
- F92. eWeek, sobre pesquisa da CSO Insights. https://www.eweek.com/de/enterprise-apps/sales-teams-bemoan-limitations-of-crm-in-providing-accurate-forecasting/
- F39. Small Business Trends, sobre pesquisa Zoho com SMB Group, 2023. https://smallbiztrends.com/2023/10/customer-relationship-management-survey-2023.html
- F40. Act!, blog. https://www.act.com/blog/moving-beyond-excel-or-notes-essential-tips-for-streamlining-smb-operations/

**Resposta a leads e follow-up**
- F26. Oldroyd, McElheran, Elkington, "The Short Life of Online Sales Leads", Harvard Business Review, 2011 (registro BYU). https://scholarsarchive.byu.edu/facpub/9711
- F27. Inc., coluna que cita o estudo. https://www.inc.com/geoffrey-james/inbound-marketing-how-to-make-it-more-effective.html
- F28. Ainora, "'80% of Sales Need 5 Follow-Ups': Where the Statistic Really Comes From", 2026. https://ainora.lt/blog/sales-follow-up-80-percent-5-contacts-study-2026
- F29. VentureBeat, "These incredible sales stats everyone cites are actually completely false". https://venturebeat.com/business/these-incredible-sales-stats-everyone-cites-are-actually-completely-false

**Troca de CRM, adoção e cancelamento**
- F38. Capterra, "CRM software buyer insight". https://www.capterra.com/resources/crm-software-buyer-insight
- F41. G2, "CRM Migration Report 2026: Why Teams Switch, Based on 12K+ Reviews", 4/12/2026. https://learn.g2.com/crm-migration
- F48. Insightly, comunicado, "Only 27% of teams fully utilize their CRM", 2025. https://www.insightly.com/blog/press-releases/ascend2-crm-research-report-2025/
- F49. MediaPost, "The Trials of CRM: Only a Third of B2B Teams Fully...", 2025. https://www.mediapost.com/publications/article/405978/the-trials-of-crm-only-a-third-of-b2b-teams-fully.html
- F86. SaaStr, "The Challenge With SMB SaaS". https://www.saastr.com/the-challenge-with-smb-saas-high-growth-can-only-mask-high-churn-for-just-so-long/
- F87. Databox, "How to reduce churn". https://databox.com/how-to-reduce-churn

**Preços**
- F30. Trustpilot, avaliações da HubSpot. https://uk.trustpilot.com/review/hubspot.com?page=6
- F31. G2, discussão sobre custos do HubSpot Marketing Hub. https://www.g2.com/discussions/how-do-you-manage-hubspot-marketing-hub-costs-as-contacts-and-feature-needs-grow
- F32. Salesforce, "Pricing update 2025". https://www.salesforce.com/news/stories/pricing-update-2025/
- F33. CIO, "Salesforce implements a 6% price increase while mandating AI bundle adoption", 2025. https://www.cio.com/article/4008898/salesforce-implements-a-6-price-increase-while-mandating-ai-bundle-adoption.html
- F34. Salesforce Ben, "Salesforce announces 6% pricing increase and unlimited Agentforce licenses". https://www.salesforceben.com/salesforce-announces-6-pricing-increase-and-unlimited-agentforce-licenses/
- F35. HubSpot, "HubSpot's Customer Agent and Prospecting Agent: Now you pay when the task is complete". https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete
- F36. HubSpot, relações com investidores, maio de 2025. https://ir.hubspot.com/node/14426/pdf
- F37. HubSpot, base de conhecimento, "Understand HubSpot credits and billing". https://knowledge.hubspot.com/account-management/understand-hubspot-credits-and-billing
- F77. LowCode Agency, custo total de Salesforce para PMEs. https://www.lowcode.agency/blog/salesforce-total-cost-implementation-smbs
- F78. Folio3, "Salesforce Implementation Cost Breakdown [2026]". https://crm.folio3.com/blog/?p=19519

**Mobile e captura automática**
- F79. Salesforce, "Mobile App Plus / offline access". https://www.salesforce.com/news/stories/mobile-app-plus-offline-access/
- F20. App Store, página do aplicativo Salesforce Field Service (avaliação de usuário). https://apps.apple.com/au/app/id1163307568
- F80. Salesforce Developers, problemas conhecidos de carregamento no aplicativo móvel. https://developer.salesforce.com/docs/atlas.en-us.pages.meta/pages/vf_dev_best_practices_known_issues_loading.htm
- F81. LowCode Agency, "Pipedrive mobile app performance issues". https://www.lowcode.agency/blog/pipedrive-mobile-app-performance-issues
- F82. Revenue Grid, "Einstein Activity Capture". https://revenuegrid.com/blog/einstein-activity-capture/
- F83. Cirrus Insight, "Einstein Activity Capture". https://www.cirrusinsight.com/blog/einstein-activity-capture
- F84. Affinity, "Best CRM for automatic email and meeting capture". https://www.affinity.co/blog/best-crm-automatic-email-meeting-capture
- F85. Apollo, "How to Automatically Log Emails and Calls From Your Sales Tool Into Your CRM". https://apollo.io/insights/how-to-automatically-log-emails-and-calls-from-the-sales-tool-into-my-crm

**Atendimento fragmentado**
- F73. Salesforce Austrália, blog sobre o State of the Connected Customer. https://www.salesforce.com/au/blog/how-personalisation-transforms-customer-experience/
- F74. Salesforce, State of the Connected Customer, 4ª edição (cópia em PDF hospedada pela Verizon). https://www.verizon.com/business/r3s0u4c3s/vps/product/salesforce-state-of-the-connected-customer-4th-ed.pdf

**Brasil: adoção de CRM e WhatsApp**
- F42. RD Station, "Panorama de Vendas: 74% das empresas não bateram metas de Vendas em 2023". https://www.rdstation.com/blog/vendas/panorama-de-vendas
- F43. RD Station, Panorama 2024, maturidade comercial. https://www.rdstation.com/pesquisas/panoramas-rd-station/edicao-2024/vendas/maturidade-comercial/
- F44. RD Station, Panorama 2025, maturidade dos times. https://www.rdstation.com/pesquisas/panoramas-rd-station/edicao-2025/vendas/maturidade-times/
- F45. RD Station, Panorama 2026, maturidade operacional. https://www.rdstation.com/pesquisas/panoramas-rd-station/edicao-2026/vendas/maturidade-operacional/
- F46. RD Station, Panorama 2026, vendas conversacionais. https://www.rdstation.com/pesquisas/panoramas-rd-station/edicao-2026/conversas/vendas-conversacionais/
- F47. RD Station, blog, "Panorama de Atendimento ao Cliente 2026". https://www.rdstation.com/blog/conversacional/panorama-atendimento-cliente/
- F50. Diário do Comércio, sobre pesquisa Opinion Box. https://diariodocomercio.com.br/economia/whatsapp-79-dos-brasileiros-utilizam-app-para-se-comunicar-com-empresas/
- F51. Agendor, "WhatsApp no Brasil". https://www.agendor.com.br/blog/whatsapp-brasil/
- F93. Agendor, "Uso do WhatsApp nas empresas". https://www.agendor.com.br/blog/uso-whatsapp-empresas
- F59. ActiveCampaign, "Apenas 4 em cada 10 empresas brasileiras usam campanhas automatizadas de WhatsApp, aponta pesquisa". https://www.activecampaign.com/br/blog/apenas-4-em-cada-10-empresas-brasileiras-usam-campanhas-automatizadas-de-whatsapp-aponta-pesquisa
- F52. Cetic.br, TIC Empresas 2025, resumo executivo (PDF). https://cetic.br/media/docs/publicacoes/2/pt-br/20260831091252/TIC_EMPRESAS_2025_PT_RE.pdf

**Brasil: Reclame Aqui e banimentos**
- F53. Reclame Aqui, perfil da RD Station (Resultados Digitais). https://www.reclameaqui.com.br/empresa/resultados-digitais/
- F54. Reclame Aqui, Kommo, falha ao conectar número oficial. https://www.reclameaqui.com.br/kommo_1411514/kommo-crm-suporte-ineficiente-e-falha-tecnica-persistente-ao-conectar-nume_2HXpakJ04GvLGsf2/
- F55. Reclame Aqui, Kommo, falhas reincidentes. https://www.reclameaqui.com.br/kommo_1411514/plataforma-kommo-com-falhas-reincidentes-prejudica-operacao-comercial-e-faturamento-da-gestaum-novo-protocolo-descaso-com-o-cliente-e-prejuizos-crescentes-a-gestaum-contabilidade_h-5pCg6aBZMM8CSY/
- F56. Reclame Aqui, ChatGuru. https://www.reclameaqui.com.br/chatguru/reclamacao-sobre-falha-na-plataforma-chatguru-e-seus-impactos_Wpm1B68H_IeO6vHo/
- F57. Reclame Aqui, Waspeed, conta banida. https://www.reclameaqui.com.br/waspeed/conta-banida-no-whatsapp-business-e-recusa-de-estorno-pelo-waspeed_APM1m5setXM6dMEE/
- F58. Reclame Aqui, Octadesk, número retido. https://www.reclameaqui.com.br/octadesk/numero-de-whatsapp-da-minha-clinica-esta-retido-ha-meses-e-a-octadesk-nao-resolve_16n1bbYoUdUUl1Ks/
- F91. Reclame Aqui, Huggy. https://www.reclameaqui.com.br/huggy/cobranca-indevida-e-nao-ativacao-do-whatsapp-business_aXdvBkCz5_tejhZs/
- F94. Reclame Aqui, Datacrazy. https://www.reclameaqui.com.br/crm-datacrazy/crm-datacrazy-propaganda-enganosa-falhas-e-descaso-no-atendimento-solicito-reembolso_pxMvEfPYIyUjcH6C/
- F60. Tecnoblog, "WhatsApp banido: reclamações sobre contas bloqueadas sobem 152%", setembro de 2026. https://tecnoblog.net/noticias/whatsapp-banido-reclamacoes-sobre-bloqueios-de-contas-sobem-152/

**WhatsApp: preços e API**
- F61. Meta, "Pricing on the WhatsApp Business Platform". https://developers.facebook.com/docs/whatsapp/pricing
- F62. SleekFlow, tabela de preços da API. https://help.sleekflow.io/en_US/whatsapp/pricing
- F63. Chatfuel, "WhatsApp Business API pricing". https://sdk.chatfuel.com/blog/whatsapp-business-api-pricing
- F64. Clint, "Riscos do WhatsApp não oficial 2026". https://clint.digital/blog/riscos-whatsapp-nao-oficial-2026
- F65. respond.io, "Official vs unofficial WhatsApp API". https://respond.io/pt/blog/official-vs-unofficial-whatsapp-api
- F66. Zenvia, "Banimento do WhatsApp Business". https://zenvia.com/blog/numero-banido-do-whatsapp/
- F67. Digisac, e-book "Guia definitivo anti-banimento". https://digisac.com.br/storage/files/e-book-guia-definitivo-anti-banimento-digisac.pdf

**LGPD**
- F68. ANPD, guia do consumidor "Como proteger seus dados pessoais". https://www.gov.br/anpd/pt-br/documentos-e-publicacoes/documentos-de-publicacoes/guia-do-consumidor_como-proteger-seus-dados-pessoais-final.pdf
- F69. Migalhas, "Vendas por WhatsApp no contexto da LGPD". https://www.migalhas.com.br/depeso/411038/vendas-por-whatsapp-no-contexto-da-lgpd
- F70. Congresso em Foco, "A LGPD chegou ao WhatsApp da clínica e a orientação ainda não". https://www.congressoemfoco.com.br/artigo/132152/a-lgpd-chegou-ao-whatsapp-da-clinica-e-a-orientacao-ainda-nao
- F90. SocialHub, "ANPD Autuação 2026" (fornecedor, não confirmado). https://www.socialhub.pro/blog/anpd-autuacao-2026-pme-whatsapp-riscos-multas/

Observação: as fontes estão agrupadas por tema, por isso a numeração não aparece em ordem. Total: 94 fontes (F1 a F94).

---

## Limitações desta pesquisa

1. **Nenhuma página foi aberta.** A leitura direta falhou por bloqueio de rede do ambiente. Todos os números vêm de resumos do buscador, que podem truncar, misturar edições ou errar a atribuição. Para liberar a verificação, os domínios das fontes (por exemplo `customerthink.com`, `www.salesforce.com`, `blog.hubspot.com`, `validity.com`, `learn.g2.com`, `cetic.br`, `www.rdstation.com`) precisam ser permitidos nas configurações de rede da sessão.
2. **Reddit não foi pesquisado.** O domínio é inacessível ao buscador. Não há neste documento nenhum relato de r/sales ou r/CRM; o tema "CRM como vigilância do gestor" vem de artigos de opinião, não de fóruns.
3. **G2 e Capterra**: não li avaliações individuais; usei o relatório agregado do G2 e um artigo da Capterra. Os percentuais de integração, automação e relatórios no relatório do G2 não apareceram nos trechos.
4. **Viés de fornecedor.** Quase toda pesquisa com amostra sobre tempo de vendedor, qualidade de dados e WhatsApp é de empresa que vende a solução (Salesforce, HubSpot, Pipedrive, Validity, Insightly, RD Station, Agendor). Fontes independentes encontradas: Gartner, Forrester, Nucleus Research, Cetic.br, HBR, ANPD, Meta (documentação).
5. **Brasil tem menos dado que os EUA.** Não achei: taxa de abandono de CRM em PMEs brasileiras; medição de perda de histórico por saída de vendedor; taxa de banimento por tipo de API; sanção da ANPD a PME por WhatsApp; qualquer dado sobre caderno ou anotação em papel.
6. **Reclame Aqui** é amostra de quem reclama, não de clientes. Só achei reclamações de RD Station, Kommo, ChatGuru, Waspeed, Octadesk, Huggy e Datacrazy [F94]; nada sobre Agendor, PipeRun, Ploomes ou Pipedrive. Ausência de resultado não significa ausência de reclamações.
7. **Números com inconsistência conhecida**: Gartner 2024 (50% contra 70%); Insightly 2025 (27% contra 34%); Opinion Box 2025 (79% contra 82%); valores do WhatsApp para o Brasil; TIC Empresas 2025 (correspondência dos valores com os portes presumida).
8. **Datas a conferir**: o ano da mudança de preço dos agentes da HubSpot (14 de abril) foi inferido; a entrevista de Ed Thompson é dada como de 2004 pelo buscador.
9. **Dores com evidência fraca** (follow-up, consultoria, automações, mobile) pedem pesquisa primária: de 8 a 12 entrevistas com donos de PMEs e vendedores brasileiros renderiam mais do que novas buscas.
10. Preços e regras de terceiros (Meta, Salesforce, HubSpot) mudam com frequência; tudo aqui reflete o que o buscador devolveu em 2026-12-13.
