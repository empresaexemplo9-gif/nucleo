// Apoio dos testes de ponta a ponta (scripts/e2e.mjs): sessão no navegador, diálogos e coleta de erros.
// Estes testes CRIAM, ALTERAM e EXCLUEM registros: só rodam contra um endereço local, com banco de demonstração.
import { createRequire } from "node:module";

export const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const hostLocal = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(BASE).hostname);
if (!hostLocal) {
  console.error(`Os testes de ponta a ponta alteram dados e só rodam contra um endereço local. BASE_URL atual: ${BASE}`);
  process.exit(2);
}

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  console.error("Playwright não encontrado. Instale com: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

export const resultados = [];
/** Registra uma verificação. `detalhe` só aparece quando falha. */
export function ok(cond, nome, detalhe = "") {
  resultados.push({ nome, passou: !!cond, detalhe: cond ? "" : String(detalhe).replace(/\s+/g, " ").slice(0, 300) });
  if (!cond || process.env.E2E_VERBOSO === "1") console.log(`${cond ? "ok    " : "FALHOU"} ${nome}${cond || !detalhe ? "" : `  → ${String(detalhe).replace(/\s+/g, " ").slice(0, 300)}`}`);
  return !!cond;
}
/** Verificação que não pôde ser feita (não conta como aprovada). */
export function ignorado(nome, motivo) {
  resultados.push({ nome, passou: null, detalhe: motivo });
  console.log(`IGNORADO ${nome}  → ${motivo}`);
}

let browser;
export async function navegador() {
  browser ??= await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  return browser;
}
export const fechar = async () => browser?.close();

const parte = () => 1 + Math.floor(Math.random() * 250);
/** Endereço sorteado em faixa privada, para simular outro visitante. */
export const enderecoNovo = () => `10.${parte()}.${parte()}.${parte()}`;
/**
 * Endereço desta execução. Os limites de tentativas contam por endereço: sem um endereço próprio, execuções
 * seguidas da suíte somariam no mesmo contador (cadastros, recuperações de senha) e a 4ª seguida seria barrada.
 * Só vale no ambiente local: em produção a Vercel sobrescreve o cabeçalho `x-forwarded-for`.
 */
const ENDERECO = enderecoNovo();

/**
 * Abre um contexto novo (cookies próprios) com coleta de erros de JavaScript e respostas 5xx.
 * `endereco` é o endereço de origem visto pelo sistema (padrão: o desta execução).
 */
export async function contexto({ largura = 1366, altura = 900, movel = false, endereco = ENDERECO } = {}) {
  const ctx = await (await navegador()).newContext({ viewport: { width: largura, height: altura }, isMobile: movel, hasTouch: movel, locale: "pt-BR", timezoneId: "America/Sao_Paulo", acceptDownloads: true, extraHTTPHeaders: { "x-forwarded-for": endereco } });
  const page = await ctx.newPage();
  page.erros = [];
  page.on("pageerror", (e) => page.erros.push(`JS: ${e.message.slice(0, 160)}`));
  page.on("response", (r) => r.status() >= 500 && page.erros.push(`HTTP ${r.status()} em ${new URL(r.url()).pathname}`));
  page.on("dialog", (d) => d.accept().catch(() => null));
  return page;
}

export async function entrar(page, email, senha) {
  await page.goto(BASE + "/login", { waitUntil: "networkidle" });
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", senha);
  await page.press("input[name=password]", "Enter");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20_000 }).catch(() => null);
  return !new URL(page.url()).pathname.startsWith("/login");
}
/** Sessão pronta: contexto novo já autenticado. */
export async function sessao(email, senha, opcoes) {
  const page = await contexto(opcoes);
  if (!(await entrar(page, email, senha))) throw new Error(`não foi possível entrar como ${email}`);
  return page;
}

