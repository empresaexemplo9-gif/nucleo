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
| Limite de tentativas: senha, cadastro, recuperação de senha e formulário público | implementado no código; **em produção só conta depois de criada a tabela `RateLimit`** (ver abaixo) | `src/lib/rate-limit.ts` [testado: `tests/integration/limite-tentativas.itest.ts` e navegador] |

## Limite de tentativas

Contador em tabela do Postgres (`RateLimit`), sem serviço externo. Os valores ficam em `LIMITS`, em `src/lib/rate-limit.ts`.

| O que conta | Limite | Onde vale |
|---|---|---|
| Senha errada para o mesmo e-mail | 5 em 15 minutos | entrada, cadastro com e-mail já existente, convite aceito por quem já tem conta, troca de senha no perfil |
| Senhas erradas vindas do mesmo endereço, somando todas as contas | 20 em 15 minutos | os mesmos pontos acima |
| Pedidos de "esqueci minha senha" do mesmo endereço | 10 em 15 minutos | recuperação de senha (além do limite que já existia, de 3 pedidos por hora por conta) |
| Cadastros enviados pelo mesmo endereço | 30 em 1 hora | cadastro |
| Envios do mesmo endereço em um formulário público | 5 em 10 minutos | formulário público de módulo |

Como funciona:

- A tentativa é contada **antes** de a senha ser conferida, em uma única instrução atômica: passado o limite, a senha nem é consultada (a 6ª tentativa é recusada mesmo com a senha certa) e pedidos simultâneos não passam juntos.
- A janela começa na primeira tentativa e tem fim fixo. Insistir durante o bloqueio não estende o prazo.
- Senha certa zera o contador do e-mail e não gasta o limite do endereço. Redefinir a senha pelo link também libera a conta na hora.
- O e-mail é contado exista ou não a conta: a resposta não revela quem tem cadastro.
- A chave gravada é um HMAC (com `AUTH_SECRET`) do escopo e do identificador. Nem o e-mail nem o endereço IP ficam em claro na tabela.
- Em IPv6 o contador vale para o bloco /64, não para cada endereço.
- O endereço vem do cabeçalho `x-forwarded-for`, que a Vercel define e sobrescreve. Em outra hospedagem, só vale se o proxy da frente fizer o mesmo.
- **Se o contador falhar** (tabela ainda não criada, banco fora do ar), a tentativa passa sem limite e o erro vai para o registro do servidor ("Limite de tentativas indisponível"). O limite nunca derruba a entrada de todo mundo.
- O agendador diário apaga os contadores vencidos há mais de um dia.

Limites conhecidos:

- Quem souber o e-mail de alguém consegue travar a entrada dessa conta por até 15 minutos de cada vez, errando a senha de propósito. A sessão já aberta não é afetada, e o link de redefinição libera a conta. É a contrapartida do limite por e-mail pedido em T-001.
- Um ataque espalhado por muitos endereços, com poucas tentativas por conta, não é barrado só por este contador. A verificação em duas etapas (T-007) e uma regra de limite no Firewall da Vercel continuam recomendadas.

## Pendentes, por prioridade

| # | Controle | Prioridade | Tarefa |
|---|---|---|---|
| S1 | Criar a tabela `RateLimit` no banco de produção: o limite de tentativas já está no código e, sem a tabela, deixa tudo passar | P0 | T-001 |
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
