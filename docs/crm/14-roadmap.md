# 14 · Roadmap

Prioridades: **P0** bloqueadores, segurança e integridade · **P1** essenciais · **P2** alto impacto comercial · **P3** diferenciais · **P4** experimentos.

Método: P0 sempre primeiro. Dentro de cada nível, a ordem segue a pontuação de `05-estrategia-de-produto.md` (valor × vantagem × viabilidade × dados ÷ complexidade) e as dependências técnicas.

**A ordem das fases da missão foi alterada**, com justificativa:

- A fundação (testes, migrações, auditoria) vem antes de qualquer funcionalidade nova, porque o sistema já está em produção sem rede de segurança.
- "Meu dia" e "esquecidos" sobem para logo depois da fundação: atacam a dor com evidência mais forte e não dependem de nada novo.
- Marketing (e-mail, páginas de captura) desce: não há evidência de demanda no público-alvo, que vende pelo WhatsApp.
- Escala global fica por último: não há volume medido.

## Fase 0 — Diagnóstico e pesquisa ✅ concluída
Diagnóstico, pesquisa competitiva, dores, estratégia e este roadmap.

## Fase 1 — Integridade e fundação (em andamento)
Objetivo: nenhum defeito P0 aberto e uma rede de segurança para mudar o código.

| Entregue | Pendente |
|---|---|
| Isolamento entre empresas, cadastro, superadmin | T-001 limite de tentativas |
| Recuperação de senha, queda de sessão | T-003 exclusão de dados (LGPD) |
| Fuso horário, formulário público | T-004 registro de auditoria e lixeira |
| Repetição, aceite de rascunho, WhatsApp travado, CSV | T-005 migrações e banco de preview |
| Testes de unidade e de fumaça | T-006 teste de isolamento · T-010 esteira de CI |
| | T-014 aceite de proposta atômico · T-015 estoque |
| | T-016 anexos em armazenamento externo · T-017 agendador frequente |

## Fase 2 — O sistema trabalha para o vendedor
"Meu dia" (T-020), esquecidos (T-021), duplicados e mesclagem (T-012), importador completo (T-011), distribuição de leads e tempo de primeira resposta (T-022).

## Fase 3 — WhatsApp de verdade
Mídia (T-024), aviso de janela e custo (T-023), respostas rápidas e notas internas, resumo da conversa por IA (T-031).

## Fase 4 — Segmentos
Agendamento online (T-025), cobrança por Pix e boleto (T-026), agenda com duração (T-027), app instalável (T-028).

## Fase 5 — Automação e integrações
Histórico de execução e simulação (T-033), API pública e webhooks (T-030), sincronização de agenda, editor visual.

## Fase 6 — Inteligência
Rascunho a partir da conversa (T-032), resumo semanal do gestor, automação por descrição, assistente construtor.

## Fase 7 — Relatórios e gestão
Custo da oportunidade perdida, relatórios por pergunta, construtor simples, comissões, previsão.

## Fase 8 — Escala e corporativo
Verificação em duas etapas, SSO, permissões por campo, testes de carga, réplicas. Só com demanda comprovada.

## Em todas as fases
Testes, acessibilidade, documentação e revisão de segurança acompanham cada entrega. Critérios em `19-ferramentas.md`.

## Prazos
Não há prazos neste roadmap. Estimar prazos exige saber o tamanho da equipe e a dedicação, que não foram informados. O esforço relativo de cada tarefa está em `15-backlog.md`.
