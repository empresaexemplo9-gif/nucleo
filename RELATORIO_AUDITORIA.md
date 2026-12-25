# Relatório de auditoria — Núcleo (plataforma de gestão e CRM)

- **Repositório:** `empresaexemplo9-gif/nucleo`, branch `main`, commit `75f2eaa`
- **Data:** 25/12/2026
- **Ambiente da auditoria:** Node.js 22.23.5, PostgreSQL 16.15 local e descartável, Next.js 16.4.5, Prisma 6.19.3, Chromium (Playwright). Variável `NUCLEO_ISOLADO=1` em todas as execuções; dados fictícios.
- **Situação das alterações:** enviadas para `main` em 25/12/2026, com autorização do responsável (neste repositório, todo envio para `main` publica em produção). Antes do envio, `npm run check` (50 testes), `npm run test:integration` (66 testes) e `npm run build` foram rodados de novo e passaram. A conferência da publicação em produção é posterior a este relatório.
- **Atualização posterior à auditoria (25/12/2026):** a ressalva principal, a falta de limite de tentativas de entrada (item 10), foi tratada no código a pedido do responsável. O relatório abaixo descreve o estado auditado e não foi reescrito; o que mudou está na seção 14.

## 1. Resumo executivo

**Classificação: APROVADO COM RESSALVAS.**

O código em `75f2eaa` funciona de ponta a ponta. Os erros que a análise anterior registrou (`/login` e `/api/health` com HTTP 500, build de produção falhando) **não se reproduzem**: vinham do ambiente daquela análise, que não conseguiu baixar os motores do Prisma (HTTP 403) e ficou sem o Prisma Client gerado. Com o cliente gerado, tudo responde.

A suspeita sobre `scripts/smoke.mjs` **se confirmou**: o teste de fumaça aprovava telas que redirecionavam para outra página, inclusive de volta ao login. Foi reescrito e ganhou um autoteste que prova a detecção de cada tipo de falha.

Como não havia teste funcional pelo navegador, foi criado um (`npm run test:e2e`). Ele e a revisão de segurança encontraram seis defeitos na aplicação, todos corrigidos e cobertos por teste. Nenhum era P0.

Resultado final, no build de produção local (`npm run build` + `npm run start`) com banco de demonstração recriado do zero:

| Verificação | Resultado |
|---|---|
| Tipos, lint e testes de unidade (`npm run check`) | sem erros; 50 de 50 |
| Testes de integração | 66 de 66 |
| Build de produção | concluído |
| `/api/health` | HTTP 200, `{"ok":true}` |
| Teste de fumaça (usuário de demonstração) | 47 telas e 3 bloqueios de acesso, 0 problemas |
| Teste de fumaça (superadmin, com módulos) | 60 telas, 0 problemas |
| Teste de ponta a ponta | 265 de 265 conferências, 0 ignoradas |

As ressalvas que impedem um "aprovado" sem restrição estão na seção 13. A principal: **não há limite de tentativas de entrada** (força bruta de senha), item que o próprio projeto já lista como pendente (T-001).

## 2. Estado inicial do repositório

Conferido em `75f2eaa`, antes de qualquer alteração:

| Item | Análise anterior | Reproduzido nesta auditoria |
|---|---|---|
| `npm ci` | — | concluído, 455 pacotes |
| `npx prisma validate` | 48 modelos válidos | válido, 48 modelos |
| `npx prisma generate` | falhou (HTTP 403 nos downloads) | concluído |
| `npm run typecheck` | sem erros | sem erros |
| `npm run lint` | sem erros | sem erros |
| `npm test` | 36 de 36 | 36 de 36 |
| `npm run test:integration` | pendente | 62 de 62 |
| `npm run build` | falhou | concluído |
| `/login` | HTTP 500 | HTTP 200 |
| `/api/health` | HTTP 500 | HTTP 200, `{"ok":true}` |
| `/` sem sessão | redireciona | 307 para `/login` |
| `npm run test:smoke` | pendente | "49 telas e rotas visitadas, 0 problemas" (com a falha descrita na seção 3) |

Acesso de rede neste ambiente: `binaries.prisma.sh`, `fonts.googleapis.com` e `fonts.gstatic.com` respondem. Nenhuma verificação de TLS ou de integridade foi desativada.

Banco local (`prisma db push` no banco de testes; `npm run db:aplicar` e `npm run db:seed` no banco de demonstração): 48 tabelas, 102 chaves estrangeiras (nenhuma inválida), 113 índices (nenhum inválido), e `prisma migrate diff` sem diferença entre o banco e o esquema. Leitura e escrita confirmadas pelos testes de integração e de ponta a ponta.

## 3. Problemas encontrados e causas

