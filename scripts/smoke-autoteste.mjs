// Autoteste do teste de fumaça: sobe um servidor local com páginas defeituosas de propósito e confere, com o
// navegador de verdade, que cada defeito é reprovado e que a página sã é aprovada. Não toca no sistema nem no banco.
//
// Uso: npm run test:smoke:autoteste   (requer o Playwright, como o teste de fumaça)
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { criarVisitante } from "./smoke-checks.mjs";

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  console.error("Playwright não encontrado. Instale com: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const html = (titulo, corpo) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo}</title></head><body>${corpo}</body></html>`;
const paginas = {
  "/sa": [200, html("Tela certa · Demo", "<h1>Tela certa</h1>")],
  "/outra": [200, html("Outra tela · Demo", "<h1>Outra tela</h1>")],
  "/login": [200, html("Entrar · Demo", "<h1>Bem-vindo de volta</h1>")],
  "/titulo-trocado": [200, html("Outra tela · Demo", "<h1>Outra tela</h1>")],
  "/erro-500": [500, html("Erro", "<h1>Internal Server Error</h1>")],
  "/nao-existe": [404, html("404", "<h1>This page could not be found</h1>")],
  "/mensagem-de-erro": [200, html("Tela certa · Demo", "<h1>Tela certa</h1><p>Algo deu errado</p>")],
  "/erro-de-javascript": [200, html("Tela certa · Demo", "<h1>Tela certa</h1><script>throw new Error('quebrou de propósito')</script>")],
  "/recurso-com-500": [200, html("Tela certa · Demo", "<h1>Tela certa</h1><script>fetch('/api/quebrada')</script>")],
  "/recurso-que-nao-carrega": [200, html("Tela certa · Demo", "<h1>Tela certa</h1><script>fetch('/api/derruba').catch(() => {})</script>")],
};
const servidor = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/redireciona-para-outra") return res.writeHead(307, { Location: "/outra" }).end();
  if (path === "/redireciona-para-login") return res.writeHead(307, { Location: "/login?next=%2Fredireciona-para-login" }).end();
  if (path === "/api/quebrada") return res.writeHead(500, { "Content-Type": "application/json" }).end('{"erro":true}');
  if (path === "/api/derruba" || path === "/conexao-derrubada") return req.socket.destroy();
  const [status, corpo] = paginas[path] ?? [404, html("404", "<h1>This page could not be found</h1>")];
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" }).end(corpo);
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${servidor.address().port}`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const visitar = criarVisitante(await browser.newPage(), BASE, { tempo: 15_000 });

// [o que se pede, o que o teste de fumaça tem de dizer (null = aprovar)]
const casos = [
  [{ path: "/sa", titulo: "Tela certa" }, null],
  [{ path: "/redireciona-para-outra", titulo: "Tela certa" }, /redirecionou para \/outra/],
  [{ path: "/redireciona-para-outra" }, /redirecionou para \/outra/], // mesmo sem título declarado: era o falso positivo original (HTTP 200 depois do desvio)
  [{ path: "/redireciona-para-login", titulo: "Tela certa" }, /voltou para a tela de login/],
  [{ path: "/titulo-trocado", titulo: "Tela certa" }, /não é a tela esperada/],
  [{ path: "/erro-500", titulo: "Tela certa" }, /respondeu HTTP 500/],
  [{ path: "/nao-existe", titulo: "Tela certa" }, /respondeu HTTP 404/],
  [{ path: "/mensagem-de-erro", titulo: "Tela certa" }, /mostra mensagem de erro/],
  [{ path: "/erro-de-javascript", titulo: "Tela certa" }, /erro de JavaScript: .*quebrou de propósito/],
  [{ path: "/recurso-com-500", titulo: "Tela certa" }, /resposta de erro do servidor: HTTP 500 em \/api\/quebrada/],
  [{ path: "/recurso-que-nao-carrega", titulo: "Tela certa" }, /recurso não carregou: \/api\/derruba/],
  [{ path: "/conexao-derrubada", titulo: "Tela certa" }, /não carregou/],
  // bloqueio esperado: quem declara o destino do desvio é aprovado só quando o desvio acontece
  [{ path: "/redireciona-para-outra", final: "/outra", titulo: "Outra tela" }, null],
  [{ path: "/sa", final: "/outra", titulo: "Outra tela" }, /abriu a própria tela/],
];

let falhas = 0;
for (const [esperado, deveDizer] of casos) {
  const { problemas } = await visitar(esperado);
  const texto = problemas.join(" | ");
  const certo = deveDizer ? deveDizer.test(texto) : problemas.length === 0;
  if (!certo) falhas++;
  const rotulo = `${esperado.path}${esperado.final ? ` (esperando terminar em ${esperado.final})` : ""}`;
  console.log(`${certo ? "ok  " : "FALHOU"} ${rotulo}: ${deveDizer ? `deve reprovar com ${deveDizer}` : "deve aprovar"}${certo ? "" : ` · obtido: ${texto || "aprovada"}`}`);
}
await browser.close();
servidor.close();

console.log(`\n${casos.length} casos, ${casos.length - falhas} certos, ${falhas} errado(s).`);
process.exit(falhas ? 1 : 0);
