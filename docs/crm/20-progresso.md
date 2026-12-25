# 20 · Progresso

Registro do que foi feito e de como foi verificado. Mais recente primeiro.

## 25/12/2026 — Limite de tentativas (T-001)

Pedido do responsável, depois que a regra de limite no Firewall da Vercel não pôde ser criada pela integração (sem permissão de escrita). Trabalho em cópia local, banco local descartável, dados fictícios. Enviado para `main` em 25/12/2026, com autorização do responsável, **antes** de a tabela existir em produção: até ela ser criada, o sistema funciona como antes, sem limite.

- **O que entrou:** contador de tentativas em tabela do Postgres (`RateLimit`), em `src/lib/rate-limit.ts`. Senha errada: 5 por e-mail e 20 por endereço a cada 15 minutos, na entrada, no cadastro com e-mail já existente, no convite aceito por quem já tem conta e na troca de senha do perfil. Recuperação de senha: 10 pedidos por endereço a cada 15 minutos. Cadastro: 30 por endereço por hora. Formulário público de módulo: 5 envios por endereço a cada 10 minutos, agora com contagem atômica (a contagem antiga deixava envios simultâneos passarem juntos). Regras, chave sem dado em claro e limites conhecidos em `12-seguranca.md`.
- **Brechas fechadas junto:** o cadastro com e-mail já existente e o convite conferiam a senha da conta sem limite nenhum; serviam para testar senhas mesmo com a entrada limitada. Passaram a usar o mesmo contador.
- **Se a tabela não existir:** a tentativa passa sem limite e o servidor registra "Limite de tentativas indisponível". Publicar o código antes da tabela não quebra a entrada; só não limita.
- **Banco: mudança aditiva, uma tabela nova.** `npm run db:plano` mostra apenas `CREATE TABLE "RateLimit"` e `CREATE INDEX "RateLimit_resetAt_idx"`. Para aplicar pelo editor de SQL do Neon (pode rodar mais de uma vez):

```sql
CREATE TABLE IF NOT EXISTS "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "RateLimit_resetAt_idx" ON "RateLimit"("resetAt");
```

  Conferido no banco local de teste: depois deste SQL, o esquema do banco fica idêntico ao do código (`prisma migrate diff` sem diferença).
- **Testes novos:** `tests/integration/limite-tentativas.itest.ts` (15): 6ª tentativa recusada sem consultar a senha e mesmo com a senha certa; contador zerado pela senha certa; mesmo limite para e-mail sem conta; limite por endereço e bloco /64 em IPv6; cadastro, convite, troca de senha e recuperação; 20 tentativas simultâneas, exatamente 5 passam; formulário público com envios simultâneos; entrada funcionando com o contador fora do ar. Na parte `auth` do teste de ponta a ponta, 4 verificações novas.
- **Resultado:** `npm run check` sem erros (50 testes de unidade), `npm run test:integration` 81 de 81, `npm run build` concluído. Teste de ponta a ponta completo: 270 verificações, 269 aprovadas, 0 reprovadas, 1 ignorada (instalação de pacote do catálogo, que o próprio teste pula quando o primeiro pacote já está instalado; já era ignorada antes desta mudança). Fumaça: 49 telas e rotas, 0 problemas.
- **Verificado no navegador** (Chromium, build de produção local): 5 senhas erradas recebem a resposta comum e a 6ª, com a senha certa, é recusada com o aviso "Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo", mantendo o e-mail no campo; passada a janela, a senha certa entra; o 11º pedido de recuperação do mesmo endereço é recusado; com a tabela renomeada (situação da produção antes do SQL), 7 senhas erradas recebem a resposta comum, a senha certa entra e o servidor registra o aviso.
- **Não testado:** nada em produção. O endereço visto atrás da Vercel (`x-forwarded-for`) foi conferido só na documentação da plataforma ("Vercel overwrites this header and does not forward external IPs"), não em uma implantação. Convite aceito por quem já tem conta não tem teste próprio (usa a mesma guarda da entrada, coberta pelos outros casos). Safari e Firefox.

## 25/12/2026 — Auditoria: teste de fumaça corrigido, teste de ponta a ponta e proteções

Base auditada: `main` em `75f2eaa`. Trabalho em cópia local, com banco local descartável, dados fictícios e `NUCLEO_ISOLADO=1`. As alterações foram enviadas para `main` em 25/12/2026, com autorização do responsável, depois de `npm run check`, `npm run test:integration` e `npm run build` passarem de novo; a conferência em produção é posterior a este registro. Relatório completo em `RELATORIO_AUDITORIA.md`, na raiz.