| # | Problema | Causa | Tipo |
|---|---|---|---|
| 1 | `/login` e `/api/health` com HTTP 500 e build falhando (análise anterior) | Prisma Client não gerado: o ambiente daquela análise recebeu HTTP 403 ao baixar os motores do Prisma | **Ambiente** |
| 2 | Teste de fumaça aprovava telas quebradas | `scripts/smoke.mjs` só olhava o código HTTP da página final. Uma tela que redirecionasse para outra (ou de volta ao login) passava com 200. Telas restritas e listas vazias eram puladas sem aviso | Código (ferramenta de teste) |
| 3 | Formulários de entrada, cadastro e convite apagavam o que foi digitado quando o servidor recusava o envio | O React 19 limpa os campos não controlados ao fim da ação do formulário | Código |
| 4 | Título da aba ignorava a nomenclatura da empresa (Negócios, Contatos, Empresas, Atividades, Produtos) | `metadata` fixo nas páginas, enquanto menu e cabeçalho usam os rótulos configurados | Código |
| 5 | Nenhum cabeçalho de proteção nas respostas (qualquer site podia embutir o sistema num quadro; sem `nosniff`; sem política de referência) | `next.config.ts` não definia `headers()` | Código (segurança) |
| 6 | `/_next/image` buscava e processava imagens de qualquer site https | `images.remotePatterns` com `hostname: "**"`; nenhuma tela usa o otimizador | Código (segurança) |
| 7 | A entrada respondia mais rápido para e-mail sem cadastro do que para senha errada | A comparação de senha (bcrypt) só rodava quando a conta existia | Código (segurança) |
| 8 | `tests/integration/ambiente-isolado.itest.ts` falhava com `WHATSAPP_GRAPH_URL` no `.env` local | O teste removia `ASAAS_API_URL` mas não `WHATSAPP_GRAPH_URL`; com o endereço apontando para `localhost`, o envio deixava de ser bloqueado | Código (teste) |
| 9 | No calendário de atividades, um dia com mais de quatro atividades mostrava "+N mais" como texto sem ação: as demais não podiam ser vistas nem abertas ali | O resumo era um parágrafo, não um botão | Código (interface) |
| 10 | Não há limite de tentativas de entrada | Não implementado (T-001 do backlog do projeto) | Código (segurança) — **não corrigido** |
| 11 | E-mail de superadmin fixo no código, usado quando `SUPERADMIN_EMAILS` não está definida | Valor padrão em `src/lib/superadmin.ts` | Código (segurança) — **não corrigido** |
| 12 | `npm audit`: 4 alertas altos | `deepmerge-ts` e `effect`, trazidos por `@prisma/config` (CLI do Prisma) | Dependência — **não corrigido** |
| 13 | Em `npm run dev`, a página às vezes recarrega sem parar na primeira subida depois de editar o `.env` | Comportamento do servidor de desenvolvimento; reiniciar resolve | **Ambiente** (não ocorre em `npm run start`) |

Conferido e **sem defeito**:

- **Isolamento entre empresas:** uma segunda empresa não abre contato, empresa, negócio, proposta nem contrato alheios pelo endereço; não baixa PDF de contrato nem dados de titular; a busca e a exportação não trazem registros de fora; módulo de outra empresa não abre nem exporta.
- **Sessão:** cookie `HttpOnly`, `SameSite=Lax` e `Secure` no build de produção; cookie adulterado é recusado; a sessão aberta cai ao desativar o usuário e ao redefinir a senha.
- **Rotas que não passam pela barreira:** o `matcher` de `src/proxy.ts` deixa de fora endereços terminados em extensão de imagem (`/contacts.png`). Nenhum deles entrega conteúdo protegido: as telas e as rotas conferem a sessão por conta própria.
- **Redirecionamento após a entrada:** só caminhos internos (`//site`, `/\site` e endereços completos são descartados).
- **Ações de servidor:** as 130 ações exportadas foram varridas; todas conferem sessão ou perfil, exceto as públicas por desenho (entrada, saída, cadastro, convite, redefinição de senha, tema claro/escuro, aceite ou recusa de proposta, assinatura de contrato e formulário público).
- **Segredos de integrações:** entrada de leads, agendador, Asaas e WhatsApp comparam segredo ou assinatura em tempo constante e recusam pedidos sem credencial.
- **Conteúdo digitado pelo usuário:** marcação HTML em nome de contato aparece como texto, sem executar.
- **Links públicos inexistentes:** respondem 404, nunca erro de servidor.

## 4. Classificação por gravidade

Escala: P0 impede o uso ou expõe dados; P1 falha grave com contorno; P2 falha moderada; P3 falha menor.

