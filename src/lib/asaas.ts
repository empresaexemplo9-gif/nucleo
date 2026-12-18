import "server-only";

/**
 * Gateway de pagamento (Asaas): emissão de boleto, Pix e cartão para as cobranças dos clientes da plataforma.
 * Só fica ativo quando ASAAS_API_KEY está definida. Chaves de teste ($aact_hmlg_…) usam o ambiente de testes.
 */
export function asaasConfig() {
  const key = process.env.ASAAS_API_KEY?.trim();
  if (!key) return null;
  const sandbox = !/^\$?aact_prod_/.test(key);
  const base = (process.env.ASAAS_API_URL?.trim() || (sandbox ? "https://api-sandbox.asaas.com/v3" : "https://api.asaas.com/v3")).replace(/\/$/, "");
  return { key, base, sandbox };
}
export const asaasEnabled = () => !!asaasConfig();

export class AsaasError extends Error {}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const cfg = asaasConfig();
  if (!cfg) throw new AsaasError("O gateway de pagamento não está configurado.");
  let res: Response;
  try {
    res = await fetch(cfg.base + path, {
      method,
      headers: { access_token: cfg.key, "Content-Type": "application/json", "User-Agent": "nucleo-crm" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch {
    throw new AsaasError("Não foi possível falar com o Asaas. Tente de novo em instantes.");
  }
  const json = (await res.json().catch(() => null)) as { errors?: { description?: string }[] } | null;
  if (!res.ok) {
    const detail = json?.errors?.map((e) => e.description).filter(Boolean).join(" ");
    throw new AsaasError(res.status === 401 ? "O Asaas recusou a chave de acesso (ASAAS_API_KEY)." : `Asaas: ${(detail || `erro ${res.status}`).slice(0, 180)}`);
  }
  return json as T;
}

export type AsaasPayment = { id: string; status?: string; invoiceUrl?: string; bankSlipUrl?: string; installment?: string; installmentNumber?: number; value?: number; dueDate?: string; externalReference?: string; paymentDate?: string; clientPaymentDate?: string };

export const BILLING_TYPE: Record<string, "BOLETO" | "CREDIT_CARD" | "PIX"> = { BOLETO: "BOLETO", CARD: "CREDIT_CARD", PIX: "PIX" };

export const asaas = {
  createCustomer: (c: { name: string; cpfCnpj: string; email?: string | null; externalReference: string }) => call<{ id: string }>("POST", "/customers", { ...c, email: c.email ?? undefined, notificationDisabled: false }),
  updateCustomer: (id: string, c: { name: string; cpfCnpj: string; email?: string | null }) => call<{ id: string }>("PUT", `/customers/${encodeURIComponent(id)}`, { ...c, email: c.email ?? undefined }),
  createPayment: (p: { customer: string; billingType: string; value: number; dueDate: string; description: string; externalReference: string }) => call<AsaasPayment>("POST", "/payments", p),
  /** Parcelado: o Asaas cria uma cobrança por parcela e devolve a primeira, com o identificador do parcelamento. */
  createInstallments: (p: { customer: string; billingType: string; installmentCount: number; totalValue: number; dueDate: string; description: string; externalReference: string }) => call<AsaasPayment>("POST", "/payments", p),
  installmentPayments: (installment: string) => call<{ data: AsaasPayment[] }>("GET", `/payments?installment=${encodeURIComponent(installment)}&limit=100`),
  updatePayment: (id: string, p: { billingType: string; value: number; dueDate: string; description: string }) => call<AsaasPayment>("PUT", `/payments/${encodeURIComponent(id)}`, p),
  deletePayment: (id: string) => call<{ deleted?: boolean }>("DELETE", `/payments/${encodeURIComponent(id)}`),
  receiveInCash: (id: string, p: { paymentDate: string; value: number }) => call<AsaasPayment>("POST", `/payments/${encodeURIComponent(id)}/receiveInCash`, { ...p, notifyCustomer: false }),
};
