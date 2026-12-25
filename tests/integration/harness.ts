/**
 * Base dos testes de integração: roda as ações de servidor fora do Next, com sessão simulada,
 * contra um banco de TESTE. Recusa-se a rodar em banco que não seja local.
 */
import { mock } from "node:test";

function localPostgres(value: string | undefined) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return ["postgres:", "postgresql:"].includes(url.protocol) && ["localhost", "127.0.0.1", "postgres"].includes(url.hostname);
  } catch {
    return false;
  }
}
export const LOCAL_DB = localPostgres(process.env.CRM_DATABASE_URL || process.env.DATABASE_URL);
if (!LOCAL_DB) {
  console.error("Testes de integração só rodam contra banco local (URL efetiva do Prisma apontando para localhost). Nada foi executado.");
  process.exit(process.env.CI ? 1 : 0);
}
process.env.AUTH_SECRET ??= "segredo-apenas-para-testes-locais-0123456789";

/** Cookies da "requisição" atual: trocar a sessão é trocar o conteúdo deste mapa. */
const jar = new Map<string, string>();
/** Cabeçalhos da "requisição" atual: `setHeader("x-forwarded-for", "10.1.2.3")` simula o endereço de quem chama. */
const requestHeaders = new Map<string, string>([["host", "localhost"]]);
mock.module("next/headers", {
  namedExports: {
    cookies: async () => ({ get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string) => void jar.delete(k) }),
    headers: async () => new Headers([...requestHeaders]),
  },
});
mock.module("next/cache", { namedExports: { revalidatePath: () => {}, revalidateTag: () => {} } });
mock.module("next/navigation", {
  namedExports: {
    redirect: (to: string) => {
      throw new Error(`REDIRECT:${to}`);
    },
    notFound: () => {
      throw new Error("NOT_FOUND");
    },
  },
});
mock.module("server-only", { defaultExport: {} });

type Db = (typeof import("../../src/lib/db"))["db"];
/** Preenchidos por `load()`: os módulos do sistema só podem ser importados depois de registrar as simulações acima. */
export let db: Db;
let signSession: (typeof import("../../src/lib/session"))["signSession"];
let SESSION_COOKIE: string;
let setupOrganization: (typeof import("../../src/lib/defaults"))["setupOrganization"];

export async function load() {
  ({ db } = await import("../../src/lib/db"));
  ({ signSession, SESSION_COOKIE } = await import("../../src/lib/session"));
  ({ setupOrganization } = await import("../../src/lib/defaults"));
}

/** Passa a agir como este usuário, dentro desta empresa. */
export async function actAs(userId: string, orgId: string) {
  jar.set(SESSION_COOKIE, await signSession({ uid: userId, oid: orgId }));
}

/** Define (ou remove, com null) um cabeçalho das próximas chamadas. */
export function setHeader(name: string, value: string | null) {
  if (value == null) requestHeaders.delete(name);
  else requestHeaders.set(name, value);
}

export function form(values: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

// única por processo: os arquivos de teste rodam em paralelo e a limpeza apaga tudo o que termina com a etiqueta.
// Só com o relógio, dois arquivos iniciados no mesmo instante apagavam as empresas um do outro.
const tag = `itest-${Date.now().toString(36)}-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;

/** Empresa de teste com dono, vendedor, funil e um registro de cada tipo. */
export async function makeOrg(name: string, settings: Record<string, unknown> = {}) {
  const org = await db.organization.create({ data: { name: `${name} ${tag}`, slug: `${name.toLowerCase()}-${tag}`, settings: settings as object } });
  const mkUser = (label: string) => db.user.create({ data: { name: `${label} ${name}`, email: `${label}.${name}.${tag}@teste.local`.toLowerCase(), passwordHash: "x" } });
  const owner = await mkUser("dono");
  const seller = await mkUser("vendedor");
  const ownerMembership = await db.membership.create({ data: { userId: owner.id, orgId: org.id, role: "OWNER" } });
  const sellerMembership = await db.membership.create({ data: { userId: seller.id, orgId: org.id, role: "SALES" } });
  const pipeline = await db.$transaction((tx) => setupOrganization(tx, org.id));
  const stages = await db.stage.findMany({ where: { pipelineId: pipeline.id }, orderBy: { position: "asc" } });
  const open = stages.filter((s) => s.type === "OPEN");
  const company = await db.company.create({ data: { orgId: org.id, name: `Cliente ${name}`, ownerId: owner.id } });
  const contact = await db.contact.create({ data: { orgId: org.id, name: `Contato ${name}`, phone: "11999990000", ownerId: owner.id, companyId: company.id } });
  const deal = await db.deal.create({ data: { orgId: org.id, title: `Negócio ${name}`, value: 1000, pipelineId: pipeline.id, stageId: open[0]!.id, ownerId: owner.id, contactId: contact.id, companyId: company.id } });
  const activity = await db.activity.create({ data: { orgId: org.id, title: `Atividade ${name}`, type: "TASK", assigneeId: owner.id, createdById: owner.id, dealId: deal.id } });
  const note = await db.note.create({ data: { orgId: org.id, content: `Nota ${name}`, authorId: owner.id, dealId: deal.id } });
  const product = await db.product.create({ data: { orgId: org.id, name: `Produto ${name}`, price: 50 } });
  const mod = await db.customModule.create({ data: { orgId: org.id, key: `itens-${tag}`, name: "Itens", singular: "Item", prefix: "IT", icon: "box", color: "#888888" } });
  const status = await db.moduleStatus.create({ data: { moduleId: mod.id, name: "Aberto", color: "#888888", position: 0 } });
  const record = await db.moduleRecord.create({ data: { orgId: org.id, moduleId: mod.id, number: 1, title: `Registro ${name}`, statusId: status.id, data: {}, position: 1 } });
  return { org, owner, seller, ownerMembership, sellerMembership, pipeline, stages, open, company, contact, deal, activity, note, product, mod, status, record };
}
export type TestOrg = Awaited<ReturnType<typeof makeOrg>>;

/** Apaga tudo o que os testes criaram. */
export async function cleanup() {
  await db.organization.deleteMany({ where: { slug: { endsWith: tag } } });
  await db.user.deleteMany({ where: { email: { endsWith: `${tag}@teste.local` } } });
  await db.$disconnect();
}
