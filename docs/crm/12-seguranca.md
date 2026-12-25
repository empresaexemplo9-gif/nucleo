# 12 · Segurança, privacidade e confiabilidade

**Nenhuma certificação ou conformidade jurídica é declarada aqui.** Este documento separa o que está implementado e verificado do que está pendente. Os requisitos de LGPD, GDPR, OWASP ASVS, ISO 27001 e SOC 2 não foram avaliados item a item contra fontes oficiais nesta sessão; a lista abaixo é um ponto de partida para essa avaliação.

## Controles implementados

| Controle | Estado | Evidência |
|---|---|---|
| Senhas com bcrypt | implementado | `src/lib/auth.ts` [lido] |
| Sessão em cookie `httpOnly`, `sameSite=lax`, `secure` em produção | implementado | [lido] |
| Sessões caem ao trocar ou redefinir a senha | implementado | [testado no navegador] |
| Recuperação de senha com link de uso único (60 min), só o hash no banco | implementado | [testado] |
| Perfis de acesso (6 níveis) e visibilidade "apenas os próprios" | implementado | [testado nas listas; ações conferidas por leitura] |
| Validação de vínculos entre empresas | implementado | `src/lib/tenant.ts` [lido] |
| Cadastro em empresa existente exige aprovação | implementado | [testado] |
| Credenciais do WhatsApp cifradas no banco | implementado | `src/lib/crypto.ts` [lido] |
| Assinatura do webhook do WhatsApp verificada | implementado | [lido] |
| Cabeçalhos seguros ao servir arquivos | implementado | `src/lib/file-headers.ts` [lido] |
| Exportação CSV protegida contra fórmulas | implementado | [testado em `tests/logic.test.ts`] |
| Redirecionamento pós-login só para caminhos internos | implementado | [testado: `tests/integration/login.itest.ts` e navegador] |
| Registro de auditoria (exclusões, restaurações, exportações, mudanças de acesso) | implementado | [testado: integração e navegador] |
| Lixeira com restauração por 30 dias | implementado | [testado: integração e navegador] |
| Exportação e exclusão definitiva dos dados pessoais de um contato | implementado | [testado: integração e navegador] |
| Teste automatizado de isolamento entre empresas | implementado | `tests/integration/isolamento.itest.ts`, com teste de mutação |

## Pendentes, por prioridade

| # | Controle | Prioridade | Tarefa |
|---|---|---|---|
| S1 | Limite de tentativas de login e de formulário público | P0 | T-001 |
| S2 | Exclusão da própria conta de usuário (a de contatos está entregue) | P1 | T-057 |
| S4 | Banco separado para previews; migrações versionadas | P0 | T-005 |
| S6 | Verificação de e-mail no cadastro; convites com validade | P1 | T-002 |
| S7 | Verificação em duas etapas | P1 | T-007 |
| S8 | Política de conteúdo completa (CSP com origem de scripts) e HSTS próprio. Entregues em 25/12/2026: `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` e `frame-ancestors` (`next.config.ts`) | P1 | T-008 |
| S9 | Backups testados e plano de restauração documentado | P1 | T-009 |
| S10 | Monitoramento de erros e de disponibilidade | P1 | T-050 |
| S11 | Registro de consentimento por contato e por canal | P2 | T-013 |
| S12 | SSO, permissões por campo | P3 | necessário só para clientes corporativos |
| S13 | Varredura de dependências na esteira | P1 | T-051 |

## Riscos de privacidade conhecidos

- A página `/exclusao-de-dados` promete apagar mensagens e dados pessoais. Para contatos, o administrador da empresa já consegue fazer isso pela ficha. Para contas de usuário ainda não há rotina (T-057).
- Prontuários (pacote de saúde) são dados sensíveis. O módulo restringe por perfil, mas a rota de arquivos confere só a empresa, não o perfil mínimo do módulo.
- Exportações e exclusões são registradas na auditoria; a leitura de dados sensíveis (prontuários) ainda não é (T-055).
- A lixeira guarda dados pessoais por até 30 dias depois da exclusão. Um pedido de exclusão de titular deve usar "Excluir de vez".
- Conteúdo de conversas é enviado ao provedor de IA quando o robô com IA está ligado. Isso precisa constar nos termos de cada cliente.

## Backups e continuidade

Não verificado. Dependem da configuração do provedor do banco (Neon), à qual esta sessão não tem acesso. Tarefa T-009: confirmar a retenção, executar uma restauração de teste e documentar o tempo de recuperação.
