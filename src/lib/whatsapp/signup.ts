import "server-only";
import { assertOutbound } from "../isolation";

/**
 * Cadastro incorporado da Meta (Embedded Signup): o cliente conecta o próprio WhatsApp Business ao app da
 * plataforma e volta para o sistema com um código de uso único, que é trocado por um token de acesso.
 *
 * Configuração: META_APP_ID e META_APP_SECRET (app da plataforma na Meta). Sem as duas, o retorno do
 * cadastro é só informativo e a conexão continua manual.
 */
const GRAPH = () => (process.env.WHATSAPP_GRAPH_URL || "https://graph.facebook.com/v23.0").replace(/\/$/, "");

export function signupConfig() {
  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  return appId && appSecret ? { appId, appSecret } : null;
}

type Json = Record<string, unknown> | null;
async function get(path: string, params: Record<string, string>): Promise<{ ok: boolean; status: number; json: Json }> {
  assertOutbound("Meta", GRAPH());
  const res = await fetch(`${GRAPH()}/${path}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(15_000) });
  return { ok: res.ok, status: res.status, json: (await res.json().catch(() => null)) as Json };
}
const errorOf = (json: Json, status: number) => ((json?.error as { message?: string } | undefined)?.message || `Erro ${status}`).slice(0, 300);

/**
 * Troca o código de uso único pelo token de acesso da conta do cliente.
 * O fluxo com página de retorno exige a mesma URL de retorno cadastrada no app; o fluxo em janela não usa.
 * Por isso tenta primeiro com a URL e, se a Meta recusar, sem ela.
 */
export async function exchangeSignupCode(code: string, redirectUri: string | null) {
  const cfg = signupConfig();
  if (!cfg) return { ok: false as const, error: "Cadastro incorporado não configurado" };
  const base = { client_id: cfg.appId, client_secret: cfg.appSecret, code };
  let last = "";
  for (const params of redirectUri ? [{ ...base, redirect_uri: redirectUri }, base] : [base]) {
    try {
      const r = await get("oauth/access_token", params);
      const token = r.json?.access_token;
      if (r.ok && typeof token === "string" && token) return { ok: true as const, token };
      last = errorOf(r.json, r.status);
    } catch (e) {
      last = e instanceof Error ? e.message : "Falha de rede";
    }
  }
  return { ok: false as const, error: last };
}

export type SignupNumber = { id: string; wabaId: string; display: string; name: string };

/**
 * Números de WhatsApp que o token alcança. Antes confere, com a credencial do próprio app, que o token é
 * válido e foi emitido para este app (um token de outro app não pode conectar nada aqui).
 */
export async function numbersOfToken(token: string) {
  const cfg = signupConfig();
  if (!cfg) return { ok: false as const, error: "Cadastro incorporado não configurado" };
  try {
    const dbg = await get("debug_token", { input_token: token, access_token: `${cfg.appId}|${cfg.appSecret}` });
    const data = dbg.json?.data as { is_valid?: boolean; app_id?: string; granular_scopes?: { scope: string; target_ids?: string[] }[] } | undefined;
    if (!dbg.ok || !data?.is_valid) return { ok: false as const, error: `A Meta não confirmou o acesso: ${errorOf(dbg.json, dbg.status)}` };
    if (String(data.app_id) !== cfg.appId) return { ok: false as const, error: "O acesso recebido não pertence a este aplicativo" };
    const wabas = [...new Set((data.granular_scopes ?? []).filter((s) => s.scope === "whatsapp_business_management" || s.scope === "whatsapp_business_messaging").flatMap((s) => s.target_ids ?? []))];
    if (!wabas.length) return { ok: false as const, error: "Nenhuma conta do WhatsApp Business foi compartilhada. Refaça o cadastro e selecione a conta." };
    const numbers: SignupNumber[] = [];
    for (const wabaId of wabas) {
      const r = await get(`${wabaId}/phone_numbers`, { fields: "id,display_phone_number,verified_name", limit: "100", access_token: token });
      for (const p of (r.json?.data as { id: string; display_phone_number?: string; verified_name?: string }[] | undefined) ?? [])
        numbers.push({ id: String(p.id), wabaId, display: p.display_phone_number ?? "", name: p.verified_name ?? "" });
    }
    return { ok: true as const, numbers };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Falha de rede" };
  }
}

/** Inscreve o app na conta do cliente: sem isso, a Meta não entrega as mensagens recebidas ao webhook. */
export async function subscribeApp(wabaId: string, token: string) {
  try {
    assertOutbound("Meta", GRAPH());
    const res = await fetch(`${GRAPH()}/${wabaId}/subscribed_apps`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
    const json = (await res.json().catch(() => null)) as Json;
    return res.ok ? { ok: true as const } : { ok: false as const, error: errorOf(json, res.status) };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Falha de rede" };
  }
}
