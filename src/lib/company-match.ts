import "server-only";
import { db } from "./db";
import { slugify } from "./format";

/** Sufixos societários e palavras que não diferenciam uma empresa da outra. */
const NOISE = new Set(["ltda", "limitada", "me", "mei", "epp", "eireli", "sa", "s-a", "cia", "companhia", "slu", "ss"]);

/** Chave do nome da empresa: sem acento, pontuação, maiúsculas e sufixos como LTDA, ME, S/A. */
export function companyKey(name: string) {
  return slugify(name.replace(/\bs\s*\/\s*a\b/gi, "sa"))
    .split("-")
    .filter((w) => w && !NOISE.has(w))
    .join("-");
}

/** Empresa já cadastrada com o mesmo nome (a mais antiga, se houver mais de uma). */
export async function findCompanyByName(name: string) {
  const key = companyKey(name);
  if (!key) return null;
  const first = key.split("-")[0]!;
  const candidates = await db.organization.findMany({
    where: { OR: [{ slug: { startsWith: first } }, { name: { contains: first, mode: "insensitive" } }] },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
    take: 200,
  });
  return candidates.find((o) => companyKey(o.name) === key) ?? null;
}