- **Estado inicial confirmado:** tipos, lint, 36 testes de unidade, 62 de integração, build, `/login` e `/api/health` (200, `{"ok":true}`) funcionam em `75f2eaa`. Os erros 500 e a falha de build de uma análise anterior vinham do ambiente daquela análise (Prisma Client não gerado por bloqueio de rede), não do código.
- **Teste de fumaça:** aprovava uma tela que redirecionasse para outra (inclusive de volta ao login) desde que a página final respondesse 200, e pulava em silêncio as telas restritas e as listas vazias. Reescrito (`scripts/smoke.mjs`, regras em `scripts/smoke-checks.mjs`): cada tela precisa responder 200 no endereço pedido, com o título esperado, sem aviso de erro, sem erro de JavaScript, sem arquivo que falhou e sem resposta 5xx. `npm run test:smoke:autoteste` prova, com páginas quebradas de propósito, que cada falha é detectada (14 casos).
- **Teste de ponta a ponta:** novo, `npm run test:e2e` (`scripts/e2e.mjs`), nove partes: entrada e cadastro, CRM, vendas (proposta, aceite, pedido, contrato e assinatura), operação (painel, relatórios, atividades, importação, exportação, avisos), configurações (usuários, convites, permissões, campos, funis, automações, metas, nomenclatura), superadmin (clientes, uso, módulos, identidade), integrações com simuladores locais (leads, agendador, Asaas, WhatsApp), segurança (isolamento entre empresas, sessão, redirecionamentos, cabeçalhos) e telas em celular e computador.
- **Defeitos corrigidos:**
  - Formulários de entrada, cadastro e convite apagavam tudo o que a pessoa tinha digitado quando o servidor recusava o envio (`src/app/(auth)/forms.tsx`).
  - O título da aba ignorava a nomenclatura escolhida pela empresa em Negócios, Contatos, Empresas, Atividades e Produtos.
  - Faltavam cabeçalhos de proteção em todas as respostas: agora `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` e `Content-Security-Policy: frame-ancestors 'self'` (`next.config.ts`). Câmera e localização continuam liberadas na própria origem, para a assinatura de contratos.
  - `/_next/image` aceitava imagens de qualquer site https e servia de intermediário aberto; nenhuma tela usa o otimizador, então os padrões remotos foram removidos.
  - A entrada respondia mais rápido para e-mail sem cadastro do que para senha errada, o que permitia descobrir quais e-mails têm conta; agora a comparação de senha acontece nos dois casos (`checkLogin` em `src/lib/auth.ts`).
  - No calendário de atividades, um dia com mais de quatro atividades mostrava "+N mais" como texto sem ação, e as demais ficavam fora de alcance; agora o resumo é um botão que mostra todas (`activities-view.tsx`).
  - `tests/integration/ambiente-isolado.itest.ts` falhava quando o `.env` local apontava o WhatsApp para um simulador.
- **Testes novos:** `tests/smoke.test.ts` (10), `tests/config.test.ts` (4), `tests/integration/login.itest.ts` (4).
- **Resultado final** (banco de demonstração recriado do zero, `npm run build` e `npm run start` locais): `npm run check` sem erros, 50 testes de unidade, 66 de integração, autoteste da fumaça 14 de 14, fumaça com o usuário de demonstração 47 telas e 3 bloqueios de acesso conferidos sem problema, fumaça como superadmin com módulos instalados 60 telas sem problema, ponta a ponta 265 de 265 conferências aprovadas.
- **Verificado no navegador** (Chromium, build de produção local): todos os fluxos listados acima, em computador (1366×900) e celular (390×844).
- **Não testado:** envio real de e-mail, WhatsApp e cobrança (só simuladores locais); foto na assinatura de contratos (sem câmera no navegador de teste); assistente de IA do WhatsApp (sem chave); cadastro incorporado da Meta pelo navegador; Safari e Firefox; carga; a publicação na Vercel.
- **Banco:** nenhuma mudança de estrutura.
- **Pendências que a auditoria mantém abertas:** limite de tentativas de entrada (T-001), e-mail fixo de superadmin no código quando `SUPERADMIN_EMAILS` não está definida, quatro alertas altos do `npm audit` na cadeia da CLI do Prisma (só se resolvem com mudança de versão principal), política de conteúdo completa (T-008).

## 25/12/2026 — Entrada de leads ligada em produção

Variáveis cadastradas na Vercel: `LEADS_INTAKE_TOKEN`, `LEADS_INTAKE_ORIGIN` e `LEADS_INTAKE_ORG` (empresa "Drap", pelo nome) no Núcleo; `CRM_URL`, `CRM_TOKEN` e `SITE_URL` no site. **Verificado em produção:** `GET /api/public/leads` responde `{"pronto":true}`. **Não verificado:** um lead real atravessando do site ao funil em produção (o teste completo foi feito só em ambiente local); os leads anteriores entram pelo botão "Enviar ao CRM" do painel do site.

## 22/12/2026 — Entrada de leads: empresa pelo nome e conferência da configuração

`LEADS_INTAKE_ORG` aceita também o nome exato da empresa (sem diferenciar maiúsculas), só quando uma única empresa tem esse nome; com duas ou nenhuma, a rota responde 503 e nada é gravado. `GET /api/public/leads` informa se a entrada está pronta (`{"pronto":true}`) sem expor segredo nem dados. Teste de integração novo cobre nome único, nome repetido e empresa inexistente; `npm run check`, `npm run test:integration` e `npm run build` passaram.

