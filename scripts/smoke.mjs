// Teste de fumaça: entra no sistema e abre todas as telas, falhando se alguma responder com erro
// ou registrar erro de JavaScript. Não altera dados.
//
// Uso (com o sistema rodando e um banco de demonstração — nunca contra dados reais de clientes):
//   BASE_URL=http://localhost:3000 SMOKE_EMAIL=demo@nucleo.app SMOKE_PASSWORD=demo1234 npm run test:smoke
// Requer o Playwright instalado na máquina (npm i -D playwright && npx playwright install chromium).
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const EMAIL = process.env.SMOKE_EMAIL ?? "demo@nucleo.app";
const PASSWORD = process.env.SMOKE_PASSWORD ?? "demo1234";

import { createRequire } from "node:module";

let chromium;
try {
  // require() também encontra uma instalação global do Playwright (NODE_PATH), o que import() não faz
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  console.error("Playwright não encontrado. Instale com: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const ROUTES = [
  "/", "/today", "/deals", "/deals?view=list", "/contacts", "/contacts/duplicates", "/companies", "/activities", "/activities?view=calendar", "/products", "/reports",
  "/proposals", "/proposals/new", "/contracts", "/contracts/new", "/orders", "/whatsapp",
  "/settings", "/settings/automations", "/settings/contracts", "/settings/fields", "/settings/goals", "/settings/modules",
  "/settings/pipelines", "/settings/profile", "/settings/tags", "/settings/users", "/settings/whatsapp", "/settings/trash", "/settings/audit", "/settings/usage", "/clients", "/central",
];
const PUBLIC = ["/login", "/register", "/forgot", "/privacidade", "/termos", "/exclusao-de-dados", "/api/health"];
const API = ["/api/export/contacts", "/api/export/deals", "/api/export/companies", "/api/notifications", "/api/lookup?q=a"];

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(`erro de JavaScript em ${page.url()}: ${e.message.slice(0, 160)}`));
page.on("response", (r) => r.status() >= 500 && problems.push(`HTTP ${r.status()} em ${r.url()}`));

const visit = async (path) => {
  const res = await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60_000 }).catch((e) => ({ status: () => `falhou: ${e.message.slice(0, 80)}` }));
  if (res.status() !== 200) problems.push(`${path} respondeu ${res.status()}`);
  return res.status();
};

let visited = 0;
for (const p of PUBLIC) {
  await visit(p);
  visited++;
}

await page.goto(BASE + "/login");
await page.fill("input[name=email]", EMAIL);
await page.fill("input[name=password]", PASSWORD);
await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 }), page.press("input[name=password]", "Enter")]).catch(() => {
  console.error("Não foi possível entrar. Confira SMOKE_EMAIL e SMOKE_PASSWORD.");
  process.exit(2);
});

for (const p of ROUTES) {
  await visit(p);
  visited++;
}

// primeira ficha de cada lista e todas as visões de cada módulo instalado
const links = async (re) => [...new Set((await page.$$eval("a", (as) => as.map((a) => a.getAttribute("href")))).filter((h) => h && re.test(h)))];
for (const [list, re] of [["/deals?view=list", /^\/deals\/[^/?]+$/], ["/contacts", /^\/contacts\/[^/?]+$/], ["/companies", /^\/companies\/[^/?]+$/], ["/proposals", /^\/proposals\/[^/?]+$/]]) {
  await page.goto(BASE + list, { waitUntil: "networkidle" });
  const [first] = await links(re);
  if (first) {
    await visit(first);
    visited++;
  }
}
await page.goto(BASE + "/", { waitUntil: "networkidle" });
for (const m of await links(/^\/m\/[^/?]+$/)) {
  for (const view of ["", "?view=board", "?view=calendar"]) {
    await visit(m + view);
    visited++;
  }
  const r = await page.request.get(`${BASE}/api/export/module/${m.split("/")[2]}`);
  if (r.status() !== 200) problems.push(`exportação de ${m} respondeu ${r.status()}`);
}
for (const a of API) {
  const r = await page.request.get(BASE + a);
  visited++;
  if (r.status() !== 200) problems.push(`${a} respondeu ${r.status()}`);
}
await browser.close();

console.log(`${visited} telas e rotas visitadas, ${problems.length} problema(s).`);
for (const p of problems) console.log(" - " + p);
process.exit(problems.length ? 1 : 0);
