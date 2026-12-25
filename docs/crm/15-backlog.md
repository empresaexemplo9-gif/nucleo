# 15 · Backlog priorizado

Esforço relativo: **P** (até 2 dias), **M** (até 2 semanas), **G** (mais de 2 semanas), para uma pessoa. As dez primeiras tarefas trazem a ficha completa; as demais, a ficha resumida, a detalhar quando entrarem em execução.

## Visão geral

| ID | Título | Prior. | Esforço | Fase | Depende de |
|---|---|---|---|---|---|
| T-001 | Limite de tentativas no login e nos formulários públicos (código pronto em 25/12; falta criar a tabela `RateLimit` em produção) | P0 | P | 1 | acesso ao banco de produção |
| T-003 | ✅ Exclusão e exportação de dados pessoais de contatos (entregue em 13/12; conta de usuário em T-057) | P0 | M | 1 | — |
| T-004 | ✅ Registro de auditoria e lixeira (entregue em 13/12) | P0 | M | 1 | — |
| T-005 | Migrações versionadas e banco de preview | P0 | M | 1 | acesso ao banco de produção |
| T-006 | ✅ Teste automatizado de isolamento entre empresas (entregue em 13/12) | P0 | M | 1 | — |
| T-010 | ✅ Esteira de integração contínua (entregue em 13/12) | P0 | P | 1 | — |
| T-014 | ✅ Aceite de proposta atômico (entregue em 13/12) | P0 | P | 1 | — |
| T-015 | ✅ Estoque consistente em pedidos (entregue em 13/12) | P0 | P | 1 | — |
| T-016 | Anexos em armazenamento externo | P0 | M | 1 | decisão: Vercel Blob ou S3 |
| T-017 | Agendador a cada 5 minutos | P0 | P | 1 | decisão: plano da Vercel ou fila |
| T-002 | Verificação de e-mail e convites com validade | P1 | P | 1 | e-mail configurado |
| T-007 | Verificação em duas etapas | P1 | M | 8 | — |
| T-008 | Cabeçalhos de segurança globais | P1 | P | 1 | — |
| T-009 | Backup testado e plano de restauração | P1 | P | 1 | acesso ao provedor do banco |
| T-011 | Importador de contatos, empresas e negócios com prévia (parte entregue: importação de contatos não duplica) | P1 | M | 2 | — |
| T-012 | ✅ Aviso de duplicado e mesclagem assistida de contatos (entregue em 13/12) | P1 | M | 2 | — |
| T-013 | Consentimento por contato e por canal | P2 | M | 2 | — |
| T-020 | ✅ "Meu dia" (primeira versão entregue em 13/12) | P1 | M | 2 | — |
| T-021 | ✅ Negócios e conversas esquecidos (dentro do "Meu dia") | P1 | P | 2 | — |
| T-022 | Distribuição de leads e tempo de primeira resposta | P1 | M | 2 | — |
| T-023 | Aviso de janela de 24 h e custo antes do envio | P2 | P | 3 | — |
| T-024 | Mídia no WhatsApp | P1 | M | 3 | T-016 |
| T-025 | Agendamento online com horários livres | P2 | M | 4 | T-027 |
| T-026 | Cobrança por Pix e boleto | P2 | G | 4 | decisão: provedor |
| T-027 | Agenda com duração e sem falso conflito | P1 | P | 4 | — |
| T-028 | App instalável (PWA) | P2 | G | 4 | — |
| T-030 | API pública e webhooks de saída | P1 | G | 5 | T-004, T-001 |
| T-031 | Resumo da conversa por IA | P2 | P | 3 | tabela de uso de IA |
| T-032 | Rascunho de negócio e lembrete a partir da conversa | P3 | G | 6 | T-031 |
| T-033 | Histórico de execução e simulação das automações | P2 | M | 5 | — |
| T-034 | Fuso da empresa sem variável global | P1 | M | 1 | — |
| T-035 | Paginação e agregações no painel e nos relatórios | P1 | M | 1 | — |
| T-040 | ✅ Instrumentação de uso por empresa (entregue em 17/12) | P1 | P | 1 | — |
| T-041 | Medição de tarefas reais de uso | P2 | P | 2 | T-040 |
| T-050 | Monitoramento de erros | P1 | P | 1 | decisão: Sentry |
| T-051 | Varredura de dependências | P1 | P | 1 | T-010 |
| T-052 | Teste de carga com dados sintéticos | P3 | M | 8 | banco separado |
| T-053 | Ampliar os testes de integração: WhatsApp, propostas e contratos, formulário público, arquivos | P1 | M | 1 | — |
| T-054 | Coluna de "início do envio" nas mensagens do WhatsApp, para a limpeza de travadas ser exata | P2 | P | 3 | — |
| T-055 | Auditoria de leitura de dados sensíveis (prontuários) e de login | P1 | P | 1 | — |
| T-056 | Lixeira: bloquear o acesso direto a anexos de registros excluídos | P2 | P | 1 | T-016 |
| T-057 | Exclusão da própria conta de usuário, com transferência dos registros | P1 | M | 1 | — |
| T-058 | Busca do titular em texto livre (notas e títulos) antes de apagar, para revisão manual | P2 | P | 1 | — |
| T-059 | Empresas duplicadas (mesmo CNPJ ou domínio): aviso e mesclagem | P2 | P | 2 | — |
| T-060 | Chave de duplicado gravada e indexada no contato, para a tela de duplicados não depender de leitura em memória | P2 | P | 8 | T-005 |
| T-062 | Uso: alerta quando a adoção de uma empresa cai abaixo de um limite; uso por recurso (quais telas) | P2 | P | 2 | T-040 com 4 semanas de dados |
| T-063 | Asaas: validar a integração (feita na rodada 11) contra a conta real — endereço do ambiente de testes, cabeçalho do aviso, dados exigidos para cartão; depois, juros/multa e assinatura recorrente | P1 | P | 9 | chave do Asaas e webhook cadastrado |
| T-064 | Central do cliente: aviso por e-mail/WhatsApp de nova solicitação e de resposta; lembrete de vencimento | P1 | P | 6 | provedor de e-mail (T-016/Resend) |
| T-065 | Clientes: reunião confirmada vira atividade na agenda da DRAP; upgrade aprovado instala o módulo e lança a cobrança | P2 | P | 5 | — |
| T-061 | Cadastro incorporado: validar o fluxo real com a Meta; registrar o número pela API se necessário; retorno para empresas com domínio próprio | P1 | P | 3 | credenciais do app e aprovação da Meta |

