// Teste de fumaça: entra no sistema e abre todas as telas. Uma tela só é aprovada quando responde com o status
// esperado, TERMINA no endereço pedido, mostra o título da própria tela e não registra erro de JavaScript,
// recurso que não carregou, resposta 5xx nem mensagem de erro da aplicação. Não altera dados.
//
// Uso (com o sistema rodando e um banco de demonstração — nunca contra dados reais de clientes):
//   BASE_URL=http://localhost:3000 SMOKE_EMAIL=demo@nucleo.app SMOKE_PASSWORD=demo1234 npm run test:smoke
// Requer o Playwright instalado na máquina (npm i -D playwright && npx playwright install chromium).
//
// Variáveis opcionais:
//   SMOKE_SUPERADMIN=1     o usuário é superadmin da plataforma: as telas restritas (Módulos, Uso, Clientes) precisam
//                          ABRIR. Sem isso (padrão), elas precisam BLOQUEAR, levando a /settings; abrir é defeito.
//   SMOKE_EXIGE_MODULOS=1  falha se não houver módulo instalado (sem módulos, as visões de módulo não são conferidas).
//
// As regras de aprovação ficam em scripts/smoke-checks.mjs e são testadas em tests/smoke.test.ts;
// `npm run test:smoke:autoteste` prova, com o navegador, que cada tipo de falha é detectado.
import { createRequire } from "node:module";
import { avaliarApi, caminho, criarVisitante } from "./smoke-checks.mjs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const EMAIL = process.env.SMOKE_EMAIL ?? "demo@nucleo.app";
const PASSWORD = process.env.SMOKE_PASSWORD ?? "demo1234";
const SUPERADMIN = process.env.SMOKE_SUPERADMIN === "1";
const EXIGE_MODULOS = process.env.SMOKE_EXIGE_MODULOS === "1";

let chromium;
try {
  // require() também encontra uma instalação global do Playwright (NODE_PATH), o que import() não faz
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  console.error("Playwright não encontrado. Instale com: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

// Telas públicas: [caminho, início do título da aba]
const PUBLICAS = [
  ["/login", "Entrar"],
  ["/register", "Criar conta"],
  ["/forgot", "Esqueci minha senha"],
  ["/privacidade", "Política de privacidade"],
  ["/termos", "Termos de uso"],
  ["/exclusao-de-dados", "Exclusão de dados"],
];
// Telas autenticadas abertas a qualquer perfil de gestão: [caminho, início do título da aba]
const TELAS = [
  ["/", "Painel"],
  ["/today", "Meu dia"],
  ["/deals", "Negócios"],
  ["/deals?view=list", "Negócios"],
  ["/contacts", "Contatos"],
  ["/contacts/duplicates", "Contatos duplicados"],
  ["/companies", "Empresas"],
  ["/activities", "Atividades"],
  ["/activities?view=calendar", "Atividades"],
  ["/products", "Produtos"],
  ["/reports", "Relatórios"],
  ["/proposals", "Propostas"],
  ["/proposals/new", "Nova proposta"],
  ["/contracts", "Contratos"],
  ["/contracts/new", "Novo contrato"],
  ["/orders", "Pedidos"],
  ["/whatsapp", "WhatsApp"],
  ["/settings", "Configurações"],
  ["/settings/automations", "Automações"],
  ["/settings/contracts", "Modelos de contrato"],
  ["/settings/fields", "Campos personalizados"],
  ["/settings/goals", "Metas"],
  ["/settings/pipelines", "Funis e etapas"],
  ["/settings/profile", "Meu perfil"],
  ["/settings/tags", "Etiquetas e motivos"],
  ["/settings/users", "Usuários"],
  ["/settings/whatsapp", "WhatsApp"],
  ["/settings/trash", "Lixeira"],
  ["/settings/audit", "Auditoria"],
  ["/central", "Central do cliente"],
];
// Telas só do superadmin da plataforma: [caminho, título quando abre]. Para os demais, o sistema leva a /settings.
const RESTRITAS = [
  ["/settings/modules", "Módulos"],
  ["/settings/usage", "Uso"],
  ["/clients", "Clientes"],
];
const BLOQUEIO = { final: "/settings", titulo: "Configurações" };
// Respostas de API: [caminho, tipo de conteúdo esperado]
const API = [
  ["/api/export/contacts", "text/csv"],
  ["/api/export/deals", "text/csv"],
  ["/api/export/companies", "text/csv"],
  ["/api/notifications", "application/json"],
  ["/api/lookup?q=a", "application/json"],
];

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
const visitar = criarVisitante(page, BASE);

const problemas = [];
const avisos = [];
let conferidas = 0;
let bloqueios = 0;

const conferir = async (esperado) => {
  const { problemas: achados } = await visitar(esperado);
  if (achados.length) problemas.push(...achados);
  else conferidas++;
  return achados.length === 0;
};
const api = async (path, tipo, status = 200) => {
  const obtido = { status: null, tipo: "", destino: "", falha: null };
  try {
    const r = await page.request.get(BASE + path, { maxRedirects: 0 });
    Object.assign(obtido, { status: r.status(), tipo: r.headers()["content-type"] ?? "", destino: r.headers()["location"] ?? "" });
    obtido.corpo = status === 200 && tipo === "application/json" ? await r.text() : "";
  } catch (e) {
    obtido.falha = String(e?.message ?? e).split("\n")[0].slice(0, 120);
  }
  const achados = avaliarApi({ path, status, tipo }, obtido);
  if (achados.length) problemas.push(...achados);
  else conferidas++;
  return obtido;
};

// 1. Telas públicas e saúde da aplicação
for (const [path, titulo] of PUBLICAS) await conferir({ path, titulo });
const saude = await api("/api/health", "application/json");
if (saude.status === 200 && !/"ok"\s*:\s*true/.test(saude.corpo ?? "")) problemas.push(`/api/health: respondeu sem {"ok":true}`);

// 2. Sem sessão, tela protegida tem de levar ao login (e não abrir)
await conferir({ path: "/deals", final: "/login?next=%2Fdeals", titulo: "Entrar" });

// 3. Entrada
await page.goto(BASE + "/login");
await page.fill("input[name=email]", EMAIL);
await page.fill("input[name=password]", PASSWORD);
await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 }), page.press("input[name=password]", "Enter")]).catch(async () => {
  console.error("Não foi possível entrar. Confira SMOKE_EMAIL e SMOKE_PASSWORD.");
  await browser.close();
  process.exit(2);
});

