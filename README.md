# Plataforma whitelabel de gestão interna com CRM integrado

Sistema de **controle interno com CRM integrado** para empresas de diversos segmentos, multiempresa e **100% whitelabel**, pronto para rodar na **Vercel**. A plataforma não exibe marca própria: cada cliente usa **seu nome, logotipo, paleta de cores e fontes**, além de funis, etapas, campos, nomenclatura, equipe e automações próprios.

A única referência à desenvolvedora é a assinatura **"Desenvolvido por DRAP"** no rodapé (`src/components/drap-signature.tsx`).

## Funcionalidades

**Vendas**
- Funil Kanban com arrastar e soltar, totais e valor ponderado por etapa, zonas de **Ganho/Perdido** ao arrastar
- Vários funis por empresa (ex.: Vendas, Renovação, Pós-venda) e visualização em **lista** com ordenação e ações em massa
- Etapas com cor, probabilidade e **alerta de negócio parado** (dias sem movimentação)
- Ficha do negócio: barra de etapas clicável, ganhar/perder (com motivo)/reabrir, produtos com quantidade e desconto (recalcula o valor), contato/empresa, WhatsApp em um clique
- Linha do tempo completa: notas (fixáveis), atividades e histórico de alterações

**Relacionamento**
- Contatos (ciclo de vida, origem, aniversário, WhatsApp) e Empresas (CNPJ, porte, segmento, endereço)
- Importação de contatos por **CSV** (cria empresas automaticamente) e exportação CSV de contatos, empresas e negócios
- Busca global (**Ctrl/Cmd + K**) e criação rápida de qualquer registro

**Produtividade**
- Atividades (ligação, reunião, tarefa, e-mail, prazo, almoço, WhatsApp) em lista agrupada por dia ou **calendário mensal**, com atrasadas destacadas
- **Automações** “quando… então…”: ao criar, mudar de etapa, ganhar ou perder → criar atividade, etiqueta, responsável, nota ou ciclo de vida
- **Lembretes e follow-ups agendados**: compromisso se aproximando, proposta sem resposta, negócio parado, vencimento de registros dos módulos e aniversário → WhatsApp ao cliente, aviso à equipe, atividade ou nota

**WhatsApp (API oficial da Meta)**
- Cada empresa conecta o próprio número em *Configurações → WhatsApp* (credenciais cifradas no banco)
- Mensagens automáticas com variáveis (`{nome}`, `{negocio}`, `{data}`, `{link}`…), atraso configurável, cancelamento se o cliente responder ou o negócio sair da etapa, horário comercial e descadastro pelo cliente (**SAIR**)
- **Chatbot**: menu de respostas prontas ou assistente com IA (Claude) que usa as informações da empresa; transfere para a equipe e avisa o responsável
- **Caixa de conversas** (`/whatsapp`): histórico, resposta manual, status de entrega/leitura e mensagens agendadas
- Números desconhecidos viram leads automaticamente
- **Metas** mensais (receita, negócios ganhos, atividades) por empresa ou vendedor

**Gestão**
- Painel com pipeline, previsão ponderada, conversão, ticket médio, ciclo de venda, meta, ranking e negócios parados
- Relatórios: funil de conversão, receita 12 meses, desempenho por vendedor, motivos de perda, origens, atividades e previsão de fechamento

**Controle interno por segmento (Configurações → Módulos)**
- Módulos com campos livres, fluxo de status, lista, quadro Kanban e **agenda mensal** (filtrável por profissional/responsável)
- Tipos de campo: texto, número, moeda, data, **data e hora** (com bloqueio de horário duplicado por responsável), listas, **checklist**, **cálculo automático** (fórmulas com `{campos}`, `min`, `max`, `arred`, `abs`) e **vínculo entre módulos** (a ficha mostra os registros vinculados e cria um novo já ligado)
- **Repetição**: ao concluir uma mensalidade, manutenção, renovação ou aluguel, o próximo é criado com o prazo avançado
- **Fotos e anexos** em cada registro (a primeira imagem é a capa)
- **Formulário público** por módulo (pedido, agendamento, pré-matrícula, chamado): cria o registro, cadastra o contato e avisa a equipe
- Automações de módulo: registro criado, mudou de status e lembrete X dias ou **X horas** antes do horário marcado, com os campos do registro como variáveis (`{rastreio}`, `{placa}`…)
- **Feed XML (VRSync)** do módulo de imóveis para ZAP Imóveis, VivaReal e OLX
- “Atualizar do modelo” e “Atualizar pacote” (em Configurações → Módulos) levam as novidades para módulos já instalados, sem apagar personalizações, e recalculam os campos automáticos dos registros existentes