## 22/12/2026 — Endereço do site da DRAP corrigido

O site passou a responder também em `https://drap-software-house.vercel.app` (o antigo `drap-softwerehouse.vercel.app` continua ativo). O link "Desenvolvido por DRAP" (`src/components/drap-signature.tsx`) e o site das páginas legais (`src/lib/legal.ts`) apontam para o novo. **Verificado** na página de login e em `/privacidade` de um build local; `npm run check`, `npm run test:integration` e `npm run build` passaram.

## 22/12/2026 — Rodada 13: leads do site da DRAP entram no CRM

O site/portfólio (`drap-softwerehouse`) passa a enviar cada lead para **uma única empresa** do Núcleo. **Publicado em 22/12/2026** nos dois repositórios, por decisão do responsável. A entrada só passa a funcionar depois de cadastrar as variáveis de ambiente na Vercel (`LEADS_INTAKE_TOKEN` e `LEADS_INTAKE_ORG` aqui; `CRM_URL` e `CRM_TOKEN` no site); até lá a rota responde 503 e o site não envia nada.

- **Entrada:** `POST /api/public/leads` (`src/app/api/public/leads/route.ts`, regras em `src/lib/lead-intake.ts`). Chamada de servidor para servidor, com segredo em `Authorization: Bearer` (`LEADS_INTAKE_TOKEN`, 32+ caracteres). A empresa de destino vem do ambiente (`LEADS_INTAKE_ORG`, o identificador da empresa) e nunca do pedido. Sem as variáveis, a rota responde 503 e nada muda.
- **O que cada envio vira:** contato (reaproveitado por e-mail ou telefone, tolerante a máscara, DDI e nono dígito; senão criado como lead com origem "Site"), nota com interesse, empresa, origem e mensagem, negócio na primeira etapa do funil padrão se o contato não tiver um em aberto, evento "lead recebido" no histórico e aviso ao responsável (ou aos gestores).
- **Quem entra:** qualquer lead com ao menos um meio de contato: e-mail, telefone, WhatsApp ou outro canal (`channels`: Instagram, Telegram, LinkedIn…, guardados na nota). Sem nenhum, 422.
- **Sem duplicar:** o identificador do envio (`externalId`) é gravado no evento; o mesmo envio de novo responde 200 sem gravar. Uma trava por empresa serializa as entradas, então envios simultâneos da mesma pessoa não criam dois contatos.
- **Contato existente:** só os campos vazios são preenchidos; nome, responsável e telefone cadastrados pela equipe ficam como estão.
- **Banco:** nenhuma mudança de estrutura.
- **Testes:** `tests/integration/leads-entrada.itest.ts` (7 casos: segredo, sem contato, lead novo, repetição, só um canal, contato existente, simultâneos). `npm run check`, `npm run test:integration` e `npm run build` passaram.
- **Verificado no navegador** (Núcleo e site locais, bancos locais, dados fictícios): empresa "DRAP crm" criada pelo cadastro; contato da home, demonstração na página de plataforma, questionário de proposta e agendamento enviados pelo site apareceram no funil e na ficha do contato; a mesma pessoa em dois formulários ficou em um contato e um negócio, com duas notas; lead antigo reenviado pelo botão "Enviar ao CRM" do painel do site; com segredo errado o lead ficou salvo no site com o erro registrado.
- **Não testado:** produção (as variáveis ainda não existem na Vercel) e automações de funil disparadas por esses negócios (a empresa de teste não tinha nenhuma).
- **Pendências:** o lead entra sem responsável (com visibilidade "apenas os próprios", só gestores veem até alguém assumir; a distribuição é a T-022). O site ainda exige e-mail em todos os formulários e não tem campos de Instagram/Telegram; a entrada do Núcleo já aceita os dois casos.

## 18/12/2026 — Rodada 12: correções da auditoria (publicação, Asaas, curadoria, adoção)

Base auditada: `main` em `9aa7ab1`. Trabalho feito em cópia isolada, com banco local descartável, dados fictícios e Asaas simulado. **Publicado em 19/12/2026** (ver "Publicação" abaixo). Detalhes de operação em `23-publicacao-e-banco.md`.

