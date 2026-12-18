import { MODULE_TEMPLATES, SEGMENT_PACKS } from "./module-templates";

type Policy = { base: readonly string[]; goal: string; extras: string };

/** Curadoria de instalação, não exclusão de módulos nem alteração de planos comerciais. */
export const PACK_POLICY: Readonly<Record<string, Policy>> = {
  servicos: { base: ["ordens-servico","equipamentos"], goal: "Do chamado em campo à OS concluída com histórico do equipamento.", extras: "Manutenção só com carteira recorrente; chamados se houver triagem separada; contratos/financeiro se a equipe for responsável." },
  imobiliaria: { base: ["imoveis","visitas","propostas-imoveis"], goal: "Organiza a carteira, a visita e a negociação antes do fechamento.", extras: "Locações e aluguéis para administradoras; documentos e financeiro conforme a operação." },
  construcao: { base: ["obras","diario-obra","medicoes"], goal: "Liga o que aconteceu no canteiro à medição que precisa de aprovação.", extras: "Estoque, compras e financeiro só quando a equipe controla esses fluxos aqui; documentos se houver gestão central." },
  agro: { base: ["talhoes","aplicacoes"], goal: "Pacote agrícola: liga registros de manejo a talhões e safra.", extras: "Não representa pecuária. Para fazendas exclusivamente pecuárias, manter o geral até validar rebanho, lotes e movimentações; frota, estoque, manutenção e financeiro são opcionais." },
  saude: { base: ["atendimentos"], goal: "Comece com agenda administrativa por profissional, sem dados clínicos.", extras: "Pacotes, estoque, documentos e financeiro conforme a clínica. Prontuário fica fora da instalação pelo pacote até validação própria." },
  beleza: { base: ["agendamentos-beleza"], goal: "Agenda por profissional com serviço, duração e retorno.", extras: "Pacotes para pré-pago, mensalidades para recorrência, estoque para insumos/revenda e financeiro se houver conciliação." },
  academia: { base: ["planos-academia","mensalidades"], goal: "Cobre adesão ao plano, validade e cobrança recorrente.", extras: "Estúdios de turma precisam validar agenda, lotação e presença. Avaliação e treino só para quem usa; restringir dados de saúde." },
  educacao: { base: ["turmas","matriculas"], goal: "Vincula a matrícula à turma e torna a capacidade visível.", extras: "Mensalidades para instituições pagas; ocorrências, colaboradores e financeiro apenas se houver um responsável e processo." },
  juridico: { base: ["processos","prazos-juridicos"], goal: "Dá uma ficha ao caso e um responsável a cada prazo.", extras: "Andamentos, honorários, horas, documentos e financeiro conforme a prática; sem promessa de captura automática ou cálculo legal." },
  moda: { base: ["moda-estoque","pedidos-loja","trocas"], goal: "Cobre venda por variante e pós-venda; evita depender só do total de peças.", extras: "Envios para entrega, malinhas para condicional, lista de espera para reposição. Cliente e estilo, compras, campanhas e financeiro só se usados." },
  cambio: { base: ["cambio-moedas"], goal: "Controle interno inicial de referências, não um sistema regulatório.", extras: "Operações, alertas, caixa e financeiro só após validar processo e aprovação interna. KYC e PLD não são oferecidos no pacote nesta fase." },
  varejo: { base: ["estoque","pedidos-loja"], goal: "Comece com catálogo, estoque e pedidos internos.", extras: "Compras, campanhas, colaboradores e financeiro são opcionais; valide a movimentação de saldo antes de chamar de PDV ou ERP." },
  industria: { base: ["ordens-producao","estoque"], goal: "Controle básico da ordem, do lote e dos materiais.", extras: "Manutenção, compras, patrimônio e frota conforme a fábrica; não promete MRP, custeio ou rastreabilidade industrial completa." },
  seguros: { base: ["apolices"], goal: "Organiza apólices e vencimentos para renovar a carteira.", extras: "Sinistros, documentos e financeiro quando a corretora assume o processo; sinistro já depende da apólice." },
  agencia: { base: ["jobs"], goal: "Um lugar para briefing, entregas e aprovações.", extras: "Horas quando faturadas ou usadas para comparar estimativas; contratos e financeiro se a agência gerencia esses dados." },
  tecnologia: { base: ["assinaturas","onboarding"], goal: "Liga assinatura e implantação à carteira de clientes.", extras: "Chamados, contratos e financeiro quando a equipe precisa; sem apresentar o cadastro como motor de faturamento." },
  consultoria: { base: ["projetos"], goal: "Cobre escopo, entregáveis, responsáveis e prazos.", extras: "Horas para contrato por hora, contratos para vigências e financeiro se não duplicar o controle atual." },
  geral: { base: [], goal: "A empresa já começa com o CRM; instale apenas o controle que falta.", extras: "Chamados, financeiro, patrimônio e documentos ficam disponíveis para escolha; não presumir um fluxo único." },
};

export const SENSITIVE_MODULES: Readonly<Record<string, string>> = {
  "prontuarios": "Validar acesso por profissional, trilha, integridade, retenção e requisitos do conselho aplicável antes de usar com pacientes.",
  "cambio-kyc": "Validar finalidade, campos mínimos, base legal, acesso, retenção e integração com a instituição responsável.",
  "cambio-pld": "Validar governança de PLD, fluxo de revisão e comunicação com a instituição autorizada; não é um canal oficial de comunicação.",
};

const modelByKey = new Map(MODULE_TEMPLATES.map((model) => [model.key, model]));
export const moduleName = (key: string) => modelByKey.get(key)?.name ?? key;
const requiresModuleReview = (key: string) => Object.hasOwn(SENSITIVE_MODULES, key);

/** Só os modelos sem revisão específica aparecem como pedidos de upgrade comuns. */
export function customerUpgradeTemplate(key: string | undefined) {
  return key && !requiresModuleReview(key) ? modelByKey.get(key) : undefined;
}

export function customerUpgradeOptions(installed: Iterable<string>) {
  const have = new Set(installed);
  return MODULE_TEMPLATES.filter((model) => !have.has(model.key) && customerUpgradeTemplate(model.key))
    .map(({ key, name }) => ({ key, name }));
}

export function curatedPack(key: string) {
  const pack = SEGMENT_PACKS.find((item) => item.key === key);
  const policy = PACK_POLICY[key];
  if (!pack || !policy) return undefined;
  return {
    ...pack,
    ...policy,
    optional: pack.modules.filter((k) => !policy.base.includes(k) && !requiresModuleReview(k)),
    sensitive: pack.modules.filter(requiresModuleReview),
  };
}

/** Só vínculos obrigatórios entram automaticamente. Vínculos opcionais continuam opcionais. */
export function planModuleInstall(keys: readonly string[], installed: Iterable<string>) {
  const existing = new Set(installed);
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const missing: string[] = [];
  const requested = new Set(keys);
  function visit(key: string) {
    if (visited.has(key)) return;
    if (visiting.has(key)) throw new Error("O catálogo contém uma dependência circular.");
    const model = modelByKey.get(key);
    if (!model) throw new Error("Modelo de módulo desconhecido.");
    visiting.add(key);
    for (const field of model.fields) if (field.type === "RECORD" && field.required && field.target) visit(field.target);
    visiting.delete(key);
    visited.add(key);
    if (!existing.has(key)) missing.push(key);
  }
  for (const key of requested) visit(key);
  return { missing, dependencies: missing.filter((k) => !requested.has(k)) };
}
