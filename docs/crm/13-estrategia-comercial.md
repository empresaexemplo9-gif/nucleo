# 13 · Estratégia comercial

**Tudo neste documento é proposta.** Nenhum número de receita, custo ou cancelamento vem de dados reais do negócio, que esta sessão não tem. As premissas estão declaradas e precisam ser substituídas pelos números da DRAP.

## Público e modelo

- **Cliente ideal:** empresa de serviço com 3 a 30 pessoas, que atende pelo WhatsApp e tem um processo do segmento para controlar (agenda, ordem de serviço, contrato, mensalidade).
- **Canal:** venda consultiva com implantação pela DRAP (modelo atual: o superadmin instala os módulos). O whitelabel abre um segundo canal: parceiros que revendem com a própria marca.
- **Segmentos por onde começar:** os que já têm pacote pronto e concorrente vertical com funil fraco. A escolha entre eles deve seguir a carteira atual da DRAP, não esta pesquisa.

## Proposta de planos

A referência de mercado é R$ 55 a R$ 130 por usuário/mês em CRM horizontal brasileiro, com WhatsApp cobrado à parte (cerca de R$ 100 por usuário). Valores indicativos, não conferidos nas páginas oficiais.

| Plano | Para quem | Inclui | Faixa sugerida |
|---|---|---|---|
| Essencial | até 3 usuários | CRM, 1 funil, propostas, 1 pacote de segmento | a definir, na faixa de entrada do mercado |
| Profissional | equipes | tudo do Essencial, WhatsApp oficial, automações, contratos com assinatura, metas | a definir, acima do horizontal e abaixo de "CRM + chat" somados |
| Parceiro (whitelabel) | revendas | marca e domínio próprios, várias empresas | por empresa ativa |

Princípios de preço, derivados da pesquisa:

1. **Em reais, sem degraus escondidos.**
2. **WhatsApp oficial incluído no plano;** o custo das mensagens da Meta é repassado sem margem e mostrado antes do envio.
3. **IA assistiva incluída,** sem créditos.
4. **Cancelamento simples e sem renovação automática silenciosa.** As queixas dominantes no Reclame Aqui contra concorrentes são de cobrança e cancelamento; fazer isso bem é diferencial barato.

## Estrutura do cálculo de economia por cliente

Preencher com números reais. As fórmulas são padrão.

| Variável | Fórmula | Premissa a substituir |
|---|---|---|
| Receita mensal por cliente (R) | usuários × preço por usuário | — |
| Custo de infraestrutura por cliente (I) | (hospedagem + banco + arquivos) ÷ clientes ativos | não estimado: preços de fornecedores não consultados nesta sessão |
| Custo de IA por cliente (A) | conversas com IA × custo médio por conversa | medir (tabela de uso por empresa, ADR-003) |
| Custo de WhatsApp | repassado ao cliente | não entra na margem |
| Custo de suporte e implantação (S) | horas × custo/hora ÷ meses de permanência | — |
| Margem bruta | (R − I − A − S) ÷ R | — |
| CAC | gasto de vendas e marketing ÷ clientes novos | — |
| Permanência média | 1 ÷ cancelamento mensal | — |
| LTV | R × margem bruta × permanência média | — |
| Payback | CAC ÷ (R × margem bruta) | — |
| Ponto de equilíbrio | custos fixos ÷ (R × margem bruta) | — |

Único dado externo sobre cancelamento encontrado: uma opinião de investidor de que produtos para PMEs perdem cerca de 3% dos clientes por mês. É opinião sem amostra; serve só como ordem de grandeza para um cenário pessimista.

## O que medir desde já

Sem instrumentação não há como calcular nada disso. Mínimo necessário (tarefa T-040): usuários ativos por semana por empresa, negócios criados, mensagens enviadas, uso de IA, e data do último acesso de cada empresa.

## Fora do escopo por enquanto

Internacionalização, marketplace de extensões e programa de parceiros formal. Dependem de API pública (T-030), multi-idioma e de o produto estar provado no Brasil.