- **Publicação:** o build não altera mais o banco (antes rodava `db push`, um ajuste de dados e uma promoção a superadmin). Estrutura e transições ficaram em `scripts/db-migrate.mjs` e `prisma/transicoes/`, com plano e confirmação.
- **Isolamento:** em prévia ou com `NUCLEO_ISOLADO=1`, o agendador não roda (nem pelo disparo ao abrir uma página), e-mail/WhatsApp/Asaas não saem e o banco só abre se for o declarado para o ambiente.
- **Asaas:** tentativa de emissão gravada antes da chamada; resultado incerto vai para "em verificação" e é conferido no Asaas antes de qualquer nova emissão; reconciliação inconclusiva bloqueia e pede revisão; parcela de cartão que não voltou na resposta não recebe identificador de outra; avisos repetidos e fora de ordem não revertem a situação; "confirmado" (pago) é separado de "recebido" (liquidado).
- **Módulos:** curadoria dos 18 pacotes e 60 modelos aplicada (essenciais marcados, extras desmarcados, dependências visíveis); atualizar pacote só toca no que já está instalado; a Central só aceita pedido direto de módulo comum não instalado; prontuário, KYC e PLD ficam fora.
- **Adoção:** o numerador conta só quem ainda tem acesso ativo; o histórico de uso continua inteiro.
- **Dependências:** `npm audit fix` sem `--force` (typescript-eslint 8.72→8.76, cross-spawn 7.0.6→7.1.2). Os 4 avisos restantes vêm do Prisma 6 (`@prisma/config` → `effect`, `deepmerge-ts`), só usados pela linha de comando do Prisma; a correção exige Prisma 7 (versão principal) e **não foi feita**.

**Resultados (banco `nucleo_auditoria` local):** `npm run check` passou (36 testes de unidade); `npm run test:integration` 54 de 54, nenhum ignorado; `npm run build` passou. Build repetido com banco inalcançável também passou, e o conteúdo do banco (dump completo, papéis e permissões) ficou idêntico antes e depois do build, num cenário em que o build antigo teria alterado 2 produtos e promovido 1 usuário.

**Verificado no navegador (app compilado, modo isolado):**
- Pacote "Serviços e assistência técnica": revisão mostra a base (Ordens de serviço, Equipamentos) e 4 extras desmarcados; instalou só os 2.
- Piloto com dados fictícios: equipamento criado; OS criada e ligada a ele; reagendada (aparece na agenda do mês); situação "Em execução"; checklist 8 de 8; serviço, peças, valores (total calculado R$ 400,00), aceite e nota; situação "Concluída"; histórico de alterações na OS; a OS aparece na ficha do equipamento com valor, data e situação.
- Ficha do cliente: selos "em verificação" e "revisar no Asaas", "paga · a liquidar", total recebido separado do "a liquidar"; baixa manual antiga conta como recebida.
- Central do cliente: 57 módulos oferecidos, nenhum restrito e nenhum instalado; pedido enviado sem criar cobrança nem módulo.

**Lacunas do piloto (não corrigidas, fora do escopo):**
- O aceite é um campo de texto (nome e documento). Não há assinatura, nem data/hora própria do aceite, e nada impede concluir a OS sem aceite ou com o checklist incompleto.
- Início e fim da execução não têm campos próprios; ficam só no histórico de alterações.
- O histórico do equipamento é a lista de OS vinculadas; as mudanças de cada OS não aparecem na linha do tempo do equipamento.
- Não testado no piloto: vínculo com contato/empresa, fotos, cancelamento, uso no celular.

**Não testado / pendente:**
- Asaas real (sem chave; por decisão, não ativado). Os fluxos foram exercitados só contra o simulador dos testes; no navegador os selos foram conferidos com situações gravadas direto no banco de teste.
- Prévia autenticada na Vercel: **bloqueada** (a prévia compila, mas se recusa a abrir o banco). As variáveis `CRM_DATABASE_URL*` valem para produção e prévia (mesmo banco) e os identificadores no provedor não foram comparados.
- Situação das transições 101 e 102 no banco de produção (sem acesso).

**Banco (aditivo, aplicado em produção em 19/12/2026):** em `ClientCharge`, colunas opcionais `gatewayAttemptAt`, `gatewayAttemptKey`, `gatewayInstallmentId`, `gatewayReview`, `gatewayEventAt`, `settledAt`; tabela nova `GatewayEvent`. Nenhum ajuste de dados.

**Publicação (19/12/2026):** a estrutura foi aplicada primeiro, pelo responsável, no editor de SQL do Neon (conferência: 6 colunas e 1 tabela); depois a `main` avançou de `9aa7ab1` para `defe25c` e a Vercel publicou sem erro. Foi o primeiro deploy em que o build não tocou no banco. Conferido no ar: tela de login (200) e nenhum erro em execução nas 48 horas seguintes. **Não conferido por esta sessão:** telas autenticadas em produção (ficha do cliente, Central, uso das empresas), por falta de login. A Vercel não devolve o valor das variáveis de banco (marcadas como sensíveis), então a estrutura não pôde ser aplicada pela sessão: o caminho usado, e que vale para as próximas, é o SQL no painel do Neon ou `npm run db:aplicar` de uma máquina com a URL do banco.

## 18/12/2026 — Rodada 11: gateway de pagamento (Asaas) nas cobranças dos clientes

**Implementado**

