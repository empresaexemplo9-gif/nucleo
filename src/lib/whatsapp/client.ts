import "server-only";
import { assertOutbound } from "../isolation";

/** Cliente mínimo da WhatsApp Cloud API (API oficial da Meta). */
const GRAPH = () => (process.env.WHATSAPP_GRAPH_URL || "https://graph.facebook.com/v23.0").replace(/\/$/, "");

export type WaTemplate = { name: string; lang: string; params: string[]; /** nomes das variáveis, para modelos com parâmetros nomeados ({{nome}}) */ names?: string[] };
/** Modelo aprovado na Meta, pronto para a tela de envio. */
export type WaTemplateInfo = { name: string; lang: string; category: string; body: string; vars: string[]; named: boolean };
export type WaResult = { ok: true; waId: string } | { ok: false; error: string; code?: number; retryable: boolean };

/** Código da Meta para "fora da janela de 24h": só modelos aprovados podem ser enviados. */
export const OUTSIDE_WINDOW = 131047;
/** Código da Meta para "modelo não existe neste idioma". */
const TEMPLATE_MISSING = 132001;

async function call(path: string, token: string, init?: RequestInit) {
  assertOutbound("WhatsApp", GRAPH());
  const res = await fetch(`${GRAPH()}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { res, json };
}

async function post(phoneNumberId: string, token: string, payload: Record<string, unknown>): Promise<WaResult> {
  try {
    const { res, json } = await call(`${phoneNumberId}/messages`, token, { method: "POST", body: JSON.stringify({ messaging_product: "whatsapp", ...payload }) });
    const id = (json?.messages as { id?: string }[] | undefined)?.[0]?.id;
    if (res.ok && id) return { ok: true, waId: id };
    const err = json?.error as { message?: string; code?: number; error_data?: { details?: string } } | undefined;
    const raw = err?.error_data?.details || err?.message || `Erro ${res.status} ao enviar`;
    return {
      ok: false,
      error: (err?.code === TEMPLATE_MISSING ? `Modelo não encontrado na Meta (nome ou idioma não conferem, ou ainda não foi aprovado): ${raw}` : raw).slice(0, 300),
      code: err?.code,
      retryable: res.status === 429 || res.status >= 500,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "Falha de rede", retryable: true };
  }
}

export function sendText(phoneNumberId: string, token: string, to: string, body: string) {
  return post(phoneNumberId, token, { to, type: "text", text: { body: body.slice(0, 4096), preview_url: true } });
}

export function sendTemplate(phoneNumberId: string, token: string, to: string, t: WaTemplate) {
  return post(phoneNumberId, token, {
    to,
    type: "template",
    template: {
      name: t.name,
      language: { code: t.lang || "pt_BR" },
      ...(t.params.length
        ? {
            components: [
              {
                type: "body",
                parameters: t.params.map((text, i) => ({
                  type: "text",
                  ...(t.names?.[i] ? { parameter_name: t.names[i] } : {}),
                  text: text.replace(/\s+/g, " ").slice(0, 1000) || "-",
                })),
              },
            ],
          }
        : {}),
    },
  });
}

/** Confere as credenciais lendo os dados do número na Meta. */
export async function fetchPhoneInfo(phoneNumberId: string, token: string) {
  try {
    const { res, json } = await call(`${phoneNumberId}?fields=display_phone_number,verified_name`, token);
    if (!res.ok) return { ok: false as const, error: ((json?.error as { message?: string })?.message || `Erro ${res.status}`).slice(0, 300) };
    return { ok: true as const, displayPhone: String(json?.display_phone_number ?? ""), name: String(json?.verified_name ?? "") };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Falha de rede" };
  }
}

/** Contas do WhatsApp Business (WABA) que o token alcança, descobertas pelas permissões do próprio token. */
async function businessAccounts(token: string): Promise<string[]> {
  const { json } = await call(`debug_token?input_token=${encodeURIComponent(token)}`, token);
  const scopes = ((json?.data as { granular_scopes?: { scope: string; target_ids?: string[] }[] } | undefined)?.granular_scopes ?? []);
  const ids = scopes.filter((s) => s.scope === "whatsapp_business_management" || s.scope === "whatsapp_business_messaging").flatMap((s) => s.target_ids ?? []);
  return [...new Set(ids)];
}

/** WABA dona do número (memorizada por processo). */
const wabaCache = new Map<string, string>();
async function wabaFor(phoneNumberId: string, token: string): Promise<string | null> {
  const env = process.env.WHATSAPP_WABA_ID;
  if (env) return env;
  const hit = wabaCache.get(phoneNumberId);
  if (hit) return hit;
  const ids = await businessAccounts(token);
  for (const id of ids) {
    const { res, json } = await call(`${id}/phone_numbers?fields=id&limit=100`, token);
    if (!res.ok) continue;
    if (((json?.data as { id: string }[] | undefined) ?? []).some((p) => p.id === phoneNumberId)) {
      wabaCache.set(phoneNumberId, id);
      return id;
    }
  }
  return ids.length === 1 ? ids[0] : null;
}

/** Modelos de mensagem aprovados na conta do número. */
export async function listTemplates(phoneNumberId: string, token: string): Promise<{ ok: true; templates: WaTemplateInfo[] } | { ok: false; error: string }> {
  try {
    const waba = await wabaFor(phoneNumberId, token);
    if (!waba) return { ok: false, error: "Não foi possível identificar a conta do WhatsApp Business deste número. Confira se o token tem a permissão whatsapp_business_management." };
    const out: WaTemplateInfo[] = [];
    let path: string | null = `${waba}/message_templates?fields=name,language,status,category,components,parameter_format&limit=200`;
    for (let page = 0; path && page < 10; page++) {
      const { res, json } = await call(path, token);
      if (!res.ok) return { ok: false, error: ((json?.error as { message?: string })?.message || `Erro ${res.status}`).slice(0, 300) };
      type Raw = { name: string; language: string; status: string; category?: string; parameter_format?: string; components?: { type: string; text?: string }[] };
      for (const t of (json?.data as Raw[] | undefined) ?? []) {
        if (t.status !== "APPROVED") continue;
        const body = t.components?.find((c) => c.type === "BODY")?.text ?? "";
        const vars = [...new Set([...body.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]))];
        const named = t.parameter_format === "NAMED" || vars.some((v) => !/^\d+$/.test(v));
        if (!named) vars.sort((a, b) => Number(a) - Number(b));
        out.push({ name: t.name, lang: t.language, category: t.category ?? "", body, vars, named });
      }
      const next = (json?.paging as { next?: string } | undefined)?.next;
      path = next ? next.replace(/^https?:\/\/[^/]+\/v[\d.]+\//, "") : null;
    }
    out.sort((a, b) => a.name.localeCompare(b.name) || a.lang.localeCompare(b.lang));
    return { ok: true, templates: out };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "Falha de rede" };
  }
}