| Pacote | Módulos | Referências de mercado |
|---|---|---|
| Serviços e assistência técnica | OS (agenda do técnico, checklist, peças, total calculado, aceite, nota), equipamentos dos clientes, manutenções preventivas/PMOC com repetição, chamados, contratos | Auvo, Field Control |
| Imobiliária | Imóveis (fotos, características, valor do m², exclusividade, publicação em portais), visitas, propostas com documentação e comissão, contratos de locação com repasse, aluguéis a receber | Jetimob, Kenlo, Vista |
| Construção e obras | Obras (orçado x realizado, custo/m², avanço), diário de obra (RDO), medições com retenção | Sienge, Obra Prima |
| Saúde e clínicas | Agenda por profissional (convênio, guia, retorno), prontuário eletrônico restrito à equipe, pacotes de sessões | iClinic, Feegow |
| Beleza e estética | Agenda do salão com comissão, pacotes, cobranças recorrentes | Trinks, Avec |
| Academias e estúdios | Alunos e planos, avaliações físicas (IMC, RCQ, massa magra), fichas de treino, mensalidades | Tecnofit, EVO |
| Educação | Turmas com vagas livres, matrículas (captação, documentos, bolsa), mensalidades, ocorrências | Sponte, Proesc |
| Jurídico | Processos (CNJ, fase, êxito), prazos e audiências, andamentos/publicações, honorários, horas | Astrea, ADVBOX, Projuris |
| Corretora de seguros | Apólices (vigência, prêmio, comissão), sinistros | Segfy, Agger |
| Loja de roupas e acessórios | Produtos com **grade tamanho × cor**, fotos e status de estoque automático; pedidos com cupom, cashback e separação; clientes e estilo (tamanhos, cores, ticket médio, nível de fidelidade); **malinhas (condicional)**; lista de espera; trocas; envios; compras por coleção; campanhas com ROI. Visual editorial com **vitrine de fotos** | Linx, Dapic, Nuvemshop, Shopify |
| Agência, SaaS, consultoria, agro, indústria e varejo | Jobs, assinaturas (MRR/ARR, saúde), implantações, timesheet, aplicações por talhão, ordens de produção, estoque com margem e reposição | Operand, Aegro |

**Whitelabel e personalização (Configurações → Marca e geral)**
- Estúdio de marca: envio do logotipo/identidade oficial com extração automática da paleta
- Personalização livre: cores (com aviso de contraste), tom de fundo, cantos, fonte principal e de destaque
- Gerador de logotipo genérico (monograma) para quem ainda não tem marca; sem logo, exibe as iniciais na cor da empresa
- Nome, moeda, idioma e fuso — por empresa; título da aba e favicon com o nome e o logo do cliente
- **Nomenclatura livre**: renomeie “Negócios” para “Imóveis”, “Matrículas”, “Projetos”…
- **Campos personalizados** (texto, número, moeda, data, lista, múltipla escolha, sim/não, link, e-mail, telefone) para negócios, contatos e empresas
- Domínio próprio por empresa (a tela de login exibe a marca do cliente) ou `/login?org=slug`
- Módulos liga/desliga (empresas, produtos, metas, automações), etiquetas coloridas, motivos de perda
- Usuários com perfis (Proprietário, Administrador, Gestor, Vendedor, Somente leitura), convites por link e visibilidade “apenas os próprios registros” para vendedores
- **Esqueci minha senha**: link de uso único por e-mail (60 min) ou gerado por um administrador em *Usuários*; trocar a senha encerra as sessões abertas em outros aparelhos
- Multiempresa: um usuário pode participar de várias empresas e alternar entre elas
- Cadastro com o nome de uma empresa já existente vira **pedido de acesso**, aprovado pela administração em *Usuários* (o e-mail não é verificado, então não há entrada automática pelo domínio)
- Modo claro/escuro e layout responsivo

## Stack

Next.js 16 (App Router, Server Actions) · React 19 · Tailwind CSS 4 · Prisma 6 · PostgreSQL · dnd-kit · Recharts · JWT (jose) + bcrypt

## Deploy na Vercel (passo a passo)