| Gravidade | Problema | Situação |
|---|---|---|
| P0 | Nenhum confirmado no código | — |
| P1 | 2 · Teste de fumaça com falso positivo (podia esconder um P0) | Corrigido |
| P1 | 10 · Sem limite de tentativas de entrada | **Aberto na auditoria**; implementado depois (seção 14) |
| P2 | 5 · Sem cabeçalhos de proteção | Corrigido |
| P2 | 6 · Otimizador de imagens aberto a qualquer site | Corrigido |
| P2 | 12 · Alertas altos do `npm audit` na CLI do Prisma | **Aberto** |
| P3 | 3 · Formulários apagavam o que foi digitado | Corrigido |
| P3 | 4 · Título da aba ignorava a nomenclatura | Corrigido |
| P3 | 7 · Tempo de resposta revelava e-mails cadastrados | Corrigido |
| P3 | 8 · Teste de integração dependia do `.env` local | Corrigido |
| P3 | 9 · Calendário escondia atividades além da quarta do dia | Corrigido |
| P3 | 11 · E-mail de superadmin fixo no código | **Aberto** |
| — | 1 e 13 · Erros de ambiente | Não são defeitos do código |

## 5. Correções implementadas

1. **Teste de fumaça (problema 2).** `scripts/smoke.mjs` reescrito sobre `scripts/smoke-checks.mjs`. Cada tela é conferida em: código HTTP esperado, endereço final, redirecionamento inesperado, volta indevida ao login, título, elemento característico, mensagens de erro do sistema, erros de JavaScript, arquivos que não carregaram e respostas 5xx. Telas restritas ao superadmin são conferidas nos dois sentidos (abrem para ele, recusam os demais). Lista vazia e falta de módulos viram aviso explícito; com `SMOKE_EXIGE_MODULOS=1`, reprovam. Execução sem nenhuma conferência termina com erro.
2. **Prova de que o teste detecta falhas reais.** `npm run test:smoke:autoteste` sobe um servidor local com páginas quebradas de propósito e confere que o teste de fumaça reprova cada uma (14 casos). `tests/smoke.test.ts` cobre as regras isoladamente (10 testes).
3. **Formulários de autenticação (problema 3).** Os valores enviados são lembrados no navegador e devolvidos aos campos depois de um erro. Senhas nunca são guardadas.
4. **Título da aba (problema 4).** As cinco páginas usam `generateMetadata` com os rótulos da empresa.
5. **Cabeçalhos de proteção (problema 5).** `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), geolocation=(self), microphone=()` em todas as respostas, e `Content-Security-Policy: frame-ancestors 'self'` nas telas. Câmera e localização continuam liberadas na própria origem, porque a assinatura de contratos as usa. As rotas de arquivo (`/api/...`) mantêm a política própria que impede SVG enviado por usuário de executar script.
6. **Otimizador de imagens (problema 6).** `images.remotePatterns` removido: `/_next/image` passa a recusar endereços externos (HTTP 400).
7. **Tempo de resposta da entrada (problema 7).** Nova função `checkLogin` em `src/lib/auth.ts`: e-mail sem conta passa pela mesma comparação de senha, contra um hash descartável.
8. **Teste de integração (problema 8).** O teste de ambiente isolado remove e restaura `WHATSAPP_GRAPH_URL`, como já fazia com `ASAAS_API_URL`.
9. **Calendário de atividades (problema 9).** O "+N mais" virou um botão que mostra todas as atividades do dia e volta a resumir; tem rótulo acessível com a data.
10. **Teste de ponta a ponta (novo).** `npm run test:e2e`, com nove partes e 265 conferências. Recusa-se a rodar fora de `localhost`.

Todas as correções foram testadas. O teste do problema 7 foi rodado contra o código antigo e falhou, como esperado, antes de a correção ser restaurada.

Não houve refatoração do código da aplicação, remoção de funcionalidade, teste desativado, regra de lint desligada, `any`, `@ts-ignore` nem mudança de dependência. **O banco não mudou de estrutura.**

## 6. Arquivos modificados e justificativas

**Código da aplicação**

| Arquivo | Mudança | Justificativa |
|---|---|---|
| `next.config.ts` | `headers()` com os cabeçalhos de proteção; `images.remotePatterns` removido | Problemas 5 e 6 |
| `src/lib/auth.ts` | Função `checkLogin` | Problema 7 |
| `src/actions/auth.ts` | A entrada usa `checkLogin` | Problema 7 |
| `src/app/(auth)/forms.tsx` | Os formulários devolvem aos campos o que foi enviado | Problema 3 |
| `src/app/(app)/deals/page.tsx`, `contacts/page.tsx`, `companies/page.tsx`, `activities/page.tsx`, `products/page.tsx` | `generateMetadata` com os rótulos da empresa | Problema 4 |
| `src/app/(app)/activities/activities-view.tsx` | "+N mais" do calendário expande o dia | Problema 9 |

