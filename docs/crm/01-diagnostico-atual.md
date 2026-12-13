# 01 · Diagnóstico atual do sistema

Data do diagnóstico: 12 e 13/12/2026. Base: leitura do código de `main`, build de produção e testes no navegador contra um banco local com dados de demonstração.

Cada afirmação abaixo traz o tipo de evidência:

- **[testado]** — executado nesta auditoria (comando ou navegador).
- **[lido]** — conferido por leitura do código, sem execução.
- **[não verificado]** — depende de algo fora do alcance (produção, credenciais de terceiros).

## 1. O que existe

**Tecnologia.** Next.js 16 (App Router e Server Actions), React 19, Tailwind 4, Prisma 6 sobre PostgreSQL, hospedagem na Vercel. Um único aplicativo (monólito), sem serviços separados, sem fila e sem cache distribuído.

**Tamanho.** 213 arquivos TypeScript, cerca de 24.700 linhas, 39 tabelas, 110 ações de servidor. [testado]

**Módulos de produto.**

| Área | O que há |
|---|---|
| Vendas | Funis múltiplos, Kanban e lista, etapas com probabilidade, checklist por etapa, ganho/perda com motivo, produtos no negócio |
| Relacionamento | Contatos, empresas, campos personalizados, etiquetas, importação CSV de contatos, exportação CSV |
| Produtividade | Atividades (lista e calendário), notas, linha do tempo, metas, notificações |
| Propostas e contratos | Propostas com link público e aceite, pedidos com estoque, contratos com assinatura eletrônica e PDF |
| WhatsApp | API oficial da Meta, caixa de conversas, chatbot de menu ou com IA, mensagens automáticas, modelos aprovados |
| Automação | Regras "quando → então" e gatilhos agendados |
| Controle interno | 60 modelos de módulo por segmento (OS, imóveis, clínicas, jurídico, moda, câmbio…), com campos livres, fórmulas, repetição, anexos, formulário público |
| Administração | Multiempresa, marca por cliente (whitelabel), perfis de acesso, convites, superadmin da plataforma |

## 2. O que funciona e foi verificado

- Verificação de tipos, lint e build de produção passam sem erros. [testado]
- As 34 telas e rotas principais abrem sem erro de servidor nem de JavaScript. [testado]
- Os 60 módulos de segmento instalam; as 180 visões (lista, quadro, agenda) e as exportações abrem. Em 30 deles um registro foi criado com sucesso pela interface. [testado]
- Recuperação de senha de ponta a ponta, queda das sessões antigas, horário das atividades no fuso da empresa e navegação do calendário. [testado]
- Isolamento do cadastro: e-mail inventado do domínio da empresa não entra mais. [testado]
- Verificação de assinatura do webhook do WhatsApp (HMAC-SHA256, comparação em tempo constante). [lido]
- Motor de fórmulas dos módulos não usa `eval` e rejeita código. [testado em `tests/logic.test.ts`]

## 3. O que está incompleto ou com defeito conhecido

Itens já corrigidos estão em `20-progresso.md`. Permanecem abertos:

| # | Problema | Evidência | Prioridade |
|---|---|---|---|
| D1 | Anexos acima de ~3 MB falham na Vercel (limite de 4,5 MB por requisição) e ficam gravados dentro do Postgres | [lido] | P0 |
| D2 | Agendador roda uma vez por dia: lembretes "2 h antes" só saem com alguém usando o sistema | [lido] `vercel.json` | P0 |
| D3 | Aceite de proposta não é atômico: se a criação do pedido falhar, a proposta fica aceita sem pedido | [lido] | P0 |
| D4 | Estoque: reativar pedido cancelado não dá baixa; pedido de proposta pode deixar estoque negativo | [lido] | P0 |
| D5 | Agenda: a checagem de horário ocupado ignora a duração e bloqueia prazos jurídicos no mesmo horário | [lido] | P1 |
| D6 | LGPD: nenhuma rotina apaga conversas do WhatsApp nem contas, embora a página pública prometa | [lido] | P0 |
| D7 | Login sem limite de tentativas; convites não expiram; sem verificação de e-mail; sem MFA | [lido] | P0 |
| D8 | Contrato: PDF assinado é regerado a cada download; evidências de assinatura são fracas | [lido] | P1 |
| D9 | Painel e relatórios carregam todos os registros; Kanban corta em 2.000 negócios | [lido] | P1 |
| D10 | Importação CSV só de contatos, sem transação e sem detecção de duplicados | [lido] | P1 |
| D11 | Formulário público pode ser usado para disparar WhatsApp a números de terceiros | [lido] | P1 |
| D12 | O fuso da empresa é uma variável global do processo: empresas de fusos diferentes no mesmo servidor podem ver datas uma da outra | [lido] `src/lib/format.ts` | P1 |
| D13 | Pacote de moda: venda não baixa o estoque por grade; dois estoques que não conversam | [lido] | P2 |
| D14 | Robô de IA do WhatsApp pode responder duas vezes a mensagens seguidas | [lido] | P2 |