- `src/lib/asaas.ts` + `src/lib/client-gateway.ts`: emissão das cobranças em aberto no Asaas. Boleto e Pix saem uma cobrança por parcela (respeitando valor e vencimento editados); **cartão parcelado sai como um parcelamento só** (o cliente paga uma vez). O link de pagamento volta do Asaas e aparece para o cliente na Central.
- Ficha do cliente: CPF/CNPJ (validado pelos dígitos) e e-mail de cobrança; botão "Emitir N no Asaas" e emissão de uma cobrança só; selo "Asaas" nas emitidas.
- Cobrança emitida: editar valor/vencimento, dar baixa manual (recebido por fora) e cancelar/excluir também valem no Asaas; se o Asaas recusar, nada muda aqui.
- `POST /api/public/asaas`: avisos do Asaas, autenticados por token. Recebido/confirmado dá baixa (uma vez só), estorno reabre, exclusão solta o vínculo; os demais atualizam a situação.
- Sem `ASAAS_API_KEY` tudo continua manual, como antes.

**Testado**

- Unitários (26): CPF/CNPJ, efeito de cada evento.
- Integração (43; 6 novos em `asaas.itest.ts`) contra um **servidor Asaas simulado**: emissão sem duplicar, parcelamento no cartão, falha no meio, edição/baixa/cancelamento, avisos com e sem token, repetidos e desconhecidos.
- Navegador com o servidor simulado: aviso de falta de CNPJ, CNPJ inválido recusado, emissão de 9 cobranças, selos e links, edição de emitida; aviso de pagamento por HTTP deu baixa na cobrança (401 sem token).

**Não testado / premissas**

- **Nenhuma cobrança foi criada no Asaas de verdade** (ainda não há chave). Conferido na documentação oficial e no ambiente de testes: endereço `https://api-sandbox.asaas.com/v3` (responde 401 sem chave), prefixos das chaves, cabeçalho `User-Agent` obrigatório, cabeçalho `asaas-access-token` nos avisos, token de 32 a 255 caracteres, resposta 200 esperada e fila pausada após 15 falhas. Campos e rotas conferidos em SDK gerado da especificação da API.
- O Asaas pode exigir mais dados do cliente (telefone, endereço) para cartão; hoje enviamos nome, CPF/CNPJ e e-mail.
- Juros, multa e desconto não são configurados; mensalidades não usam a assinatura recorrente do Asaas (são cobranças avulsas lançadas em lote).

## 18/12/2026 — Rodada 10: clientes da plataforma (contrato, cobrança e central do cliente)

**Implementado**

- **Clientes** (`/clients`, só superadmin/DRAP): lista de todas as empresas com situação do acesso, mensalidade, valores a receber e em atraso e solicitações sem resposta; fila de **contratos assinados aguardando cadastro** (contratos `SIGNED` da empresa em que o superadmin está), com "Criar acesso do cliente" já preenchido com os dados do contrato.
- **Cadastro do cliente**: cria empresa, responsável (OWNER), configuração padrão e conta de cliente; devolve link de primeiro acesso (definição de senha). Um contrato só gera um cliente.
- **Ficha do cliente** (`/clients/[id]`): valores (implantação, mensalidade, plano), **parcelamento no boleto (até 24x), no cartão (até 12x) e Pix (até 12x)**, mensalidades em lote (até 36), edição de cada parcela (valor, vencimento, forma, link de pagamento), baixa, reabertura, cancelamento e exclusão (paga não se exclui).
- **Controle de acesso**: conta `PENDING` ou `SUSPENDED` bloqueia toda a equipe do cliente (páginas → `/acesso`; APIs → 401; ações recusadas). Empresas sem conta de cliente (as que já existiam) continuam liberadas. O superadmin não é barrado e não consegue suspender a empresa em que está.
- **Central do cliente** (`/central`, administradores da empresa): mensagem para a DRAP, pedido de reunião com horário sugerido, suporte, upgrade de módulo (só os do catálogo ainda não instalados) e módulo personalizado; conversa com respostas; aba Financeiro somente leitura com as próprias cobranças e link de pagamento.
- **Lado DRAP das solicitações**: resposta, confirmação de horário da reunião (no fuso do cliente), mudança de situação; selos de não lidas no menu dos dois lados.
- `fail()` das ações deixa passar os redirecionamentos do Next (sessão expirada/acesso suspenso levam à tela certa em vez de mostrar erro).

**Testado**

- Unitários (24 passam): divisão de parcelas soma exatamente o total, vencimentos mensais (meses curtos, bissexto, virada de ano), situação em atraso.
- Integração (37 passam; 7 novos em `clientes.itest.ts`): só superadmin cadastra/lança/altera; limites por forma de pagamento; link de pagamento só https; baixa/reabertura/exclusão; conversa completa; outra empresa e vendedor não alcançam; bloqueio de pendente/suspenso e reativação; cadastro com link de acesso.
- Navegador (build de produção local, 1440px e 390px): cadastro a partir de contrato assinado, parcelas 3x boleto e 7x cartão, baixa, edição, primeiro acesso do cliente pelo link, 4 tipos de solicitação, resposta e agendamento pela DRAP, selos, cliente sem acesso a `/clients`, suspensão → `/acesso` e API 401, reativação, vendedor redirecionado. Varredura `test:smoke`: 229 rotas, 0 problemas.

**Não testado / limites conhecidos**