**Testes e ferramentas**

| Arquivo | Mudança | Justificativa |
|---|---|---|
| `scripts/smoke.mjs` | Reescrito | Problema 2 |
| `scripts/smoke-checks.mjs` (novo) | Regras e visitante do teste de fumaça | Regras testáveis em separado |
| `scripts/smoke-autoteste.mjs` (novo) | Autoteste com páginas quebradas | Prova de detecção exigida na etapa 6 |
| `scripts/e2e.mjs`, `scripts/e2e-lib.mjs` (novos) | Teste de ponta a ponta | Etapas 4 e 5 |
| `tests/smoke.test.ts` (novo) | 10 testes das regras da fumaça | Regressão do problema 2 |
| `tests/config.test.ts` (novo) | 4 testes da configuração de proteção | Regressão dos problemas 5 e 6 |
| `tests/integration/login.itest.ts` (novo) | 4 testes da entrada | Regressão do problema 7 e do redirecionamento |
| `tests/integration/ambiente-isolado.itest.ts` | Remove e restaura `WHATSAPP_GRAPH_URL` | Problema 8 |
| `package.json` | Scripts `test:smoke:autoteste` e `test:e2e` | Atalhos; nenhuma dependência alterada |

**Documentação**

| Arquivo | Mudança |
|---|---|
| `docs/crm/19-ferramentas.md` | Como usar o teste de fumaça novo, o autoteste e o teste de ponta a ponta |
| `docs/crm/20-progresso.md` | Registro desta auditoria: o que foi testado e o que não foi |
| `docs/crm/12-seguranca.md` | Item S8 atualizado com os cabeçalhos entregues |
| `RELATORIO_AUDITORIA.md` (novo) | Este relatório |

O arquivo `.env` usado nos testes é local, está no `.gitignore` e não faz parte das alterações. O diff foi varrido: nenhum segredo, token ou dado real. As senhas que aparecem nos scripts de teste são de contas fictícias que só existem no banco local.

## 7. Resultados dos testes antes e depois

| Comando | Antes (`75f2eaa`) | Depois |
|---|---|---|
| `npm ci` | concluído | concluído (dependências inalteradas) |
| `npx prisma validate` | válido | válido |
| `npx prisma generate` | concluído | concluído |
| `npm run typecheck` | sem erros | sem erros |
| `npm run lint` | sem erros | sem erros |
| `npm test` | 36 de 36 | 50 de 50 |
| `npm run check` | sem erros | sem erros |
| `npm run test:integration` | 62 de 62 | 66 de 66 |
| `npm run build` | concluído | concluído |
| `npm run dev` | `/login` 200, `/api/health` 200 | igual; ponta a ponta 253 aprovadas, 0 reprovadas, 1 ignorada (das 254 conferências que existiam na altura) |
| `npm run start` | não verificado | `/login` 200, `/api/health` 200 `{"ok":true}`, `/` 307 para `/login` |
| `npm run test:smoke` (demonstração) | 49 visitadas, 0 problemas, com regras frouxas | 47 telas e 3 bloqueios conferidos, 0 problemas, 3 avisos |
| `npm run test:smoke` (superadmin, módulos exigidos) | não verificado | 60 telas, 0 problemas, 4 avisos |
| `npm run test:smoke:autoteste` | não existia | 14 de 14 |
| `npm run test:e2e` | não existia | 265 de 265, 0 ignoradas (build de produção) |

Os avisos da fumaça não são falhas. Com o usuário de demonstração: propostas e contratos sem registro (a ficha não pôde ser aberta) e nenhum módulo instalado na empresa de demonstração. Como superadmin: negócios, empresas, propostas e contratos sem registro na empresa de teste. As fichas e as telas de módulo são cobertas pela fumaça do superadmin e pelo teste de ponta a ponta.

A única conferência ignorada na execução em desenvolvimento foi a instalação de um pacote do catálogo que já estava instalado de uma execução anterior. Com o banco recriado, ela rodou e passou.

O teste de ponta a ponta rodou quatro vezes inteiro no build de produção. A terceira reprovou 1 de 264 conferências (a atividade no calendário): foi o que revelou o problema 9. Depois da correção e de tornar a conferência independente dos dados sorteados pela carga de demonstração, a quarta rodada, com banco recriado, passou inteira (265 de 265).

Depois dessa rodada, a parte `auth` ganhou mais uma conferência (redefinir a senha derruba a sessão aberta em outro aparelho) e foi rodada de novo sozinha: 25 de 25. O roteiro completo passou a ter 266 conferências; os totais abaixo são os da quarta rodada.