## Fichas completas

### T-014 · Aceite de proposta atômico
- **Problema:** o aceite grava "aceita" e só depois cria pedido, baixa estoque e contrato. Se a segunda parte falhar, a proposta fica aceita sem pedido e o cliente não consegue tentar de novo.
- **Objetivo:** ou tudo acontece, ou nada muda.
- **História:** como cliente, quando aceito uma proposta, quero que o pedido exista ou que eu possa tentar de novo.
- **Requisitos:** uma única transação para aceite, pedido, estoque e contrato; numeração de pedido sem colisão (bloqueio por empresa ou sequência); nova tentativa segura (idempotente).
- **Regras:** rascunho não pode ser aceito (**já entregue**).
- **Arquivos:** `src/actions/public.ts`, `src/lib/commerce-server.ts`.
- **Banco:** nenhuma mudança.
- **Segurança:** rota pública; manter o limite de tentativas quando existir.
- **Aceitação:** falha simulada na criação do pedido deixa a proposta como "enviada"; dois aceites simultâneos geram um só pedido.
- **Testes:** integração com banco de teste (depende de T-006).
- **Reversão:** reverter o commit; sem migração.

### T-015 · Estoque consistente em pedidos
- **Problema:** reativar pedido cancelado não dá baixa de novo; cancelamentos simultâneos devolvem em dobro; pedido de proposta pode deixar estoque negativo.
- **Objetivo:** o saldo de estoque é sempre a soma dos movimentos.
- **Requisitos:** ler os movimentos dentro da transação; baixa na reativação; recusar (ou sinalizar) venda acima do saldo, conforme configuração da empresa.
- **Arquivos:** `src/actions/commerce.ts`, `src/lib/commerce-server.ts`.
- **Aceitação:** cancelar e reativar volta ao mesmo saldo; dois cancelamentos simultâneos devolvem uma vez.
- **Reversão:** reverter o commit.

### T-004 · Registro de auditoria e lixeira
- **Problema:** toda exclusão é definitiva e não há registro de quem alterou o quê.
- **Objetivo:** recuperar exclusões por 30 dias e responder "quem fez isso?".
- **História:** como gestor, quero ver quem excluiu um negócio e restaurá-lo.
- **Requisitos:** tabela `AuditLog` (empresa, usuário, ação, entidade, id, antes/depois resumido, data, IP); exclusão lógica (`deletedAt`) em negócio, contato, empresa e registro de módulo; tela de lixeira para gestores; limpeza automática após 30 dias.
- **Não funcionais:** escrita do log não pode derrubar a ação principal; retenção configurável.
- **Banco:** tabela nova e colunas opcionais (aditivo).
- **Risco de regressão:** toda consulta dessas entidades precisa filtrar `deletedAt`. Usar uma extensão do cliente Prisma para não depender de cada consulta.
- **Aceitação:** excluir, ver na lixeira, restaurar com vínculos intactos; registro visível só para gestores da própria empresa.
- **Testes:** integração e isolamento.
- **Reversão:** as colunas são opcionais; desligar a lixeira volta ao comportamento atual.

