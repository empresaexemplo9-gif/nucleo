/**
 * Isolamento de ambientes que não são produção (prévias da Vercel, cópias de homologação).
 *
 * Em ambiente isolado:
 *  - o agendador da aplicação não roda (nem pelo cron, nem por página autenticada);
 *  - nada sai para serviços reais (WhatsApp, e-mail, Asaas): só endereços locais de simuladores são aceitos;
 *  - a aplicação só abre o banco se alguém declarou, naquele ambiente, que o banco NÃO é o de produção.
 *
 * Uma prévia da Vercel é isolada por padrão. NUCLEO_ISOLADO=1 força o isolamento em qualquer lugar.
 */
type Env = Record<string, string | undefined>;

export function isolated(env: Env = process.env) {
  if (env.NUCLEO_ISOLADO === "1") return true;
  return !!env.VERCEL_ENV && env.VERCEL_ENV !== "production";
}

const LOCAL = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** Em ambiente isolado, só simuladores locais recebem chamadas. Lança erro para qualquer outro destino. */
export function assertOutbound(service: string, url: string, env: Env = process.env) {
  if (!isolated(env)) return;
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    /* endereço inválido: tratado como externo */
  }
  if (!LOCAL.has(host)) throw new Error(`Ambiente isolado: envio para ${service} bloqueado.`);
}

/**
 * Trava do banco em ambiente isolado. Variáveis herdadas de produção não bastam: o ambiente precisa declarar
 * NUCLEO_BANCO_ISOLADO com o identificador do banco de teste (o que o provedor mostra, ex.: o endpoint do Neon),
 * e esse identificador precisa aparecer no endereço efetivamente usado. Sem isso, a aplicação não abre o banco.
 * A declaração não substitui a conferência no provedor; ela impede que uma prévia use o banco por herança.
 */
export function databaseGuard(env: Env = process.env): string | null {
  if (!isolated(env)) return null;
  const url = env.CRM_DATABASE_URL || env.DATABASE_URL || "";
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return "Ambiente isolado: endereço do banco ausente ou inválido.";
  }
  if (LOCAL.has(host) || host === "postgres") return null; // banco descartável local
  const declared = env.NUCLEO_BANCO_ISOLADO?.trim();
  if (!declared || declared.length < 6) return "Ambiente isolado sem banco próprio declarado (NUCLEO_BANCO_ISOLADO). A aplicação não abre o banco para não tocar em produção.";
  if (!host.includes(declared)) return "Ambiente isolado: o banco configurado não é o declarado em NUCLEO_BANCO_ISOLADO.";
  const forbidden = env.NUCLEO_BANCO_PRODUCAO?.trim();
  if (forbidden && host.includes(forbidden)) return "Ambiente isolado apontando para o banco de produção.";
  return null;
}