## 8. Quantidade de testes aprovados, reprovados e ignorados

Execução final, build de produção local e banco de demonstração recriado:

| Suíte | Aprovados | Reprovados | Ignorados |
|---|---|---|---|
| Unidade (`npm test`) | 50 | 0 | 0 |
| Integração (`npm run test:integration`) | 66 | 0 | 0 |
| Autoteste da fumaça | 14 | 0 | 0 |
| Fumaça, usuário de demonstração | 50 (47 telas + 3 bloqueios) | 0 | 3 avisos |
| Fumaça, superadmin com módulos | 60 | 0 | 4 avisos |
| Ponta a ponta | 265 | 0 | 0 |
| **Total** | **505** | **0** | **0 (7 avisos)** |

Ponta a ponta, por parte:

| Parte | O que cobre | Aprovadas | Reprovadas | Ignoradas |
|---|---|---|---|---|
| `auth` | Entrada, saída, cadastro, pedido de acesso, redefinição de senha | 24 | 0 | 0 |
| `crm` | Empresas, contatos, exportação, lixeira, auditoria | 22 | 0 | 0 |
| `vendas` | Produtos, estoque, negócios, funil, propostas, pedidos, contratos | 44 | 0 | 0 |
| `operacao` | Painel, relatórios, atividades, calendário, importação, exportação, avisos | 26 | 0 | 0 |
| `config` | Usuários, convites, permissões, campos, etiquetas, metas, funis, automações, nomenclatura, perfil | 44 | 0 | 0 |
| `superadmin` | Clientes, uso, módulos, pacote do catálogo, identidade | 19 | 0 | 0 |
| `integracoes` | Entrada de leads, agendador, Asaas, WhatsApp (simuladores locais) | 28 | 0 | 0 |
| `seguranca` | Isolamento entre empresas, sessão, redirecionamentos, links públicos, cabeçalhos | 51 | 0 | 0 |
| `responsivo` | Telas em celular e computador | 7 | 0 | 0 |
| **Total** | | **265** | **0** | **0** |

Nenhuma suíte foi considerada aprovada com zero testes: a fumaça e o ponta a ponta terminam com erro quando nada é conferido.

## 9. Tabela de funcionalidades verificadas

Pelo navegador (Chromium), no build de produção local, com os dados de demonstração, salvo quando a linha indica teste de integração.

| Funcionalidade | O que foi conferido | Resultado |
|---|---|---|
| Entrada e saída | Senha errada, retorno à página pedida, sessão ativa não vê `/login`, saída | Aprovado |
| Cadastro de usuários | Validação, e-mail já existente, empresa nova com funil, nome de empresa existente vira pedido de acesso | Aprovado |
| Recuperação de senha | Aviso do "esqueci minha senha"; link gerado pelo administrador, de uso único, que invalida a senha antiga e derruba a sessão aberta em outro aparelho | Aprovado (envio do e-mail não testado) |
| Controle de acesso | Vendedor barrado em usuários, auditoria, lixeira, automações, módulos e clientes; leitor não cria contato; usuário desativado perde a sessão | Aprovado |
| Painel | Abre com valores; filtros de período, inclusive inválidos | Aprovado |
| Contatos | Criar, validar, buscar, abrir, editar, excluir, restaurar | Aprovado |
| Empresas e clientes | Criar, abrir, editar; tela de clientes e ficha (superadmin) | Aprovado |
| Negócios | Criar, buscar, abrir, anotar, perder com motivo, reabrir, excluir | Aprovado |
| Funil / Kanban | Mover de etapa e ver no quadro; criar e excluir funil | Aprovado |
| Atividades, tarefas e calendário | Agendar, ver na lista, no calendário e em "Meu dia", concluir, excluir; dia com mais de quatro atividades mostra todas ao pedir | Aprovado |
| Produtos e estoque | Criar e editar produto; item de catálogo na proposta; entrada de estoque, ajuste de saída e baixa automática pelo pedido | Aprovado |
| Propostas | Criar a partir do negócio, link público, aceite pelo cliente, negócio vira ganho | Aprovado |
| Contratos e PDFs | Redigir, gerar PDF, liberar, assinar pelo link público com assinatura desenhada, baixar PDF assinado | Aprovado (foto na assinatura não testada: sem câmera) |
| Pedidos | Gerado pelo aceite; mudança de situação | Aprovado |
| Relatórios | Abrem com valores; filtros | Aprovado |
| Importação e exportação | CSV de contatos (sem duplicar ao reimportar, empresa criada); exportação de contatos, empresas e negócios; recusa sem sessão | Aprovado |
| Campos personalizados | Criar, aparecer no formulário de negócio, remover | Aprovado |
| Módulos personalizados | Criar do zero, registro com código, exportação, pacote do catálogo; outra empresa não acessa | Aprovado |
| Automações | Criar, ligar e desligar, excluir; regra "negócio criado → adicionar nota" dispara e a nota aparece no negócio | Aprovado (lembretes agendados não disparam em ambiente isolado, como previsto; conferido por teste de integração) |
| Metas | Salvar meta mensal | Aprovado |
| Notificações | API e sino; aviso de pedido de acesso ao administrador | Aprovado |
| Configurações da organização | Etiquetas, motivos de perda, nomenclatura (menu, cabeçalho e aba); no perfil, a troca de senha recusa a senha atual errada | Aprovado |
| Whitelabel | Identidade alterada pelo superadmin e refletida; administrador da empresa não tem acesso | Aprovado |
| Lixeira e restauração | Excluir, encontrar na lixeira, restaurar | Aprovado |
| Auditoria | Exclusões, restaurações e mudanças de acesso listadas | Aprovado |
| Entrada de leads | Segredo, JSON inválido, sem contato, grande demais, envio válido, repetição sem duplicar | Aprovado |
| WhatsApp | Conexão, verificação do webhook, assinatura da mensagem recebida, conversa, resposta, contato criado | Aprovado **com simulador local da API da Meta** |
| Asaas | Token do webhook, evento ignorado, pagamento desconhecido; emissão, reconciliação e avisos pelos testes de integração | Aprovado **com gateway simulado**; emissão real não testada |
| E-mail | Bloqueado em ambiente isolado, como previsto (teste de integração). O endereço do provedor é fixo no código, então não há simulador local | Envio real **não testado** |
| Responsividade | 16 telas em 1366×900 e em 390×844, sem rolagem lateral; menu do celular; formulário cabe na tela | Aprovado |
| Isolamento e segurança | Ver seção 3 | Aprovado |

