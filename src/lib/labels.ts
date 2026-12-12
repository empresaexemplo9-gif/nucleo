export type EntityLabel = { singular: string; plural: string };
export type Labels = {
  deal: EntityLabel;
  contact: EntityLabel;
  company: EntityLabel;
  activity: EntityLabel;
  product: EntityLabel;
  pipeline: EntityLabel;
};

export const DEFAULT_LABELS: Labels = {
  deal: { singular: "Negócio", plural: "Negócios" },
  contact: { singular: "Contato", plural: "Contatos" },
  company: { singular: "Empresa", plural: "Empresas" },
  activity: { singular: "Atividade", plural: "Atividades" },
  product: { singular: "Produto", plural: "Produtos" },
  pipeline: { singular: "Funil", plural: "Funis" },
};

export function resolveLabels(raw: unknown): Labels {
  const out = structuredClone(DEFAULT_LABELS);
  if (raw && typeof raw === "object") {
    for (const key of Object.keys(out) as (keyof Labels)[]) {
      const v = (raw as Record<string, Partial<EntityLabel>>)[key];
      if (v?.singular) out[key].singular = v.singular;
      if (v?.plural) out[key].plural = v.plural;
    }
  }
  return out;
}

/** Itens do CRM que o superadmin adiciona ou remove direto pelo menu e pelas páginas. */
export const CRM_FEATURES = ["activities", "products", "proposals", "orders", "contracts", "whatsapp", "companies", "reports", "goals", "automations", "aiBot"] as const;
export type CrmFeature = (typeof CRM_FEATURES)[number];

export type OrgSettings = {
  visibility: "ALL" | "OWN";
  modules: {
    activities: boolean;
    products: boolean;
    proposals: boolean;
    orders: boolean;
    contracts: boolean;
    whatsapp: boolean;
    companies: boolean;
    reports: boolean;
    goals: boolean;
    automations: boolean;
    /** Chatbot com IA no WhatsApp (usa a chave de IA da plataforma) */
    aiBot: boolean;
  };
  requireLostReason: boolean;
  weekStartsOn: 0 | 1;
  /** Personalização visual (whitelabel) */
  brand: { font?: string; serifFont?: string; surface?: string; radius?: string; preset?: string; custom?: import("./theme-presets").ThemeCustom };
};

export const DEFAULT_SETTINGS: OrgSettings = {
  visibility: "ALL",
  modules: { activities: true, products: true, proposals: true, orders: true, contracts: true, whatsapp: true, companies: true, reports: true, goals: true, automations: true, aiBot: false },
  requireLostReason: true,
  weekStartsOn: 1,
  brand: {},
};

export function resolveSettings(raw: unknown): OrgSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<OrgSettings>;
  return {
    ...DEFAULT_SETTINGS,
    ...r,
    modules: { ...DEFAULT_SETTINGS.modules, ...(r.modules ?? {}) },
    brand: { ...(r.brand ?? {}) },
  };
}
