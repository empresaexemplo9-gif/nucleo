# 20 · Progresso

Registro do que foi feito e de como foi verificado. Mais recente primeiro.

## 13/12/2026 — Rodada 4: aceite atômico, estoque, barreira de deploy e "Meu dia"

**Implementado**

| Tarefa | Mudança | Como foi verificado |
|---|---|---|
| T-014 | Aceite de proposta em uma única transação (aceite, pedido, estoque, negócio ganho); contrato e avisos depois, sem desfazer o aceite | Navegador + banco: dois aceites simultâneos geraram um só pedido; proposta aceita, negócio ganho, estoque baixado |
| T-014 | Numeração de propostas, pedidos e contratos com trava por empresa | Coberto pelo teste simultâneo acima; **colisão de numeração entre propostas diferentes não testada** |
| T-014 | Rascunho: o link público mostra aviso em vez do botão de aceite | Navegador |
| T-015 | Estoque calculado pelo saldo que o pedido deve segurar; pedido travado na transação | Navegador + banco: 2 em estoque, pedido de 3 → −1; cancelar → 2; cancelar de novo → 2; reativar → −1; trocar status → −1 |
| T-015 | Venda acima do estoque não é recusada; a equipe recebe aviso de estoque negativo | Banco: aviso criado para o responsável e os gestores |
| T-010 | O build roda tipos, lint e testes antes de tocar no banco; falha mantém a versão anterior em produção | Build local completo; deploy de produção do commit `32b18d6` concluído na Vercel com as verificações no build |
| T-010 | Fluxo do GitHub Actions com as mesmas verificações | Execução do commit `32b18d6` concluída com sucesso |
| T-020, T-021 | Tela "Meu dia" (`/today`): atrasadas, clientes aguardando no WhatsApp, agenda de hoje, negócios parados, sem próximo passo, propostas sem resposta | Navegador: 3 itens corretos com os dados de demonstração; concluir atividade com um clique; sem rolagem horizontal a 390 px; teste de fumaça com 223 rotas, 0 problemas |

**Não testado:** o grupo "clientes aguardando resposta" e o de propostas sem resposta do "Meu dia" não tinham dados no banco de demonstração; falha simulada no meio do aceite (a transação garante por construção, mas não foi provocada); medição de tempo de resposta com 5.000 negócios.

**Decisão de produto tomada:** venda acima do estoque é aceita e avisada, não recusada, para não perder o aceite do cliente no link público. Reversível.

**Não mudou o banco.**

## 13/12/2026 — Rodada 3: integridade, testes e documentação

**Implementado**

| Mudança | Arquivos | Como foi verificado |
|---|---|---|
| Repetição: o próximo registro nasce sem "pago em", "conciliado", "repassado" e afins | `src/actions/modules.ts`, `src/lib/module-logic.ts` | Navegador + banco: lançamento 5/6 pago gerou o 6/6 com "pago em" vazio |
| Repetição: parcelas avançam ("5/6" → "6/6") e a última encerra a série | idem | Navegador + banco: concluir o 6/6 não gerou outro; teste de unidade |
| Repetição: clique duplo ou dois usuários geram um único próximo registro | idem (bloqueio da linha na transação) | Navegador com clique duplo: um só registro criado |
| Repetição: vencimento no dia 31 volta ao 31 depois de fevereiro | idem (dia âncora) | Teste de unidade; banco mostrou 28/02 com âncora 31 |
| Proposta em rascunho não pode ser aceita pelo link público | `src/actions/public.ts` | Leitura de código; **não testado no navegador** |
| WhatsApp: mensagens presas em "enviando" há mais de 15 min viram "falhou" | `src/lib/whatsapp/service.ts` | Leitura de código; **não testado** (exige credenciais da Meta) |
| WhatsApp: só a mensagem inteira "sair/parar/cancelar" descadastra | idem | Leitura de código; **não testado** |
| CSV: separador ";", colunas de todas as linhas, proteção contra fórmulas | `src/lib/csv.ts` | Teste de unidade; exportações respondem 200 no teste de fumaça |
| Testes de unidade (8) e teste de fumaça | `tests/`, `scripts/smoke.mjs` | 8 de 8 passam; fumaça: 222 rotas, 0 problemas |
| Documentação `docs/crm` | esta pasta | — |

**Pesquisado:** quatro pesquisas competitivas em `pesquisas/`, com cerca de 165 buscas. Nenhuma página de fornecedor foi aberta diretamente (rede bloqueada).

**Não mudou o banco.**

## 12–13/12/2026 — Rodada 2: recuperação de senha, fuso e formulário público

- "Esqueci minha senha" por e-mail (Resend) ou por link gerado pelo administrador; sessões caem ao trocar a senha.
- Atividades gravadas e exibidas no fuso da empresa; calendário corrigido; "hoje" e períodos viram à meia-noite da empresa.
- Formulário público aceita ponto decimal.
- **Verificado no navegador** (fuso de São Paulo, servidor em UTC): fluxo completo de redefinição, queda da sessão antiga, atividade às 14:00 gravada como 17:00 UTC e mantida após reedições.
- **Não testado:** envio real de e-mail (sem chave do Resend no ambiente).
- **Banco:** coluna `User.passwordChangedAt` e tabela `PasswordReset` (aditivo).

## 12/12/2026 — Rodada 1: segurança e isolamento

- Cadastro em empresa existente vira pedido de acesso (antes, e-mail do domínio entrava direto).
- Cadastro público não cria conta de superadmin.
- `updateMember` e `updatePipeline` aceitam só os campos previstos.
- Visibilidade "apenas os próprios" não é mais sobrescrita pelo filtro e vale nas ações.
- Vínculos entre empresas validados (`src/lib/tenant.ts`); linha do tempo filtrada por empresa.
- Arquivos servidos com cabeçalhos seguros.
- **Verificado no navegador:** cadastro com e-mail inventado fica pendente; vendedor restrito vê as mesmas linhas com e sem filtro de outro responsável.
- **Conferido só por leitura:** validação de vínculos entre empresas e `updateMember`.

## 12/12/2026 — Auditoria inicial

Build, tipos e lint; 34 telas; instalação dos 60 módulos e 180 visões; três revisões de código independentes. Resultado em `01-diagnostico-atual.md`.

## Problemas operacionais encontrados

- **Banco compartilhado entre preview e produção** (provável): o preview de um branch criou uma coluna e bloqueou os deploys dos demais. Resolvido ao mesclar o branch; a causa continua (ADR-002).
- **Branch padrão do GitHub** é `claude/vigilant-lovelace-y65nfg`, não `main`. A troca e a exclusão dos branches antigos não são permitidas pelo acesso desta sessão.