Durante os testes não houve erro de JavaScript, resposta 5xx, página quebrada nem botão sem resposta além dos defeitos listados na seção 3.

## 10. Pendências e limitações

**Pendências do código (não corrigidas nesta auditoria)**

1. **Limite de tentativas de entrada (P1).** Qualquer pessoa pode tentar senhas sem freio. A correção definitiva precisa de uma decisão que o projeto registra como do responsável (T-001: serviço externo ou tabela no banco) e, no caso da tabela, de uma mudança de estrutura aplicada em produção. Contorno imediato, sem código: regra de limite de requisições no Firewall da Vercel para `POST /login`, `/register`, `/forgot` e `/reset` (a quantidade de regras disponíveis depende do plano).
2. **E-mail de superadmin fixo no código (P3).** `src/lib/superadmin.ts` usa um e-mail pessoal como padrão quando `SUPERADMIN_EMAILS` não existe. O cadastro público não cria conta com esse e-mail, então o risco é de exposição do endereço e de acoplamento. Não foi removido porque, se a variável não estiver definida em produção, a remoção tiraria o acesso do superadmin. Recomendação: definir `SUPERADMIN_EMAILS` na Vercel, confirmar o acesso e só então remover o padrão.
3. **`npm audit`, 4 alertas altos (P2).** `deepmerge-ts` e `effect`, usados pela CLI do Prisma em tempo de build e de migração, não pelo servidor em execução. A correção exige mudar a versão principal do Prisma, o que pede um ciclo próprio de testes. Não foi feita para não alterar dependências sem necessidade imediata.
4. **Política de conteúdo completa.** Entrou `frame-ancestors`; a restrição de origem de scripts (`script-src` com nonce) continua pendente (T-008).
5. Itens que o projeto já lista em `docs/crm/12-seguranca.md` e continuam válidos: verificação de e-mail no cadastro, verificação em duas etapas, banco separado para prévias, backups testados, monitoramento de erros.

**Observações menores, sem correção**

- A sessão dura 30 dias e sair apaga o cookie, mas não invalida o token no servidor. Trocar a senha ou desativar o usuário invalida.
- `/api/logout` aceita `GET`: um link externo pode encerrar a sessão de alguém. É incômodo, não vazamento.
- Exportação em CSV existe para contatos, empresas, negócios e módulos; não para atividades, produtos, propostas e pedidos.

**Limitações desta auditoria**