- **Não há emissão de boleto nem cobrança no cartão**: o sistema controla parcelas, vencimentos e baixas; o boleto/link vem de fora (campo "link de pagamento") e a baixa é manual. Integração com gateway (Asaas, Pagar.me etc.) depende de escolha e credenciais.
- Sem aviso por e-mail/WhatsApp de nova solicitação ou resposta (só o selo no menu); sem lembrete automático de vencimento.
- Reunião confirmada não cria evento na agenda/atividades automaticamente.
- Upgrade aprovado não instala o módulo sozinho: a DRAP instala pela implantação.
- Não validado em produção com dados reais além da publicação.

## 13/12/2026 — Rodada 9: WhatsApp Flows com endpoint

| Mudança | Como foi verificado |
|---|---|
| Endpoint de WhatsApp Flows por número: `/api/public/whatsapp/flow/[id da conta]`. Confere a assinatura do app (432 se inválida), decifra no padrão da Meta (RSA-OAEP/SHA-256 + AES-128-GCM; 421 se a chave não bater) e responde ao ping de integridade | Unidade (ida e volta cifrada simulando a Meta); ponta a ponta no servidor local com requisição assinada: ping, abertura, catálogo, orçamento, consulta de protocolo, sem assinatura (432) e chave errada (421) |
| Regras do Flow "Atendimento Inteligente": menu, catálogo (vem dos produtos ativos da empresa), orçamento, cadastro, agendamento (amanhã a 60 dias, sem fim de semana, de hora em hora no horário de envio da conta), acompanhamento por protocolo, suporte e atendente. Cada pedido vira um `WhatsappFlowSubmission` com protocolo | Unidade (7 testes); ponta a ponta local: pedido gravado com os campos esperados |
| Resposta final do Flow (mensagem `nfm_reply`) entra na caixa de entrada como resumo do pedido, ligada à conversa; o chatbot não responde a ela | Tipos e build. **Não testado** com uma mensagem real da Meta |
| *Configurações → WhatsApp* (superadmin): botão para gerar o par de chaves; a privada fica cifrada no banco e a tela mostra a URL do endpoint e a chave pública para cadastrar na Meta | Navegador (banco local, 1300 px): chaves geradas, URL e chave exibidas, sem erro de JavaScript |

**Banco (aditivo):** colunas opcionais `flowPrivateKeyEnc` e `flowPublicKey` em `WhatsappAccount`; tabela nova `WhatsappFlowSubmission`.

**Não testado:** o Flow aberto num celular de verdade e a verificação de integridade feita pela própria Meta (dependem da publicação em produção). A troca de status do pedido (RECEBIDO → EM_ANDAMENTO → CONCLUIDO) ainda não tem tela; por enquanto todo pedido fica como RECEBIDO.
## 17/12/2026 — Rodada 9: medição de uso, avisos do build e organização dos branches

| Tarefa | Mudança | Como foi verificado |
|---|---|---|
| T-040 | Medição de uso: um registro por usuário, por empresa, por dia (no fuso da empresa), com o número de páginas abertas. Não guarda o que a pessoa fez. A visita do superadmin a uma empresa cliente não conta | Integração (3 testes); navegador: a navegação de uma gestora gerou um registro do dia |
| T-040 | Tela *Ajustes → Uso das empresas* (superadmin): adoção de cada empresa (ativos em 7 dias ÷ usuários com acesso), tendência de 4 semanas, ativos em 30 dias, negócios criados e mensagens enviadas na semana, último acesso | Navegador a 1400 px e 390 px; quem não é superadmin é redirecionado; teste de fumaça |
| — | ESLint atualizado para a versão 10 (a 9 deixou de ser suportada), com a compatibilidade dos plugins embutidos declarada | Instalação limpa sem avisos; log de build da Vercel conferido |
| — | Scripts de instalação do Prisma e do esbuild aprovados (`allowScripts`). No npm 12 os não aprovados são bloqueados | Instalação limpa com npm 10 e npm 12; log de build da Vercel conferido |
| — | Testes de integração: a etiqueta que identifica os dados de cada arquivo passou a ser única por processo | Três execuções seguidas, 30 de 30. Antes, dois arquivos iniciados no mesmo instante podiam apagar os dados um do outro (visto como deadlock no Postgres) |

**Branches:** o responsável deixou o repositório só com `main`, que voltou a ser o padrão do GitHub. Os envios desta sessão vão direto para `main`.

**Aviso que permanece no build:** "Unknown env config cache-dir". Vem da máquina de build da Vercel, não do projeto.

**A medição começa em 17/12/2026.** Antes disso não há registro: a tendência de 4 semanas só fica completa em meados de janeiro, e só então dá para dizer se o "Meu dia" mudou o uso semanal.

**Banco:** tabela nova `UsageDay` (aditivo).

**Entrou por outra sessão** (não revisado aqui): WhatsApp Flows com endpoint cifrado e pedidos com protocolo (commit `c16d45c`).

