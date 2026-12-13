# ADR-003 · IA com custo previsível e a pessoa no controle

- **Situação:** aceita (13/12/2026)
- **Contexto:** a pesquisa mostrou que a IA virou cobrança por consumo em quase todos os CRMs, e que custo imprevisível é dor com evidência forte. Mostrou também que agentes autônomos ainda falham em tarefas de várias etapas (cerca de 35% de sucesso no benchmark CRMArena-Pro).
- **Decisão:**
  1. IA assistiva (resumo, rascunho, sugestão) embutida no plano, sem medidor para o cliente.
  2. Toda saída da IA é uma proposta. Enviar mensagem, alterar valor, excluir ou cobrar exige confirmação de uma pessoa.
  3. Regras determinísticas primeiro; a IA entra para redigir e extrair, não para decidir.
  4. A IA só enxerga o que o usuário que a acionou pode ver, e sempre de uma única empresa.
  5. Texto de clientes (mensagens, formulários) é tratado como dado, nunca como instrução.
  6. Custo medido por empresa internamente, com teto e pausa automática.
  7. Recursos autônomos de alto consumo, se existirem, terão uma única unidade de cobrança compreensível (por conversa resolvida, por registro), nunca por token.
- **Consequências:** precisamos de uma tabela de uso de IA por empresa antes de ampliar os recursos. Resposta gerada sem registro que a sustente deve vir marcada como sugestão.
