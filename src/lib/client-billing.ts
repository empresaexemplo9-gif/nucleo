/** Regras e rótulos da cobrança dos clientes da plataforma (sem acesso a banco: usado no servidor e na tela). */

export const CHARGE_KINDS: Record<string, string> = { SETUP: "Implantação", MONTHLY: "Mensalidade", UPGRADE: "Módulo novo", OTHER: "Outro" };
export const CHARGE_METHODS: Record<string, string> = { BOLETO: "Boleto", CARD: "Cartão", PIX: "Pix" };
export const ACCOUNT_STATUS: Record<string, string> = { PENDING: "Aguardando liberação", ACTIVE: "Ativo", SUSPENDED: "Suspenso" };
export const REQUEST_TYPES: Record<string, string> = { MESSAGE: "Mensagem", MEETING: "Reunião", SUPPORT: "Suporte", UPGRADE: "Upgrade de módulo", CUSTOM: "Módulo personalizado" };
export const REQUEST_STATUS: Record<string, string> = { OPEN: "Aguardando a DRAP", ANSWERED: "Respondida", SCHEDULED: "Agendada", DONE: "Concluída", CANCELED: "Cancelada" };
/** Limite de parcelas por forma de pagamento. */
export const MAX_INSTALLMENTS: Record<string, number> = { BOLETO: 24, CARD: 12, PIX: 12 };

/**
 * Divide um valor em parcelas iguais, em centavos. A diferença de arredondamento vai para a última parcela,
 * de modo que a soma seja sempre exatamente o total (R$ 100,00 em 3x = 33,33 + 33,33 + 33,34).
 */
export function splitInstallments(total: number, count: number): number[] {
  const n = Math.max(1, Math.floor(count));
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? cents - base * (n - 1) : base) / 100);
}

/**
 * Vencimentos mensais a partir do primeiro ("AAAA-MM-DD"), mantendo o dia. Em meses mais curtos o vencimento
 * cai no último dia (31 → 28 em fevereiro) e volta ao dia original no mês seguinte.
 */
export function monthlyDueDates(first: string, count: number): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(first);
  if (!m) return [];
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  return Array.from({ length: Math.max(1, Math.floor(count)) }, (_, i) => {
    const last = new Date(Date.UTC(y, mo + i + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, mo + i, Math.min(d, last))).toISOString().slice(0, 10);
  });
}

/** Situação exibida: uma cobrança em aberto com vencimento anterior a hoje está em atraso. */
export function chargeState(c: { status: string; dueAt: Date | string }, todayKey: string): "PAID" | "CANCELED" | "OVERDUE" | "OPEN" {
  if (c.status === "PAID" || c.status === "CANCELED") return c.status;
  return new Date(c.dueAt).toISOString().slice(0, 10) < todayKey ? "OVERDUE" : "OPEN";
}
export const CHARGE_STATE: Record<string, { label: string; color: string }> = {
  PAID: { label: "Paga", color: "var(--ok)" },
  OPEN: { label: "Em aberto", color: "var(--accent)" },
  OVERDUE: { label: "Em atraso", color: "var(--err)" },
  CANCELED: { label: "Cancelada", color: "var(--muted)" },
};