## 13/12/2026 — Rodada 8: WhatsApp pelo cadastro incorporado da Meta, para todas as empresas

Pedido do responsável: o retorno do cadastro incorporado deve funcionar como recurso geral, para todas as empresas atuais e futuras.

| Mudança | Como foi verificado |
|---|---|
| *Ajustes → WhatsApp* mostra **Conectar com a Meta** para o administrador de qualquer empresa (quando as variáveis do app estão definidas) | Navegador a 1400 px e 390 px |
| Retorno do cadastro: o código é trocado pelo token, o sistema lista os números compartilhados e só conecta depois que a pessoa confirma o número | Integração contra uma API da Meta **simulada**; navegador para os estados de erro |
| O token só é aceito se foi emitido para o app da plataforma; número já conectado a outra empresa não é oferecido; o tíquete de conexão é cifrado, vale 15 minutos e só serve para a empresa e o usuário que iniciaram | Integração |
| O app é inscrito na conta do cliente (para receber mensagens) e a conexão é registrada na auditoria | Integração |
| Webhook único para todas as empresas (`WHATSAPP_VERIFY_TOKEN`), mantendo o token próprio de quem usa app separado | Integração |

**Não testado, e é o principal risco:** o fluxo real com a Meta. Não há credenciais do app neste ambiente e a rede bloqueia a Meta. Em especial:
- **Não encontrei documentação pública sobre o que o link hospedado devolve na URL de retorno.** O código assume o parâmetro `code` (padrão OAuth). Se a Meta devolver outra coisa, a tela mostra o erro e nada é conectado; será preciso ajustar `startEmbeddedSignup`.
- O registro do número na API (com PIN) não é feito pelo sistema: supõe-se que o cadastro da Meta deixa o número pronto. Se o primeiro envio falhar por número não registrado, falta esse passo (T-061).
- O acesso avançado do app está em análise na Meta; até a aprovação, o link só funciona para empresas em que o dono do app é administrador.

**Limite:** a URL de retorno é única (`nucleo-crm-phi.vercel.app/settings/whatsapp`). Empresas que usam domínio próprio precisam estar logadas nesse endereço para concluir.

**Não mudou o banco.**

## 13/12/2026 — Rodada 7: contatos duplicados e mesclagem

| Tarefa | Mudança | Como foi verificado |
|---|---|---|
| T-012 | Ao cadastrar um contato com telefone ou e-mail já existente, o formulário avisa, mostra o cadastro existente e oferece "criar mesmo assim". O telefone é comparado com tolerância a máscara, DDI e nono dígito | Unidade; integração; navegador: aviso exibido, nada criado até confirmar |
| T-012 | Tela *Contatos → Duplicados* (gestores): grupos com o mesmo telefone ou e-mail, com sugestão de qual manter | Navegador a 1400 px e 390 px |
| T-012 | Mesclagem: negócios, atividades, notas, histórico, registros (inclusive o campo de contato dentro do registro), propostas, pedidos, contratos e conversas passam para o contato mantido; campos vazios são preenchidos e etiquetas somadas. Os descartados vão para a lixeira e a auditoria guarda o que cada um tinha | Integração (inclusive vendedor e outra empresa recusados, e desfazer pela lixeira); navegador |
| T-011 (parte) | Importação CSV não recria quem já existe nem linhas repetidas no próprio arquivo, e informa quantos foram ignorados | Integração: importar o mesmo arquivo duas vezes cria 0 na segunda |

Deploy do commit `cdf1823` (LGPD) e os dois jobs do GitHub: concluídos com sucesso.

**Não testado:** desempenho da tela de duplicados com dezenas de milhares de contatos (ela lê até 20 mil e agrupa em memória).

**Limites:** o aviso de duplicado vale para o formulário de contato; criar um contato só pelo nome dentro do formulário de negócio não passa por ele. Empresas duplicadas (mesmo CNPJ) ainda não são tratadas (T-059).

**Não mudou o banco.**

## 13/12/2026 — Rodada 6: dados pessoais (LGPD)

| Tarefa | Mudança | Como foi verificado |
|---|---|---|
| T-003 | Exportação de tudo o que a empresa guarda sobre um contato (cadastro, negócios, atividades, notas, conversas do WhatsApp, registros, propostas, contratos), em JSON. Só administradores | Integração; navegador: download com as 9 seções; gestora recebe 403 |
| T-003 | Exclusão definitiva dos dados pessoais de um contato: cadastro, conversas e mensagens (inclusive conversa do mesmo número sem vínculo), atividades, notas, histórico e a cópia na lixeira. Negócios, propostas, contratos e registros ficam sem o vínculo, e a quantidade é informada | Integração (3 testes, incluindo outra empresa com o mesmo número intacta); navegador: contato apagado, nada na lixeira, auditoria registrada sem o nome |
| T-003 | Botões na ficha do contato, visíveis só para administradores | Navegador |

**Parte não entregue de T-003:** exclusão da própria conta de usuário (exige decidir o destino dos registros de que a pessoa é dona e impedir que a empresa fique sem proprietário). Registrada como T-057.

