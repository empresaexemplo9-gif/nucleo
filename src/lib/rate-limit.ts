import "server-only";
import { createHmac } from "crypto";
import { headers } from "next/headers";
import { db } from "./db";

/**
 * Limite de tentativas (T-001). O contador fica em tabela do Postgres (`RateLimit`), sem serviço externo.
 * A janela começa na primeira tentativa e cada tentativa é contada de forma atômica ANTES da conferência
 * (senha, envio): pedidos simultâneos recebem contagens diferentes e não passam juntos pelo limite.
 */
export type Rule = { max: number; minutes: number };

export const LIMITS = {
  /** Senha errada para o mesmo e-mail: entrada, cadastro com e-mail já existente, convite e troca de senha. */
  passwordByEmail: { max: 5, minutes: 15 },
  /** Senhas erradas vindas do mesmo endereço, somando todas as contas. */
  passwordByIp: { max: 20, minutes: 15 },
  /** Pedidos de "esqueci minha senha" vindos do mesmo endereço. */
  resetByIp: { max: 10, minutes: 15 },
  /** Cadastros enviados pelo mesmo endereço (um escritório inteiro pode pedir acesso pela mesma rede). */
  signupByIp: { max: 30, minutes: 60 },
  /** Envios do mesmo endereço em um formulário público. */
  formByIp: { max: 5, minutes: 10 },
} as const satisfies Record<string, Rule>;

export type Verdict = { allowed: boolean; minutes: number };
const OPEN: Verdict = { allowed: true, minutes: 0 };

/** Chave do contador: HMAC do escopo e do identificador. E-mail e endereço IP não ficam gravados em claro. */
export function limitKey(scope: string, id: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET não configurado");
  return createHmac("sha256", secret).update(`limite:${scope}:${id}`).digest("hex");
}

/** Acesso ao banco, separado para o teste poder simular a tabela ausente. */
export const store = {
  /** Conta uma tentativa. A janela recomeça quando a anterior já venceu. Devolve a contagem e os minutos que faltam. */
  async hit(key: string, minutes: number) {
    const rows = await db.$queryRaw<{ count: number; minutes: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${key}, 1, (now() AT TIME ZONE 'utc') + make_interval(mins => ${minutes}::int))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'utc') THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'utc') THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
      RETURNING "count", CEIL(EXTRACT(EPOCH FROM ("resetAt" - (now() AT TIME ZONE 'utc'))) / 60)::int AS "minutes"`;
    return rows[0]!;
  },
  /** Devolve uma tentativa: a conferência deu certo. */
  async refund(key: string) {
    await db.rateLimit.updateMany({ where: { key, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
  },
  async clear(key: string) {
    await db.rateLimit.deleteMany({ where: { key } });
  },
};

/**
 * Conta uma tentativa e diz se ela cabe no limite. Se o contador falhar (tabela ainda não criada, banco fora),
 * a tentativa passa e o erro é registrado: o limite nunca pode derrubar a entrada de todo mundo.
 */
export async function attempt(scope: string, id: string, rule: Rule): Promise<Verdict> {
  try {
    const { count, minutes } = await store.hit(limitKey(scope, id), rule.minutes);
    // o banco arredonda o fim da janela ao milissegundo: sem o teto, "faltam 15 minutos" podia sair como 16
    return { allowed: count <= rule.max, minutes: Math.min(rule.minutes, Math.max(1, minutes)) };
  } catch (e) {
    console.error("Limite de tentativas indisponível; a tentativa passou sem contagem", e);
    return OPEN;
  }
}

export const tooMany = (minutes: number) => `Muitas tentativas seguidas. Aguarde ${minutes} ${minutes === 1 ? "minuto" : "minutos"} e tente de novo.`;

/**
 * Endereço que conta para o limite. Em IPv6, quem ataca costuma dispor de um bloco /64 inteiro:
 * o contador vale para o bloco, não para cada endereço dele.
 */
export function ipBucket(ip: string) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1]!;
  if (!ip.includes(":")) return ip;
  const [head = "", tail = ""] = ip.toLowerCase().split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...h, ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/** Endereço de quem fez o pedido, já agrupado. Fora de uma requisição (ou sem o cabeçalho), não há o que contar. */
async function clientAddress() {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0]!.trim().slice(0, 60);
    return ip ? ipBucket(ip) : null;
  } catch {
    return null;
  }
}

/** Limite por endereço para um envio público (cadastro, recuperação de senha). */
export async function attemptByIp(scope: string, rule: Rule): Promise<Verdict> {
  const ip = await clientAddress();
  return ip ? attempt(scope, ip, rule) : OPEN;
}

const normalize = (email: string) => email.trim().toLowerCase();

/**
 * Guarda de toda conferência de senha. Conta a tentativa (por e-mail e por endereço) antes de olhar a senha:
 * depois de 5 erros em 15 minutos, a 6ª é recusada sem consultar a senha, mesmo que esteja certa.
 * O e-mail é contado exista ou não a conta, para a resposta não revelar quem tem cadastro.
 */
export async function guardPassword(email: string) {
  const ip = await clientAddress();
  // o endereço vem primeiro: depois de barrado, ele não cria mais contadores de e-mail (a tabela não cresce sem fim)
  const byIp = ip ? await attempt("senha-ip", ip, LIMITS.passwordByIp) : OPEN;
  const byEmail = byIp.allowed ? await attempt("senha", normalize(email), LIMITS.passwordByEmail) : OPEN;
  const over = [byIp, byEmail].find((v) => !v.allowed);
  return {
    /** Mensagem de recusa, ou null quando a tentativa pode seguir para a conferência da senha. */
    refusal: over ? tooMany(over.minutes) : null,
    /** A senha conferiu: zera o contador do e-mail e devolve a tentativa ao endereço (só os erros contam para ele). */
    async passed() {
      try {
        await store.clear(limitKey("senha", normalize(email)));
        if (ip) await store.refund(limitKey("senha-ip", ip));
      } catch (e) {
        console.error("Limite de tentativas indisponível ao liberar o contador", e);
      }
    },
  };
}

/** Senha redefinida pelo link: a conta volta a poder entrar na hora. */
export async function clearPasswordAttempts(email: string) {
  try {
    await store.clear(limitKey("senha", normalize(email)));
  } catch (e) {
    console.error("Limite de tentativas indisponível ao liberar o contador", e);
  }
}

/** Limpeza diária (agendador): contadores vencidos há mais de um dia. */
export async function purgeExpiredLimits() {
  try {
    await db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 86_400_000) } } });
  } catch (e) {
    console.error("Limpeza do limite de tentativas falhou", e);
  }
}
