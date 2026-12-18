import "server-only";
import type { ActionResult } from "@/components/use-action";
import { localToUtc } from "@/lib/zoned";

export function fail(error: unknown): ActionResult {
  // redirecionamentos do Next (sessão expirada, acesso suspenso) precisam seguir adiante, não virar mensagem de erro
  if (error && typeof error === "object" && "digest" in error && String((error as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw error;
  const msg = error instanceof Error ? error.message : String(error);
  return { ok: false, error: msg.length > 200 ? "Não foi possível concluir a ação." : msg };
}

export function str(fd: FormData, k: string) {
  const v = fd.get(k);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

export function numOr(fd: FormData, k: string, d = 0) {
  const v = str(fd, k);
  if (v == null) return d;
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : d;
}

/** Aceita "1234.56", "1.234,56", "1234,56" e "1.200" (milhar). */
export function moneyOf(fd: FormData, k: string) {
  const v = str(fd, k);
  if (v == null) return 0;
  const cleaned = v.replace(/[^\d.,-]/g, "");
  // "1.200" e "1.234.567" são milhares (padrão brasileiro); "12.5" segue decimal
  const thousands = /^-?\d{1,3}(\.\d{3})+$/.test(cleaned);
  const n = cleaned.includes(",") || thousands ? Number(cleaned.replace(/\./g, "").replace(",", ".")) : Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Data de formulário. "AAAA-MM-DD" vira meio-dia UTC (o mesmo dia em qualquer fuso do Brasil);
 * "AAAA-MM-DDTHH:MM" é a hora local da empresa e precisa do fuso para virar o instante correto.
 */
export function dateOf(fd: FormData, k: string, timeZone?: string) {
  const v = str(fd, k);
  if (!v) return null;
  if (timeZone && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return localToUtc(v, timeZone);
  const d = new Date(v.length === 10 ? v + "T12:00:00Z" : v);
  return isNaN(d.getTime()) ? null : d;
}

export function tagsOf(fd: FormData, k = "tags") {
  return fd
    .getAll(k)
    .flatMap((v) => String(v).split(","))
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Lê campos personalizados enviados como cf_<chave>. */
export function customFieldsOf(fd: FormData) {
  const out: Record<string, string | string[]> = {};
  for (const key of new Set(Array.from(fd.keys()))) {
    if (!key.startsWith("cf_")) continue;
    const all = fd.getAll(key).map(String);
    out[key.slice(3)] = all.length > 1 ? all : all[0];
  }
  return out;
}