**Limites a conhecer:** negócios, notas de negócios e registros de módulos podem conter o nome da pessoa em texto livre, e isso não é apagado automaticamente; o texto da página pública `/exclusao-de-dados` não foi alterado e deve ser revisto por um advogado.

**Não mudou o banco.**

## 13/12/2026 — Rodada 5: teste de isolamento, lixeira, auditoria e correções da revisão

**Revisão crítica independente das rodadas 3 e 4.** Nenhum defeito crítico; onze achados, todos conferidos. Corrigidos nesta rodada:

| Achado | Correção | Verificação |
|---|---|---|
| A repetição apagava o CPF/CNPJ no cadastro de câmbio (a chave "documento" era zerada em qualquer módulo) | Lista de campos a zerar passou a ser por modelo de módulo (`RECUR_RESET`); módulos criados do zero não têm nada zerado | Teste de unidade confere cada campo contra o modelo |
| O dia âncora da repetição ignorava uma data de vencimento editada à mão | `recurrenceAnchor`: a âncora só vale enquanto for coerente com o vencimento atual | Teste de unidade |
| O descadastro do WhatsApp deixou de reconhecer "pare de enviar mensagens" e "sair por favor" | Regra em `src/lib/whatsapp/opt-out.ts`: só "cancelar" é tratado como ambíguo | Teste de unidade com 20 frases |
| CSV: telefone "+55 11…" ganhava apóstrofo; etiquetas em lista não eram protegidas | Proteção aplicada a listas; números e telefones ficam intactos; a importação remove o apóstrofo | Teste de unidade |
| "Meu dia": totais limitados a 15; botão de concluir aparecia para quem não pode concluir | Totais contados à parte; botão só para quem tem permissão | Leitura de código e build |
| Estoque: reativar pedido baixava produto cujo controle foi ligado depois da venda | Só produtos que o pedido já movimentou | Leitura de código |
| Contrato: consulta fora da transação enquanto a trava de numeração estava presa | `contractVars` usa o cliente da transação | Leitura de código |
| Repetição: gravação com dados lidos antes da trava | Usa os dados lidos dentro da trava | Leitura de código |

Achados registrados e não corrigidos: a limpeza de mensagens presas em "enviando" usa o horário agendado, não o de início do envio (corrige-se sozinha, efeito é um status errado por instantes); no "Meu dia", atividade em negócio de colega pode levar a uma ficha que o vendedor restrito não abre.

**Implementado**

| Tarefa | Mudança | Como foi verificado |
|---|---|---|
| T-006 | Testes de integração que chamam as ações de servidor com sessão simulada, contra banco local (`npm run test:integration`). Cobrem isolamento entre empresas e posse dos registros, com controles positivos | 8 testes passam. Teste de mutação: desligar uma validação de `src/lib/tenant.ts` fez o teste falhar |
| — | **Defeito encontrado pelo teste:** editar um negócio sem enviar o campo de responsável deixava o negócio sem dono | Corrigido em `updateDeal`; coberto pelo teste |
| T-004 | Lixeira: excluir negócio, contato, empresa ou registro guarda um instantâneo (com atividades, notas, histórico, produtos, checklist) por 30 dias; restaurar recria tudo e religa o que ficou solto | 7 testes de integração (incluindo etapa removida depois da exclusão, vínculo refeito com outro registro e anexos); navegador: excluir, ver na lixeira, restaurar com contagens idênticas |
| T-004 | Registro de auditoria: exclusões, restaurações, exclusões definitivas, exportações, mudanças de acesso, links de senha e concessão de superadmin | Testes de integração e navegador (tela `/settings/audit`) |
| T-004 | Telas *Ajustes → Lixeira* (gestores) e *Ajustes → Auditoria* (administradores); limpeza automática pelo agendador | Navegador a 1400 px e 390 px, sem erros; teste de fumaça com 225 rotas, 0 problemas |
| T-010 | A esteira do GitHub passou a rodar os testes de integração contra um Postgres descartável | Primeira execução (commit `18a878b`) concluída com sucesso nos dois jobs; deploy de produção do mesmo commit pronto |

**Não testado:** limpeza automática de itens vencidos pelo agendador (a função é a mesma do "excluir de vez", que foi testada); exclusão em massa com centenas de registros (cada item é uma transação).

**Limitações conhecidas da lixeira:** os anexos de um registro excluído continuam acessíveis pelo endereço direto, dentro da empresa, até a exclusão definitiva; se dois registros ligados entre si forem excluídos e só um restaurado, o vínculo entre eles não volta sozinho quando o segundo for restaurado; excluir de vez não passa pela lixeira (é o caminho para pedidos de LGPD).

**Banco:** tabelas novas `AuditLog` e `TrashItem` (aditivo).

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
- **Branches do GitHub:** resolvido em 17/12/2026 pelo responsável. O repositório ficou só com `main`, que passou a ser o padrão. (O acesso desta sessão não permite trocar o padrão nem apagar branches.)
