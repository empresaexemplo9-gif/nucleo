# 00 · Visão geral e memória do projeto

Este arquivo é o ponto de entrada. Quem (pessoa ou sessão de IA) for continuar o trabalho deve ler este arquivo, depois `20-progresso.md` e `21-proximos-passos.md`.

Última atualização: 13/12/2026.

## Objetivo

Evoluir a plataforma whitelabel de gestão e CRM da DRAP até competir com os melhores produtos do mercado em critérios mensuráveis, começando pelo público onde ela já tem vantagem: pequenas e médias empresas brasileiras atendidas por segmento.

## Tese do produto

A pesquisa (`02-pesquisa-de-mercado.md`) mostrou um espaço vazio: **nenhum concorrente pesquisado combina funil forte, WhatsApp oficial forte e recursos do segmento (agenda, ordem de serviço, cobrança) no mesmo produto**. CRMs horizontais não têm o vertical; verticais têm funil fraco; ferramentas de WhatsApp não têm nenhum dos dois. Esta plataforma já tem os três, em níveis diferentes de maturidade. A estratégia é consolidar essa combinação antes de perseguir paridade com Salesforce ou HubSpot em tudo.

## Estado atual (resumo)

- Sistema em produção na Vercel. O branch padrão do repositório é `principal` (até 17/12/2026 era `main`; os registros antigos desta pasta usam o nome antigo).
- Diagnóstico completo em `01-diagnostico-atual.md`, com notas por categoria.
- Duas rodadas de correção entregues e publicadas: segurança e isolamento; recuperação de senha, fuso horário e formulário público.
- Terceira e quarta rodadas (integridade, aceite atômico, estoque, barreira de deploy e a tela "Meu dia"): ver `20-progresso.md`.

## Como trabalhar neste repositório

- **Branch único:** `principal`. Não criar branches nem PRs. Cada envio publica em produção (decisão do responsável pelo projeto em 13/12/2026). **Atenção:** o branch de produção configurado na Vercel precisa ser `principal`; enquanto ainda for `main`, os envios são espelhados nos dois.
- **Antes de enviar:** `npm run check` (tipos, lint e testes), `npm run test:integration` (com banco local) e `npm run build`.
- **Next.js 16:** ler `AGENTS.md`; a versão tem mudanças em relação às anteriores.
- **Banco:** a estrutura é sincronizada no build por `prisma db push`. Só fazer mudanças aditivas (colunas opcionais, tabelas novas) até existir histórico de migrações (ver ADR-002).
- **Nunca** usar `--accept-data-loss`, apagar dados, expor credenciais ou testar com dados reais de clientes.
- **Idioma:** interface, comentários e documentação em português do Brasil.

## Decisões tomadas

| Decisão | Onde está registrada |
|---|---|
| Manter o monólito modular em Next.js | `adr/001-monolito-modular.md` |
| Migrações versionadas no lugar de `db push` | `adr/002-migracoes-versionadas.md` (aprovada, não implementada) |
| IA assistiva embutida no plano; agentes com teto de gasto | `adr/003-ia-custo-previsivel.md` |
| WhatsApp só pela API oficial da Meta | `adr/004-whatsapp-oficial.md` |
| Conexão do WhatsApp pelo cadastro incorporado, disponível para todas as empresas, com um app e um webhook da plataforma | `20-progresso.md`, rodada 8 |
| Cadastro em empresa existente vira pedido de acesso | Código (`src/actions/auth.ts`) e `20-progresso.md` |

## Decisões pendentes (dependem do responsável pelo projeto)

1. Plano da Vercel (Hobby ou Pro): define a frequência do agendador.
2. Armazenamento de arquivos (Vercel Blob ou S3) para anexos acima de 3 MB.
3. Banco separado para previews.
4. Provedor de cobrança (Pix e boleto) e de e-mail (Resend já suportado no código).
5. Trocar o branch de produção da Vercel para `principal` (*Settings → Environments → Production → Branch Tracking*) e, depois, apagar o branch `main`.

## Mapa da documentação

| Arquivo | Conteúdo |
|---|---|
| `01-diagnostico-atual.md` | Auditoria do sistema, defeitos conhecidos, notas |
| `02-pesquisa-de-mercado.md` | Síntese da pesquisa competitiva |
| `03-matriz-de-concorrentes.md` | Matriz comparativa e referência por categoria |
| `04-dores-do-mercado.md` | As 16 dores, com solução, métrica e prioridade |
| `05-estrategia-de-produto.md` | Posicionamento, diferenciais e as 10 apostas |
| `06-arquitetura.md` | Arquitetura atual, alvo e cenários de capacidade |
| `12-seguranca.md` | Controles implementados e pendentes |
| `13-estrategia-comercial.md` | Planos, preço e economia por cliente (com premissas) |
| `14-roadmap.md` | Fases e ordem de execução |
| `15-backlog.md` | Tarefas priorizadas com critérios de aceitação |
| `17-painel-de-evolucao.md` | Nota atual, meta e lacuna por dimensão |
| `19-ferramentas.md` | Ferramentas de qualidade e como executá-las |
| `20-progresso.md` | O que foi feito e como foi verificado |
| `21-proximos-passos.md` | O que falta, incluindo partes da missão ainda não produzidas |
| `pesquisas/` | Pesquisas completas, com fontes e limitações |
| `adr/` | Registros de decisão de arquitetura |

A numeração segue a estrutura proposta na missão; os números ausentes (07 a 11, 16, 18) ainda não foram escritos e estão listados em `21-proximos-passos.md`.