// 4. Telas autenticadas
for (const [path, titulo] of TELAS) await conferir({ path, titulo });

// 5. Telas do superadmin: abrem para ele e bloqueiam para os demais
for (const [path, titulo] of RESTRITAS) {
  if (SUPERADMIN) await conferir({ path, titulo });
  else {
    const { problemas: achados, obtido } = await visitar({ path, ...BLOQUEIO });
    if (!achados.length) bloqueios++;
    else if (caminho(obtido.urlFinal ?? "") === path) problemas.push(`${path}: abriu para um usuário que não é superadmin (ou rode com SMOKE_SUPERADMIN=1 se ele for)`);
    else problemas.push(...achados);
  }
}

// 6. Primeira ficha de cada lista e todas as visões de cada módulo instalado
const links = async (re) => [...new Set((await page.$$eval("a", (as) => as.map((a) => a.getAttribute("href")))).filter((h) => h && re.test(h)))];
for (const [lista, re] of [["/deals?view=list", /^\/deals\/[^/?]+$/], ["/contacts", /^\/contacts\/[^/?]+$/], ["/companies", /^\/companies\/[^/?]+$/], ["/proposals", /^\/proposals\/[^/?]+$/], ["/contracts", /^\/contracts\/[^/?]+$/]]) {
  await page.goto(BASE + lista, { waitUntil: "networkidle" });
  const [primeira] = (await links(re)).filter((h) => !/\/(new|duplicates)$/.test(h));
  if (primeira) await conferir({ path: primeira });
  else avisos.push(`${lista}: nenhum registro na lista; a ficha não foi conferida`);
}
await page.goto(BASE + "/", { waitUntil: "networkidle" });
const modulos = await links(/^\/m\/[^/?]+$/);
if (!modulos.length) {
  const msg = "nenhum módulo instalado: as visões de módulo (lista, quadro, agenda e exportação) não foram conferidas";
  if (EXIGE_MODULOS) problemas.push(msg);
  else avisos.push(msg);
}
for (const m of modulos) {
  for (const visao of ["", "?view=board", "?view=calendar"]) await conferir({ path: m + visao });
  await api(`/api/export/module/${m.split("/")[2]}`, "text/csv");
}

// 7. APIs autenticadas
for (const [path, tipo] of API) await api(path, tipo);

// 8. Saída: depois de sair, a mesma tela volta a exigir login
await page.goto(BASE + "/api/logout", { waitUntil: "networkidle" }).catch(() => null);
await conferir({ path: "/contacts", final: "/login?next=%2Fcontacts", titulo: "Entrar" });

await browser.close();

console.log(`${conferidas} telas e rotas conferidas, ${bloqueios} bloqueio(s) de acesso conferido(s), ${problemas.length} problema(s), ${avisos.length} aviso(s).`);
for (const p of problemas) console.log(" - " + p);
for (const a of avisos) console.log(" · aviso: " + a);
if (conferidas === 0) {
  console.error("Nenhuma tela foi conferida: o teste não vale como aprovação.");
  process.exit(1);
}
process.exit(problemas.length ? 1 : 0);
