// Mudanças no banco, fora do build e sempre explícitas.
//
//   npm run db:plano                         mostra o banco de destino e o SQL que seria aplicado. Não altera nada.
//   npm run db:aplicar -- --confirmar=<id>   aplica a estrutura (preparo + sincronização do schema).
//   npm run db:aplicar -- --confirmar=<id> --dados=101   roda UMA transição de dados (ver prisma/transicoes).
//
// <id> é "banco@servidor", exatamente como o plano mostra: quem aplica confirma o destino que leu.
// Nunca usa --accept-data-loss: se a mudança destruir dados, o Prisma recusa e o comando falha.
// Recusa rodar dentro de um build da Vercel.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const value = (name) => flag(name)?.split("=").slice(1).join("=");
const fail = (msg) => {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
};

if (process.env.VERCEL === "1" || process.env.NEXT_PHASE) fail("Mudança de banco não roda dentro do build. Rode este comando à parte, com o destino conferido.");

const env = { ...process.env };
if (env.CRM_DATABASE_URL) {
  env.DATABASE_URL = env.CRM_DATABASE_URL;
  env.DATABASE_URL_UNPOOLED = env.CRM_DATABASE_URL_UNPOOLED || env.CRM_DATABASE_URL;
}
env.DATABASE_URL_UNPOOLED ||= env.DATABASE_URL;
if (!env.DATABASE_URL) fail("Defina DATABASE_URL (ou CRM_DATABASE_URL) com o banco de destino.");

const describe = (raw) => {
  try {
    const u = new URL(raw);
    return { id: `${decodeURIComponent(u.pathname.slice(1))}@${u.hostname}`, host: u.hostname };
  } catch {
    return fail("Endereço do banco inválido.");
  }
};
const pooled = describe(env.DATABASE_URL);
const direct = describe(env.DATABASE_URL_UNPOOLED);
// as duas conexões precisam ser do mesmo banco (no Neon, o endereço com pool só acrescenta "-pooler")
if (pooled.id.replace("-pooler", "") !== direct.id.replace("-pooler", "")) fail(`As conexões apontam para bancos diferentes:\n  com pool: ${pooled.id}\n  direta:   ${direct.id}`);
const target = direct.id;

const DIR = "prisma/transicoes";
const steps = readdirSync(DIR).filter((f) => /^\d{3}-.*\.sql$/.test(f)).sort();
const structure = steps.filter((f) => f < "100");
const data = steps.filter((f) => f >= "100");
const prisma = (argv, opts = {}) => spawnSync("npx", ["prisma", ...argv], { env, stdio: ["pipe", "inherit", "inherit"], ...opts });

console.log(`Banco de destino: ${target}`);
console.log("Confira esse identificador no painel do provedor antes de aplicar: endereços diferentes não provam bancos diferentes.\n");

const apply = !!flag("aplicar");
const only = value("dados");

if (!apply) {
  console.log("PLANO (nada será alterado)\n");
  console.log(`1. Preparo de estrutura: ${structure.join(", ") || "nenhum"}`);
  console.log("2. Sincronização do schema. SQL que seria aplicado:\n");
  const diff = prisma(["migrate", "diff", "--from-url", env.DATABASE_URL_UNPOOLED, "--to-schema-datamodel", "prisma/schema.prisma", "--script"]);
  if (diff.status !== 0) fail("Não foi possível calcular a diferença (o banco está acessível?).");
  console.log(`\n3. Transições de dados disponíveis (não rodam sozinhas): ${data.join(", ") || "nenhuma"}`);
  console.log(`\nPara aplicar a estrutura:  npm run db:aplicar -- --confirmar=${target}`);
  process.exit(0);
}

if (value("confirmar") !== target) fail(`Confirme o destino com --confirmar=${target}`);
const run = (file) => {
  console.log(`→ ${file}`);
  const r = prisma(["db", "execute", "--stdin", "--schema", "prisma/schema.prisma"], { input: readFileSync(`${DIR}/${file}`, "utf8") });
  if (r.status !== 0) fail(`Falhou em ${file}. Nada além disso foi executado.`);
};

if (only) {
  const file = data.find((f) => f.startsWith(`${only}-`));
  if (!file) fail(`Transição de dados ${only} não existe. Disponíveis: ${data.map((f) => f.slice(0, 3)).join(", ")}`);
  run(file);
  console.log("✔ Transição de dados aplicada.");
  process.exit(0);
}

for (const f of structure) run(f);
console.log("→ sincronização do schema");
const push = prisma(["db", "push", "--skip-generate"]);
if (push.status !== 0) fail("A sincronização do schema falhou ou foi recusada (mudança destrutiva?). Nada foi forçado.");
console.log("✔ Estrutura aplicada. Transições de dados continuam sob demanda (--dados=NNN).");