## 4. O que está faltando

Ausências confirmadas por busca no código [testado com `grep`]:

- Nenhum teste automatizado existia antes desta auditoria (agora: 8 testes de unidade e um teste de fumaça).
- Nenhuma esteira de integração contínua (`.github` não existe).
- Nenhum log de auditoria, nenhuma lixeira: toda exclusão é definitiva.
- Nenhuma API pública nem webhooks de saída.
- Nenhuma integração de pagamento (Pix, boleto), de e-mail no CRM ou de agenda (Google, Microsoft).
- Nenhuma detecção ou mesclagem de duplicados.
- Nenhuma pontuação de leads, nenhuma distribuição automática de leads além do rodízio do WhatsApp.
- Nenhum agendamento online pelo cliente com horários livres.
- Nenhuma mídia no WhatsApp (imagens e documentos aparecem como "[imagem]").
- Nenhum monitoramento de erros nem métricas de uso.
- Nenhum app instalável (PWA) nem modo sem internet.

## 5. O que pode ser reaproveitado

- **Módulos configuráveis.** O sistema de módulos com campos, fórmulas, status, repetição e formulário público já é um "construtor de objetos". É o ativo mais difícil de copiar e a base natural para objetos personalizados.
- **Whitelabel completo.** Marca, cores, fontes, domínio e nomenclatura por empresa.
- **WhatsApp oficial.** Fila de envio, janela de 24 h, modelos e robô já funcionam.
- **Propostas → pedido → contrato assinado.** Fluxo comercial completo em um só lugar.
- **Automação.** O modelo de regras e o agendador servem de base para um editor visual.

## 6. Riscos

1. **Banco compartilhado entre preview e produção** [não verificado nas variáveis da Vercel, mas consistente com o bloqueio ocorrido no PR 22]. Um branch de teste pode alterar a estrutura do banco dos clientes.
2. **`prisma db push` no build.** Não há histórico de migrações nem reversão; a estrutura do banco muda a cada deploy.
3. **Sem testes de regressão** para as 110 ações de servidor: cada mudança depende de teste manual.
4. **Arquivos no banco.** Crescimento do Postgres e custo de leitura a cada imagem.
5. **Custos de IA e de WhatsApp sem medição por empresa.**

## 7. Notas por categoria

Escala: 0 = ausente; 2 = existe com falhas graves; 4 = funciona no caminho principal; 6 = sólido para pequenas empresas; 8 = comparável aos líderes; 10 = referência. A nota vale para o estado em 13/12/2026, depois das correções desta sessão.

| Categoria | Nota | Critério e evidência |
|---|---|---|
| Arquitetura | 5 | Monólito simples e coerente; sem fila, cache nem migrações versionadas |
| Isolamento entre empresas | 6 | Validação central criada (`src/lib/tenant.ts`); falta teste automatizado de isolamento |
| Autenticação e sessão | 5 | Recuperação de senha e queda de sessão entregues; faltam limite de tentativas, MFA e verificação de e-mail |
| Qualidade de código | 6 | Tipos e lint limpos, um único `TODO`; arquivos de até 1.500 linhas |
| Testes | 1 | 8 testes de unidade e 1 de fumaça; nenhuma ação de servidor coberta |
| Observabilidade | 1 | Só `console.error` |
| Gestão comercial | 6 | Funil, propostas, contratos e metas funcionam; faltam previsão, territórios e comissões |
| Gestão de clientes | 4 | Cadastro e linha do tempo; sem duplicados, sem consentimentos, um telefone por contato |
| Omnichannel | 3 | Só WhatsApp, sem mídia |
| Automação | 4 | Regras lineares; sem ramificações, histórico de execução ou simulação |
| Inteligência artificial | 2 | Só o robô do WhatsApp |
| Relatórios | 4 | Painel e relatórios fixos; sem construtor |
| Personalização | 7 | Módulos, campos, marca e nomenclatura por empresa |
| Experiência mobile | 4 | Layout responsivo; sem app nem modo sem internet [não medido em aparelho] |
| Acessibilidade | 3 | 130 atributos ARIA no código; nenhuma auditoria WCAG executada |
| Documentação | 4 | README bom; esta pasta `docs/crm` criada agora |