- Integrações reais não foram exercitadas: nenhum e-mail, mensagem de WhatsApp ou cobrança saiu. WhatsApp e Asaas foram testados com simuladores locais.
- Não testados: foto na assinatura de contratos, assistente de IA do WhatsApp (precisa de chave), cadastro incorporado da Meta pelo navegador (coberto por teste de integração), envio de arquivos grandes.
- Só Chromium; Safari e Firefox não foram testados.
- Sem teste de carga, de acessibilidade e de regressão visual.
- A publicação na Vercel acontece com o envio deste relatório para `main`; a conferência em produção (itens "Depois de publicar" da seção 12) é posterior ao relatório. O agendador da Vercel, as variáveis de produção e o banco de produção não foram tocados pela auditoria.
- `npm run dev` apresentou recarregamento contínuo na primeira subida depois de editar o `.env` (duas ocorrências); reiniciar resolveu, e o build de produção não apresenta o comportamento.

## 11. Instruções para executar localmente

Requisitos: Node.js 22, PostgreSQL 16 local e, para os testes de navegador, Playwright com Chromium.

```bash
npm ci
```

```bash
cp .env.example .env
```

No `.env`, aponte `DATABASE_URL` e `DATABASE_URL_UNPOOLED` para o banco **local**, defina `AUTH_SECRET` e `CRON_SECRET` com valores aleatórios e acrescente `NUCLEO_ISOLADO=1`.

```bash
npm run db:plano
```

```bash
npm run db:aplicar -- --confirmar=<banco@servidor>
```

`npm run db:seed` não lê o `.env` sozinho; exporte as variáveis antes:

```bash
set -a; . ./.env; set +a; npm run db:seed
```

```bash
npm run dev
```

Entrada de demonstração: `demo@nucleo.app` / `demo1234`.

Verificações:

```bash
npm run check
```

Os testes de integração usam um banco local separado, com a estrutura criada por `npx prisma db push --skip-generate`:

```bash
DATABASE_URL=postgresql://postgres:<senha>@localhost:5432/nucleo_teste DATABASE_URL_UNPOOLED=postgresql://postgres:<senha>@localhost:5432/nucleo_teste NUCLEO_ISOLADO=1 npm run test:integration
```

```bash
npm run build
```

```bash
npm run start
```

Com o sistema no ar:

```bash
BASE_URL=http://localhost:3000 SMOKE_EMAIL=demo@nucleo.app SMOKE_PASSWORD=demo1234 npm run test:smoke
```

```bash
npm run test:smoke:autoteste
```

```bash
npm run test:e2e
```

As variáveis extras que o teste de ponta a ponta pede no `.env` local (superadmin de teste, segredos fictícios das integrações e endereço do simulador de WhatsApp) estão em `docs/crm/19-ferramentas.md`. **Nenhuma delas deve existir em produção.**

## 12. Checklist para publicação na Vercel

Antes de enviar:

- [x] Autorizar o envio das alterações desta auditoria (todo envio para `main` publica em produção). Autorizado em 25/12/2026.
- [x] `npm run check`, `npm run test:integration` e `npm run build` passam na máquina de quem envia. Rodados de novo antes do envio: 50 e 66 testes aprovados e build concluído.
- [ ] Não há mudança de estrutura do banco nesta entrega (`prisma/schema.prisma` não foi alterado); `npm run db:plano` contra produção deve mostrar que nada muda. A auditoria não rodou esse comando: ela não tem acesso ao banco de produção.

Variáveis de ambiente em produção:

- [ ] `DATABASE_URL` e `DATABASE_URL_UNPOOLED` (ou `CRM_DATABASE_URL*`) apontam para o banco de produção.
- [ ] `AUTH_SECRET` longo e aleatório. Trocar o valor encerra todas as sessões.
- [ ] `CRON_SECRET` definido: sem ele, `/api/cron/automations` recusa o agendador.
- [ ] `SUPERADMIN_EMAILS` definido explicitamente.
- [ ] `ALLOW_SUPERADMIN_SIGNUP` **ausente**.
- [ ] `ALLOW_SIGNUP` conforme a decisão comercial (cadastro público aberto ou fechado).
- [ ] `APP_URL` com o domínio público (usado nos links de redefinição de senha).
- [ ] `NUCLEO_ISOLADO` **ausente** em produção. Em prévias, presente, com `NUCLEO_BANCO_ISOLADO` e `NUCLEO_BANCO_PRODUCAO` declarados para que uma prévia nunca abra o banco de produção.
- [ ] `WHATSAPP_GRAPH_URL` e `ASAAS_API_URL` **ausentes** (só servem para simuladores).
- [ ] Conforme o uso: `RESEND_API_KEY` e `EMAIL_FROM`; `META_APP_ID`, `META_APP_SECRET`, `META_SIGNUP_URL` e `WHATSAPP_VERIFY_TOKEN`; `ASAAS_API_KEY` e `ASAAS_WEBHOOK_TOKEN`; `LEADS_INTAKE_TOKEN`, `LEADS_INTAKE_ORG` e `LEADS_INTAKE_ORIGIN`; `ANTHROPIC_API_KEY`.