### T-006 · Teste automatizado de isolamento entre empresas
- **Problema:** as validações de isolamento foram conferidas por leitura de código, sem teste que impeça regressão.
- **Objetivo:** um teste que cria duas empresas e tenta, por todas as ações, ler ou gravar dados de uma com a sessão da outra.
- **Requisitos:** banco de teste descartável; forma de chamar as ações de servidor com um contexto de sessão simulado; cobrir primeiro negócios, contatos, empresas, atividades, notas, módulos e arquivos.
- **Arquivos:** novo `tests/isolamento.test.ts`; pode exigir extrair a lógica das ações para funções que recebem o contexto.
- **Aceitação:** o teste falha se alguém remover uma validação de `src/lib/tenant.ts`.
- **Reversão:** não se aplica (só testes).

### T-020 · "Meu dia"
- **Problema:** baixa adesão dos vendedores é a dor com evidência mais forte; o vendedor precisa montar sozinho a própria lista.
- **Objetivo:** ao abrir o sistema, o vendedor vê em ordem o que fazer agora.
- **História:** como vendedor, quero uma lista pronta do meu dia para não esquecer ninguém.
- **Requisitos:** atividades atrasadas e de hoje; conversas do WhatsApp aguardando resposta; negócios sem próxima atividade; negócios parados além do limite da etapa; propostas vistas e não respondidas. Cada item com uma ação de um clique (responder, concluir, agendar).
- **Regras:** só registros do próprio usuário; ordenação determinística e explicada (atrasado > aguardando resposta > parado).
- **Arquivos:** nova seção no painel (`src/app/(app)/page.tsx`) e consulta em `src/lib`.
- **Banco:** nenhuma mudança.
- **Aceitação:** abre em menos de 1 segundo com 5.000 negócios na empresa; cada item some quando resolvido.
- **Métrica:** usuários ativos por semana ÷ usuários pagos (depende de T-040).
- **Reversão:** remover a seção.

### T-012 · Aviso de duplicado e mesclagem assistida
- **Problema:** o mesmo cliente entra pelo WhatsApp, pelo formulário e pela importação.
- **Requisitos:** chave de telefone normalizado e de e-mail; aviso ao cadastrar; tela de possíveis duplicados; mesclagem que move negócios, atividades, notas, conversas e registros para o contato mantido, com registro na auditoria.
- **Banco:** colunas de chave indexadas (aditivo).
- **Risco:** mesclagem é difícil de desfazer. Guardar o "antes" na auditoria (depende de T-004).
- **Aceitação:** mesclar dois contatos não perde nenhum vínculo; importação avisa duplicados antes de gravar.

### T-001 · Limite de tentativas
- **Problema:** login e formulário público aceitam tentativas ilimitadas.
- **Requisitos:** limite por e-mail e por IP no login e na recuperação de senha; limite atômico no formulário público; resposta clara ao usuário.
- **Decisão tomada (25/12):** tabela do Postgres (`RateLimit`), sem serviço novo. O responsável pediu o limite no próprio código depois que a regra no Firewall da Vercel não pôde ser criada pela integração.
- **Aceitação:** a 6ª tentativa errada em 15 minutos é recusada sem consultar a senha.
- **Feito (25/12):** `src/lib/rate-limit.ts`, aplicado na entrada, no cadastro, no convite, na troca de senha, na recuperação de senha e no formulário público de módulo. Detalhes e valores em `12-seguranca.md`; testes em `tests/integration/limite-tentativas.itest.ts` e na parte `auth` do teste de ponta a ponta.
- **Falta:** criar a tabela `RateLimit` no banco de produção (SQL em `20-progresso.md`, ou `npm run db:plano` e `npm run db:aplicar`). Sem ela o sistema funciona, mas sem limite.

### T-003 · Exclusão e exportação de dados pessoais
- **Problema:** a página pública promete apagar dados, e o sistema não apaga conversas nem contas.
- **Requisitos:** ação de gestor para excluir um contato com conversas, mensagens e anexos; exclusão da própria conta; exportação dos dados de um titular; registro do pedido e da execução.
- **Aceitação:** após a exclusão, nenhuma tabela guarda o telefone ou o texto das mensagens daquele titular.
- **Observação:** o texto da página e os prazos devem ser revistos por um advogado.

### T-005 · Migrações versionadas e banco de preview
Ver `adr/002-migracoes-versionadas.md`. Exige uma execução única contra o banco de produção, com autorização.

### T-010 · Esteira de integração contínua
- **Requisitos:** a cada envio, rodar tipos, lint, testes e build; bloquear o deploy se falhar.
- **Observação:** com o trabalho direto em `main`, a esteira é a única barreira antes da produção. Configurar o "Ignored Build Step" da Vercel ou verificações obrigatórias.
