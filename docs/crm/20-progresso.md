# 20 · Progresso

Registro do que foi feito e de como foi verificado. Mais recente primeiro.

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
