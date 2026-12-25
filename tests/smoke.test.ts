import assert from "node:assert/strict";
import { test } from "node:test";
import { avaliarApi, avaliarVisita, caminho } from "../scripts/smoke-checks.mjs";

// O que o navegador devolve numa visita sã à tela de contatos
const sa = { status: 200, urlFinal: "http://localhost:3000/contacts", titulo: "Contatos · Acme", texto: "Contatos\nNovo contato", falha: null, errosJs: [], falhasDeCarga: [], respostas5xx: [] };
const pedido = { path: "/contacts", titulo: "Contatos" };

test("fumaça: tela sã é aprovada", () => {
  assert.deepEqual(avaliarVisita(pedido, sa), []);
  assert.deepEqual(avaliarVisita({ path: "/deals?view=list", titulo: /^Negócios/ }, { ...sa, urlFinal: "http://localhost:3000/deals?view=list", titulo: "Negócios · Acme" }), []);
});

test("fumaça: redirecionamento para outra tela com HTTP 200 é reprovado (era o falso positivo)", () => {
  // /settings/modules leva quem não é superadmin a /settings, que responde 200: antes contava como aprovada
  const desviada = { ...sa, urlFinal: "http://localhost:3000/settings", titulo: "Configurações · Acme" };
  const semTitulo = avaliarVisita({ path: "/settings/modules" }, desviada);
  assert.equal(semTitulo.length, 1);
  assert.match(semTitulo[0], /\/settings\/modules: redirecionou para \/settings/);
  const comTitulo = avaliarVisita({ path: "/settings/modules", titulo: "Módulos" }, desviada);
  assert.equal(comTitulo.length, 2);
  assert.match(comTitulo[1], /não é a tela esperada/);
});

test("fumaça: retorno indevido à tela de login é reprovado e identificado", () => {
  const r = avaliarVisita(pedido, { ...sa, urlFinal: "http://localhost:3000/login?next=%2Fcontacts", titulo: "Entrar · Acme" });
  assert.match(r[0], /voltou para a tela de login \(\/login\?next=%2Fcontacts\)/);
  // quando o desvio para o login é o esperado (sem sessão), a visita é aprovada
  assert.deepEqual(avaliarVisita({ path: "/contacts", final: "/login?next=%2Fcontacts", titulo: "Entrar" }, { ...sa, urlFinal: "http://localhost:3000/login?next=%2Fcontacts", titulo: "Entrar · Acme" }), []);
});

test("fumaça: bloqueio de acesso esperado só é aprovado quando o desvio acontece", () => {
  const bloqueio = { path: "/clients", final: "/settings", titulo: "Configurações" };
  assert.deepEqual(avaliarVisita(bloqueio, { ...sa, urlFinal: "http://localhost:3000/settings", titulo: "Configurações · Acme" }), []);
  // a tela restrita abriu para quem não devia: defeito
  const abriu = avaliarVisita(bloqueio, { ...sa, urlFinal: "http://localhost:3000/clients", titulo: "Clientes · Acme" });
  assert.match(abriu[0], /abriu a própria tela \(esperado desviar para \/settings\)/);
});

test("fumaça: status inesperado, título de outra tela e conteúdo ausente são reprovados", () => {
  assert.match(avaliarVisita(pedido, { ...sa, status: 500 })[0], /respondeu HTTP 500 \(esperado 200\)/);
  assert.match(avaliarVisita(pedido, { ...sa, status: 404 })[0], /respondeu HTTP 404/);
  assert.deepEqual(avaliarVisita({ ...pedido, status: 404, permiteMensagemDeErro: true }, { ...sa, status: 404, texto: "Registro não encontrado" }), []);
  assert.match(avaliarVisita(pedido, { ...sa, titulo: "Empresas · Acme" })[0], /não é a tela esperada: título "Empresas · Acme"/);
  assert.match(avaliarVisita({ ...pedido, marca: "Novo contato" }, { ...sa, texto: "Contatos" })[0], /não exibiu o conteúdo esperado/);
  assert.deepEqual(avaliarVisita({ ...pedido, marca: /novo contato/i }, sa), []);
});

test("fumaça: mensagem de erro da aplicação na tela é reprovada mesmo com HTTP 200", () => {
  for (const texto of ["Algo deu errado\nTentar novamente", "Registro não encontrado", "Application error: a client-side exception has occurred", "Internal Server Error"]) {
    assert.match(avaliarVisita(pedido, { ...sa, texto })[0], /a tela mostra mensagem de erro/, texto);
  }
});

test("fumaça: erro de JavaScript, recurso que não carregou e resposta 5xx são reprovados", () => {
  assert.match(avaliarVisita(pedido, { ...sa, errosJs: ["x is not defined"] })[0], /erro de JavaScript: x is not defined/);
  assert.match(avaliarVisita(pedido, { ...sa, falhasDeCarga: ["/_next/static/a.js (net::ERR_FAILED)"] })[0], /recurso não carregou/);
  assert.match(avaliarVisita(pedido, { ...sa, respostas5xx: ["HTTP 500 em /api/notifications"] })[0], /resposta de erro do servidor: HTTP 500 em \/api\/notifications/);
  // três defeitos na mesma visita: os três aparecem
  assert.equal(avaliarVisita(pedido, { ...sa, errosJs: ["a"], falhasDeCarga: ["b"], respostas5xx: ["c"] }).length, 3);
});

test("fumaça: falha de carregamento é reprovada e não esconde os erros coletados", () => {
  const r = avaliarVisita(pedido, { status: null, urlFinal: null, titulo: "", texto: "", falha: "page.goto: Timeout 60000ms exceeded", errosJs: ["quebrou"], falhasDeCarga: [], respostas5xx: [] });
  assert.equal(r.length, 2);
  assert.match(r[0], /\/contacts: não carregou \(page\.goto: Timeout/);
  assert.match(r[1], /erro de JavaScript: quebrou/);
});

test("fumaça: API confere status, redirecionamento e tipo do conteúdo", () => {
  const csv = { path: "/api/export/contacts", tipo: "text/csv" };
  assert.deepEqual(avaliarApi(csv, { status: 200, tipo: "text/csv; charset=utf-8", falha: null }), []);
  assert.match(avaliarApi(csv, { status: 307, destino: "http://localhost:3000/login?next=%2Fapi%2Fexport%2Fcontacts", tipo: "", falha: null })[0], /redirecionou \(HTTP 307 para \/login/);
  assert.match(avaliarApi(csv, { status: 200, tipo: "text/html; charset=utf-8", falha: null })[0], /devolveu "text\/html; charset=utf-8" \(esperado text\/csv\)/);
  assert.match(avaliarApi(csv, { status: 500, tipo: "text/plain", falha: null })[0], /respondeu HTTP 500/);
  assert.match(avaliarApi(csv, { status: null, tipo: "", falha: "connect ECONNREFUSED" })[0], /não respondeu/);
  assert.deepEqual(avaliarApi({ path: "/api/export/contacts", status: 401 }, { status: 401, tipo: "application/json", falha: null }), []);
});

test("fumaça: caminho compara sem o domínio e preserva a busca", () => {
  assert.equal(caminho("http://localhost:3000/deals?view=list"), "/deals?view=list");
  assert.equal(caminho("/contacts", "http://localhost:3000"), "/contacts");
});