Plataforma:

- [ ] Node.js 22 ou superior no projeto.
- [ ] Região `gru1` e agendador diário (`vercel.json`) ativos.
- [ ] Regra de limite de requisições no Firewall da Vercel para `/login`, `/register`, `/forgot` e `/reset`, enquanto o limite de tentativas não existir no código.
- [ ] Proteção de implantação ligada nas prévias.

Depois de publicar:

- [ ] `GET /api/health` responde 200 com `{"ok":true}`.
- [ ] `/login` abre, a entrada funciona e `/` sem sessão leva ao login.
- [ ] As respostas trazem `X-Frame-Options`, `X-Content-Type-Options` e `Referrer-Policy`.
- [ ] A assinatura de um contrato de teste ainda pede câmera e localização.
- [ ] Logotipos das empresas aparecem (eles saem por rota própria, não pelo otimizador de imagens).
- [ ] Um envio de teste de cada integração ligada: e-mail de redefinição, mensagem de WhatsApp, webhook do Asaas, lead do site.
- [ ] Não rodar `npm run test:e2e` contra produção: o script se recusa, e ele grava dados.

## 13. Avaliação final de prontidão

**APROVADO COM RESSALVAS.**

Evidências a favor:

- Nenhum defeito P0. Os erros 500 e a falha de build relatados eram do ambiente da análise anterior e não se reproduzem.
- 505 conferências automatizadas aprovadas e nenhuma reprovada, incluindo 265 pelo navegador sobre o build de produção local, com banco recriado do zero.
- Isolamento entre empresas, perfis de acesso, sessão e segredos das integrações conferidos por teste, sem falha.
- O teste de fumaça deixou de dar falso positivo, com prova automatizada de detecção.
- Banco íntegro e idêntico ao esquema; nenhuma mudança de estrutura nesta entrega.

Ressalvas:

1. **Limite de tentativas de entrada ausente (P1).** Publicar com a regra de Firewall da seção 12 e implementar o limite no código em seguida.
2. **Publicação ainda sem a conferência em produção.** As correções foram enviadas para `main` em 25/12/2026; a aprovação vale para o código com elas, e faltam os itens "Depois de publicar" da seção 12.
3. **Integrações reais não validadas.** E-mail, WhatsApp e Asaas só foram testados com simuladores; é preciso um teste de cada uma em produção depois da publicação.
4. **Dependências.** Quatro alertas altos do `npm audit` na CLI do Prisma, a tratar numa atualização planejada.
5. **Superadmin.** Definir `SUPERADMIN_EMAILS` em produção e remover o e-mail fixo do código.

Com a ressalva 1 mitigada pelo Firewall e as verificações pós-publicação da seção 12 feitas, a aplicação está em condição de ir para produção.

## 14. Atualização posterior à auditoria: limite de tentativas (T-001)

Depois da entrega deste relatório, o responsável pediu a regra de limite no Firewall da Vercel. A integração usada na auditoria lê a configuração do Firewall, mas não tem permissão para alterá-la, e a regra **não foi criada**. O responsável então pediu o limite no próprio código.

- **O que foi feito:** contador de tentativas em tabela do Postgres (`RateLimit`), em `src/lib/rate-limit.ts`: 5 senhas erradas por e-mail e 20 por endereço a cada 15 minutos (entrada, cadastro com e-mail existente, convite, troca de senha), 10 pedidos de recuperação por endereço a cada 15 minutos, 30 cadastros por endereço por hora e contagem atômica no formulário público. Detalhes em `docs/crm/12-seguranca.md`.
- **Brechas encontradas ao implementar:** o cadastro com e-mail já existente e o convite conferiam a senha de uma conta sem limite. Um limite só na tela de entrada seria contornado por ali. Os dois passaram a usar o mesmo contador.
- **Testes:** 15 testes de integração novos (81 no total, todos aprovados), 4 verificações novas no teste de ponta a ponta (270 no total: 269 aprovadas, 0 reprovadas, 1 ignorada), conferência no navegador com o build de produção local. `npm run check` e `npm run build` sem erros.
- **Banco:** uma tabela nova (mudança aditiva). **Em produção o limite só passa a contar depois que a tabela existir**; até lá o sistema funciona como antes, sem limite, e registra o aviso no servidor. SQL em `docs/crm/20-progresso.md`.
- **O que isto muda na avaliação:** a ressalva 1 da seção 13 deixa de depender de código e passa a depender de um passo no banco de produção. A regra no Firewall continua recomendada como segunda camada, e não foi verificado nada em produção.