1. Importe este repositório em **vercel.com/new**.
2. No projeto, abra **Storage → Create Database → Neon (Postgres)** e conecte ao projeto. A Vercel cria `DATABASE_URL` e `DATABASE_URL_UNPOOLED` automaticamente.
3. Em **Settings → Environment Variables**, adicione:
   - `AUTH_SECRET` — uma chave longa e aleatória (`openssl rand -base64 32`)
   - `NEXT_PUBLIC_APP_NAME` — nome neutro exibido no login quando nenhuma empresa é identificada (opcional, padrão "Gestão & CRM")
   - `ALLOW_SIGNUP` — `false` para impedir que qualquer pessoa crie empresas (opcional)
   - `SUPERADMIN_EMAILS` — e-mails do superadmin da plataforma, separados por vírgula. Por segurança, o cadastro público não cria a conta de um e-mail de superadmin; numa instalação nova, defina `ALLOW_SUPERADMIN_SIGNUP=true` só durante o primeiro cadastro e remova em seguida
   - `CRON_SECRET` — protege o agendador de lembretes e follow-ups (`openssl rand -hex 32`)
   - `ANTHROPIC_API_KEY` — só se for oferecer o chatbot com IA (opcional)
   - `RESEND_API_KEY` e `EMAIL_FROM` — envio do e-mail de "Esqueci minha senha" pelo [Resend](https://resend.com) (opcional; sem elas, um administrador gera o link em *Usuários → Redefinir senha*)
4. Aplique a estrutura do banco **antes** do deploy, de uma máquina com acesso ao banco: `npm run db:plano` mostra o que muda e `npm run db:aplicar -- --confirmar=<banco@servidor>` aplica (ver `docs/crm/23-publicacao-e-banco.md`). O build não toca no banco.
5. Faça o deploy.
5. Acesse `/register` e crie a primeira empresa — funil, etapas e motivos de perda já vêm configurados.

> Usando outro Postgres (Supabase, RDS…)? Defina `DATABASE_URL` e `DATABASE_URL_UNPOOLED` (pode ser a mesma URL).
> Se o projeto já tiver outro banco conectado, defina `CRM_DATABASE_URL` (e opcionalmente `CRM_DATABASE_URL_UNPOOLED`): elas têm prioridade sobre `DATABASE_URL`.

**Agendador (lembretes, follow-ups e mensagens agendadas):** `vercel.json` chama `/api/cron/automations` uma vez por dia, que é o limite do plano Hobby da Vercel. No plano Pro, troque o `schedule` para `*/5 * * * *`; no Hobby, aponte um agendador externo (cron-job.org, GitHub Actions…) para a mesma URL a cada 5 minutos, enviando o cabeçalho `Authorization: Bearer <CRON_SECRET>`. Como complemento, a fila também é processada enquanto alguém usa o sistema.

**WhatsApp pelo cadastro incorporado (recomendado):** com `META_APP_ID`, `META_APP_SECRET`, `META_SIGNUP_URL` e `WHATSAPP_VERIFY_TOKEN` definidos, toda empresa — as atuais e as novas — ganha em *Ajustes → WhatsApp* o botão **Conectar com a Meta**. O administrador faz o cadastro na Meta, volta para o sistema e confirma o número; o app da plataforma é inscrito na conta dele e um único webhook atende todas as empresas. A URL de retorno a cadastrar na Meta é `https://<seu-domínio>/settings/whatsapp`.

**WhatsApp com app próprio (manual):** o webhook a cadastrar no app da Meta é `https://<seu-domínio>/api/public/whatsapp/webhook`; o token de verificação aparece em *Configurações → WhatsApp* depois de conectar. Fora da janela de 24h desde a última mensagem do cliente, a Meta só aceita **modelos aprovados** — informe o nome do modelo na automação.

**Domínio por cliente (whitelabel):** adicione o domínio do cliente em *Settings → Domains* da Vercel e informe o mesmo domínio em *Configurações → Marca* dentro da empresa do cliente.

## Rodando localmente

```bash
cp .env.example .env      # ajuste DATABASE_URL e AUTH_SECRET
npm install
npm run db:plano          # mostra o destino e o SQL (não altera nada)
npm run db:aplicar -- --confirmar=<banco@servidor>   # cria/atualiza as tabelas
npm run db:seed           # (opcional) dados de demonstração
npm run dev
```

Login de demonstração após o seed: `demo@nucleo.app` / `demo1234`.

## Estrutura

```
prisma/schema.prisma        modelo de dados (multi-tenant por organização)
prisma/seed.ts              dados de demonstração
src/actions/                Server Actions (negócios, CRM, configurações, autenticação)
src/app/(auth)/             login, cadastro e convites (com a marca da empresa)
src/app/(app)/              painel, negócios, contatos, empresas, atividades, produtos, relatórios, configurações
src/app/api/                busca rápida, exportação CSV, health check, logout, cron e webhook do WhatsApp
src/lib/whatsapp/           cliente da API da Meta, fila de envio, chatbot e assistente com IA
src/lib/scheduler.ts        gatilhos agendados (lembretes e follow-ups)
src/components/             UI, formulários, Kanban, linha do tempo, gráficos
src/lib/                    auth, permissões, rótulos, automações, métricas, formatação
src/proxy.ts                proteção de rotas
```

## Titularidade e licença

Software proprietário desenvolvido e distribuído por **DRAP INTELIGENCIA DE MERCADO LTDA** (nome fantasia DRAP SOLUCOES PERSONALIZADAS), CNPJ 64.759.314/0001-55, Goiânia/GO. Todos os direitos reservados; uso somente mediante contrato com a DRAP. Veja `LICENSE`.
