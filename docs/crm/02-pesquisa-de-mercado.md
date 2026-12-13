# 02 · Pesquisa de mercado (síntese)

Data da consulta: 13/12/2026. Quatro pesquisas independentes, com cerca de 165 buscas e mais de 400 endereços citados. Os relatórios completos, com fontes numeradas, estão em `pesquisas/`.

## Limite importante desta pesquisa

**Nenhuma página de fornecedor foi aberta diretamente.** A rede deste ambiente bloqueia os domínios dos fornecedores, então tudo vem de trechos e resumos de busca. Consequências:

- Preços são indicativos. Vários divergem entre fontes e **nenhum deve ir para material comercial sem conferência na página oficial**.
- As notas das matrizes são inferência. Parte delas vem de conhecimento do modelo, não verificado, e está marcada nos arquivos de origem.
- Nenhum produto concorrente foi aberto ou testado.

## Achados principais

### 1. Existe um espaço vazio no mercado brasileiro
Ninguém soma funil forte, WhatsApp forte e recursos verticais (agenda, ordem de serviço, cobrança). CRMs horizontais (RD Station, Agendor, Moskit, Ploomes, PipeRun) têm funil e não têm vertical. Verticais (Auvo, iClinic, Trinks, Tecnofit, Astrea) têm agenda ou OS e funil fraco. Ferramentas de WhatsApp (Kommo, Huggy, Blip, Zenvia) têm canal e não têm vertical. [inferência a partir da matriz de 34 produtos em `pesquisas/brasil-e-atendimento.md`]

### 2. WhatsApp oficial é quase sempre cobrado à parte
RD Station usa um produto separado com carteira de créditos; o chat do Agendor custa R$ 312 por mês com 3 usuários; Freshdesk só inclui no plano Omni; Intercom cobra por conversa. Nos CRMs globais, WhatsApp nativo é raro fora do Kommo. [fornecedor e terceiros]

### 3. Conexão não oficial de WhatsApp é risco real
As reclamações de bloqueio e banimento de contas no Reclame Aqui subiram 152% entre janeiro e agosto de 2026 frente a 2025 (9.978 registros). [confirmado em imprensa especializada] Isso valida a decisão de usar só a API oficial (ADR-004).

### 4. IA virou cobrança por consumo, e o custo ficou imprevisível
Salesforce (créditos por ação), HubSpot (US$ 0,50 por conversa resolvida), Fin (US$ 0,99 por resultado), além de créditos em monday, Attio, Close, Kommo, Notion, Zapier e Make. O Kommo subiu o plano de entrada de US$ 15 para US$ 25 e tirou o agente de IA desse plano em 2026. [confirmado em trechos de páginas oficiais]

### 5. Agente autônomo ainda falha em tarefas longas
No benchmark acadêmico CRMArena-Pro, os melhores modelos ficam perto de 58% em tarefas de um turno e 35% em várias etapas (estudo de maio de 2025). O que funciona em produção: atendimento com base de conhecimento e passagem para humano, resumo e rascunho com a pessoa no controle, e criação por linguagem natural que gera um artefato editável. [confirmado; números de resolução de 70% a 76% são de fornecedor]

### 6. As dores com evidência forte são quatro
Complexidade, baixa adesão dos vendedores, preenchimento manual e preço imprevisível. No G2 (dezembro de 2026, 12.343 avaliações), os motivos de troca são funcionalidade (30,9%), facilidade de uso (26,7%) e preço (14,6%). **Não existe taxa atual e medida de "fracasso de CRM"**: os números que circulam são reciclados de pesquisas antigas sem fonte primária. Detalhes em `04-dores-do-mercado.md`.

### 7. No Brasil, a planilha está ganhando do CRM
Segundo a RD Station, a gestão de vendas por planilha subiu de 25% para 40%, e só 28% dos times integram WhatsApp ao CRM. [fornecedor] O vendedor quer responder onde o cliente está, sem trocar de aplicativo.

### 8. Exigências brasileiras que os globais não atendem bem
- Pagamentos da HubSpot não estão disponíveis no Brasil. [confirmado na base de conhecimento do fornecedor]
- NFS-e de padrão nacional é obrigatória para municípios desde 01/01/2026; nenhum global pesquisado apareceu com emissão nativa. [inferência por ausência de evidência]
- Globais de atendimento publicam preço em dólar.
- No Reclame Aqui, as queixas dominantes contra fornecedores brasileiros são cobrança indevida, cancelamento difícil e renovação automática, mais do que falhas de produto.

### 9. Todos os CRMs de código aberto pesquisados são copyleft
Twenty, SuiteCRM, EspoCRM e Frappe CRM usam AGPLv3; ERPNext usa GPLv3. Só ideias podem ser aproveitadas, nunca código. [confirmado para o Twenty no arquivo de licença; demais por busca]

## Faixas de preço no Brasil (indicativas)

| Categoria | Entrada paga | Observação |
|---|---|---|
| CRM horizontal brasileiro | R$ 55 a R$ 130 por usuário/mês | RD Station CRM R$ 65,70; Agendor R$ 59; Moskit R$ 89 |
| WhatsApp compartilhado à parte | cerca de R$ 100 por usuário/mês | referência única (Agendor Chat) |
| Verticais | R$ 40 a R$ 250 por mês no menor porte | por plano ou por profissional |
| Atendimento global | US$ 19 a US$ 29 por agente/mês | IA e WhatsApp por uso |

## O que não foi pesquisado

Reddit (busca falhou), LGPD em profundidade, preços de 10 produtos brasileiros sem página pública recuperada (Auvo, Field Control, Jetimob, Feegow, Tecnofit, Octadesk, Blip, Digisac, Ramper, Meetime), modelo de metadados da Salesforce, e testes práticos de qualquer concorrente.
