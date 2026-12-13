# 04 · Dores do mercado e como respondemos

Evidências completas, com fontes, em `pesquisas/dores-do-mercado.md`. A coluna "Evidência" resume a força encontrada na pesquisa: forte, moderada, fraca ou só anedótica.

## Antes de usar qualquer número

- Não existe taxa atual e medida de "fracasso de CRM". Os "55%" vêm de uma pesquisa antiga sobre "não atendeu às expectativas", nunca repetida.
- "80% das vendas exigem 5 follow-ups" e "79% dos dados nunca entram no CRM" não têm fonte primária rastreável. **Não usar em material comercial.**
- Quase todas as pesquisas com amostra são de fornecedores.

## As 16 dores

Complexidade (do desenvolvimento): P = pequena (dias), M = média (semanas), G = grande (meses). Custo é só de desenvolvimento, sem serviços de terceiros.

| # | Dor | Evidência | Causa provável | Solução de produto | Solução técnica | Métrica de sucesso | Prior. | Compl. |
|---|---|---|---|---|---|---|---|---|
| 1 | Complexidade excessiva | forte | Produto feito para o gestor, com tudo ligado desde o primeiro dia | Pacote por segmento já configurado; recursos avançados aparecem sob demanda | Módulos e funções por plano (já existe); telas com divulgação progressiva | Tempo até o primeiro negócio criado | P1 | M |
| 2 | Implantação difícil | moderada | Configuração manual e migração de dados | Implantação pela DRAP com modelo do segmento; importador com mapeamento de colunas | Importador de contatos, empresas e negócios com prévia e desfazer | Dias entre contrato e primeiro uso real | P1 | M |
| 3 | Baixa adesão dos vendedores | forte | A ferramenta trabalha para o gestor, não para o vendedor | "Meu dia": lista do que fazer agora, pronta, sem relatório | Consulta por usuário de atividades, negócios parados e conversas sem resposta | Usuários ativos por semana ÷ usuários pagos | P1 | M |
| 4 | Preenchimento manual | forte | O dado já foi dito na conversa e precisa ser redigitado | Rascunho de contato, negócio e lembrete a partir da conversa do WhatsApp, com confirmação | IA lê a conversa e propõe campos; a pessoa aprova (nunca grava sozinha) | Campos preenchidos por sugestão aceita | P2 | G |
| 5 | Dados desatualizados | moderada | Ninguém é avisado quando o dado envelhece | Alerta de negócio parado (já existe) e de cadastro incompleto | Indicador de qualidade por registro | % de negócios abertos sem atividade em 14 dias | P2 | P |
| 6 | Falta de integração | moderada | Cada ferramenta guarda um pedaço | API pública e webhooks; integrações prontas de pagamento e agenda | API REST com chaves por empresa; fila de webhooks com retentativa | Integrações ativas por empresa | P1 | G |
| 7 | Atendimento fragmentado | moderada | WhatsApp pessoal de cada vendedor | Número único da empresa, com histórico na ficha (já existe) e mídia | Receber e enviar imagens e documentos pela API oficial | % de conversas ligadas a um contato | P1 | M |
| 8 | Perda de oportunidades | moderada | Lead novo sem dono nem prazo de resposta | Distribuição automática e alerta de tempo de primeira resposta | Regra de rodízio por funil; relógio de SLA | Tempo médio de primeira resposta | P1 | M |
| 9 | Falta de follow-up | fraca | Depende da memória do vendedor | Próxima atividade obrigatória ao mover de etapa; lembrete quando o cliente diz "me chama depois" | Regra por etapa (checklist já existe); sugestão por IA | % de negócios abertos com próxima atividade | P2 | P |
| 10 | Relatórios difíceis | fraca a moderada | Construtor genérico exige saber modelar | Relatórios prontos por pergunta; depois um construtor simples | Consultas agregadas no banco, com filtros salvos | Relatórios abertos por gestor por semana | P2 | G |
| 11 | Preços imprevisíveis | forte | Créditos, complementos e degraus de plano | Preço em reais, WhatsApp oficial incluído, IA assistiva sem medidor | Medição de custo por empresa com teto e pausa | Reclamações de cobrança por 100 clientes | P1 | M |
| 12 | Dependência de consultoria | fraca | Personalização exige especialista | Pacotes por segmento e "atualizar do modelo" (já existe) | Catálogo de modelos versionado | Horas de implantação por cliente | P3 | P |
| 13 | Automações difíceis | fraca | Editor técnico e sem visibilidade do que rodou | Modelos prontos, histórico de execução, teste sem efeito externo | Registro de execução por passo; modo de simulação | Automações ativas por empresa; falhas vistas | P2 | G |
| 14 | Mobile ruim | fraca a anedótica | Tela pensada para computador | App instalável com as 5 tarefas do dia a dia e uso sem internet para técnicos | PWA, fila local de ações | % de sessões no celular; tarefas concluídas no celular | P2 | G |
| 15 | Dados duplicados | moderada | Mesmo cliente entra por vários canais | Aviso ao cadastrar e mesclagem assistida | Chave de telefone normalizado e e-mail; tela de mesclagem | Duplicados por 1.000 contatos | P1 | M |
| 16 | Falta de inteligência operacional | moderada | O sistema guarda, mas não aponta | Resumo semanal: o que mudou, o que travou, o que fazer | Regras determinísticas primeiro; IA só para redigir | Gestores que abrem o resumo | P3 | M |

## Como validar com usuários

Nenhuma dessas soluções foi validada com clientes reais. Para cada entrega:

1. Medir antes e depois a métrica da tabela (exige instrumentar o uso, tarefa T-040).
2. Cinco entrevistas curtas com clientes do segmento, observando a tarefa ser feita.
3. Manter a mudança só se a métrica melhorar.

## Dores específicas do WhatsApp no Brasil

- Banimento de número em conexões não oficiais (alta de 152% nas reclamações em 2026).
- Custo por mensagem fora da janela de 24 horas, difícil de prever. Resposta: avisar antes de a janela fechar e mostrar o custo antes do envio de um modelo pago (T-023).
- O histórico fica no aparelho do vendedor e vai embora com ele. Resposta: número da empresa e histórico na ficha (já existe).

## Necessidades que os usuários não pedem, mas mostram

1. Não digitar o que já foi dito na conversa.
2. Trabalhar dentro do WhatsApp, e não ao lado dele.
3. Lista editável com a velocidade de uma planilha.
4. Saber a próxima ação sem montar relatório.
5. Fatura previsível.
6. Continuidade da carteira quando o vendedor sai.
7. Funcionar no primeiro dia, sem consultor.

## Tarefas que podem ser eliminadas

1. Criar contato a partir da primeira mensagem de WhatsApp (**já existe**).
2. Unificar duplicados pelo telefone normalizado (T-012).
3. Registrar e resumir a conversa (T-031).
4. Preencher valor, produto e etapa a partir da conversa, com confirmação (T-032).
5. Criar o lembrete quando o cliente diz "me chama semana que vem" (T-032).
6. Avisar o gestor de conversa parada, sem relatório (T-021).