export const ir = async (page, path) => {
  const res = await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60_000 });
  return res?.status() ?? 0;
};
export const texto = async (page, seletor = "body") => (await page.locator(seletor).first().innerText().catch(() => "")).replace(/\s+/g, " ");
/** Título da aba; espera aparecer, porque logo após uma navegação interna ele chega um instante depois. */
export async function titulo(page) {
  await page.waitForFunction(() => document.title !== "", null, { timeout: 8_000 }).catch(() => null);
  return page.title();
}
export const dialogo = (page) => page.locator("[role=dialog]").last();

/** Clica num botão/link pelo texto exato (ignorando espaços) dentro de `raiz`. */
export async function clicar(page, rotulo, raiz = "main") {
  const porTexto = page.locator(`${raiz} button, ${raiz} a, ${raiz} [role=button]`).filter({ hasText: new RegExp(`^\\s*${rotulo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i") }).first();
  // botões só com ícone trazem o nome em aria-label
  const alvo = (await porTexto.count()) ? porTexto : page.locator(`${raiz} button[aria-label="${rotulo}"], ${raiz} a[aria-label="${rotulo}"]`).first();
  if (!(await alvo.count())) return false;
  await alvo.click();
  await page.waitForTimeout(400);
  return true;
}
/** Abre um diálogo pelo botão da tela e espera aparecer. */
export async function abrirDialogo(page, rotulo, raiz = "main") {
  if (!(await clicar(page, rotulo, raiz))) return null;
  const d = dialogo(page);
  await d.waitFor({ state: "visible", timeout: 8_000 }).catch(() => null);
  return (await d.count()) ? d : null;
}
/** Preenche campos pelo atributo name: texto, lista (pelo rótulo visível ou valor) ou caixa de seleção. */
export async function preencher(raiz, campos) {
  for (const [nome, valor] of Object.entries(campos)) {
    const el = raiz.locator(`[name="${nome}"]`).first();
    if (!(await el.count())) throw new Error(`campo "${nome}" não existe no formulário`);
    const tipo = await el.evaluate((x) => `${x.tagName}:${x.type ?? ""}`);
    if (tipo.startsWith("SELECT")) {
      const v = await el.evaluate((s, alvo) => ([...s.options].find((o) => o.value === alvo) ?? [...s.options].find((o) => o.text.trim() === alvo) ?? [...s.options].find((o) => o.text.includes(alvo)))?.value ?? null, String(valor));
      if (v === null) throw new Error(`opção "${valor}" não existe em "${nome}"`);
      await el.selectOption(v);
    } else if (tipo.endsWith(":checkbox")) {
      if (valor) await el.check();
      else await el.uncheck();
    } else await el.fill(String(valor));
  }
}
/** Clica no botão de confirmação do diálogo e espera fechar. Devolve a mensagem de erro, se ficou aberto. */
export async function confirmar(page, rotulo = "Salvar") {
  const d = dialogo(page);
  await d.locator("button").filter({ hasText: new RegExp(`^\\s*${rotulo}\\s*$`, "i") }).first().click();
  await d.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => null);
  await page.waitForLoadState("networkidle").catch(() => null);
  if (await d.isVisible().catch(() => false)) return (await d.innerText().catch(() => "diálogo continuou aberto")).replace(/\s+/g, " ").slice(-200);
  return null;
}
/** Erros coletados desde a última chamada (e zera). */
export const errosDe = (page) => page.erros.splice(0).join(" ; ");

export function resumo() {
  const passou = resultados.filter((r) => r.passou === true).length;
  const falhou = resultados.filter((r) => r.passou === false);
  const pulou = resultados.filter((r) => r.passou === null).length;
  console.log(`\n${resultados.length} verificações: ${passou} aprovadas, ${falhou.length} reprovadas, ${pulou} ignoradas.`);
  for (const f of falhou) console.log(` - ${f.nome}${f.detalhe ? `: ${f.detalhe}` : ""}`);
  return { passou, falhou: falhou.length, pulou };
}
