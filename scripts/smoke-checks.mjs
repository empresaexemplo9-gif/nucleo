// Regras do teste de fumaça, separadas do navegador para poderem ser testadas sem ele (tests/smoke.test.ts).
//
// Uma tela só é aprovada quando TUDO confere: o status, o endereço em que a navegação terminou, o título da tela,
// a ausência de mensagem de erro da aplicação, de erro de JavaScript, de recurso que não carregou e de resposta 5xx.
// Antes, bastava o status 200: uma rota que redirecionava para outra tela (por falta de permissão, por exemplo)
// contava como visitada e aprovada sem nunca ter sido aberta.

/** Textos que a aplicação (ou o Next) mostra quando algo quebra. */
export const MENSAGENS_DE_ERRO = [
  /Algo deu errado/i,
  /Registro não encontrado/i,
  /Application error/i,
  /Internal Server Error/i,
  /Unhandled Runtime Error/i,
  /This page could not be found/i,
];

/** Caminho + busca de um endereço, para comparar sem o domínio. */
export function caminho(url, base = "http://localhost") {
  try {
    const u = new URL(url, base);
    return u.pathname + u.search;
  } catch {
    return String(url);
  }
}

const ehLogin = (c) => c === "/login" || c.startsWith("/login?") || c.startsWith("/login/");

/**
 * Confere uma visita.
 *
 * esperado: { path, status?, final?, titulo?, marca?, permiteMensagemDeErro? }
 *   - status: status HTTP esperado (padrão 200)
 *   - final: caminho em que a navegação deve terminar (padrão: o próprio path)
 *   - titulo: texto com que o título da aba deve começar, ou uma expressão regular
 *   - marca: texto (ou expressão regular) que precisa aparecer na tela
 * obtido: { status, urlFinal, titulo, texto, falha, errosJs, falhasDeCarga, respostas5xx }
 *
 * Devolve a lista de problemas; vazia quando a tela está aprovada.
 */
export function avaliarVisita(esperado, obtido) {
  const problemas = [];
  const p = esperado.path;
  const diz = (msg) => problemas.push(`${p}: ${msg}`);

  if (obtido.falha) {
    diz(`não carregou (${obtido.falha})`);
  } else {
    const statusEsperado = esperado.status ?? 200;
    if (obtido.status !== statusEsperado) diz(`respondeu HTTP ${obtido.status} (esperado ${statusEsperado})`);

    const finalEsperado = esperado.final ?? p;
    const final = caminho(obtido.urlFinal ?? "");
    if (final !== finalEsperado) {
      if (ehLogin(final) && !ehLogin(finalEsperado)) diz(`voltou para a tela de login (${final})`);
      else if (final === p) diz(`abriu a própria tela (esperado desviar para ${finalEsperado})`);
      else diz(`redirecionou para ${final} (esperado terminar em ${finalEsperado})`);
    }

    if (esperado.titulo !== undefined) {
      const titulo = String(obtido.titulo ?? "").trim();
      const confere = esperado.titulo instanceof RegExp ? esperado.titulo.test(titulo) : titulo.startsWith(esperado.titulo);
      if (!confere) diz(`não é a tela esperada: título "${titulo.slice(0, 60)}" (esperado ${esperado.titulo instanceof RegExp ? esperado.titulo : `começar com "${esperado.titulo}"`})`);
    }

    const texto = String(obtido.texto ?? "");
    if (esperado.marca !== undefined) {
      const tem = esperado.marca instanceof RegExp ? esperado.marca.test(texto) : texto.includes(esperado.marca);
      if (!tem) diz(`não exibiu o conteúdo esperado (${esperado.marca})`);
    }
    if (!esperado.permiteMensagemDeErro) {
      const erro = MENSAGENS_DE_ERRO.find((re) => re.test(texto));
      if (erro) diz(`a tela mostra mensagem de erro (${erro.source})`);
    }
  }

  for (const e of obtido.errosJs ?? []) diz(`erro de JavaScript: ${String(e).slice(0, 160)}`);
  for (const f of obtido.falhasDeCarga ?? []) diz(`recurso não carregou: ${String(f).slice(0, 160)}`);
  for (const r of obtido.respostas5xx ?? []) diz(`resposta de erro do servidor: ${String(r).slice(0, 160)}`);
  return problemas;
}

/**
 * Confere uma resposta de API (sem navegador): status, redirecionamento e tipo do conteúdo.
 * esperado: { path, status?, tipo? }  ·  obtido: { status, urlFinal, tipo, falha }
 */
export function avaliarApi(esperado, obtido) {
  const problemas = [];
  const diz = (msg) => problemas.push(`${esperado.path}: ${msg}`);
  if (obtido.falha) return [`${esperado.path}: não respondeu (${obtido.falha})`];
  const statusEsperado = esperado.status ?? 200;
  if (obtido.status >= 300 && obtido.status < 400 && statusEsperado === 200) diz(`redirecionou (HTTP ${obtido.status} para ${caminho(obtido.destino ?? "?")})`);
  else if (obtido.status !== statusEsperado) diz(`respondeu HTTP ${obtido.status} (esperado ${statusEsperado})`);
  if (esperado.tipo && obtido.status === statusEsperado && !String(obtido.tipo ?? "").includes(esperado.tipo)) diz(`devolveu "${obtido.tipo}" (esperado ${esperado.tipo})`);
  return problemas;
}

/**
 * Liga os coletores a uma página do Playwright e devolve `visitar(esperado)`, que navega, junta o que o navegador
 * viu e devolve { problemas, obtido }. Não importa o Playwright: recebe a página pronta.
 */
export function criarVisitante(page, base, { tempo = 60_000 } = {}) {
  let errosJs = [];
  let falhasDeCarga = [];
  let respostas5xx = [];
  page.on("pageerror", (e) => errosJs.push(e.message));
  page.on("requestfailed", (r) => {
    const motivo = r.failure()?.errorText ?? "falha";
    // navegação interrompida por outra (pré-carregamento do Next, troca de tela) não é defeito
    if (!/ERR_ABORTED|NS_BINDING_ABORTED/.test(motivo)) falhasDeCarga.push(`${caminho(r.url(), base)} (${motivo})`);
  });
  page.on("response", (r) => {
    if (r.status() >= 500) respostas5xx.push(`HTTP ${r.status()} em ${caminho(r.url(), base)}`);
  });

  return async function visitar(esperado) {
    errosJs = [];
    falhasDeCarga = [];
    respostas5xx = [];
    const obtido = { status: null, urlFinal: null, titulo: "", texto: "", falha: null };
    try {
      const res = await page.goto(base + esperado.path, { waitUntil: "networkidle", timeout: tempo });
      obtido.status = res ? res.status() : null;
      obtido.urlFinal = page.url();
      obtido.titulo = await page.title();
      obtido.texto = (await page.evaluate(() => document.body?.innerText ?? "")).slice(0, 20_000);
    } catch (e) {
      obtido.falha = String(e?.message ?? e).split("\n")[0].slice(0, 120);
      // a navegação que falhou pode ainda estar trocando de página (tela de erro do navegador): espera assentar,
      // senão a próxima visita é interrompida por ela e reprovada sem culpa
      await page.waitForURL((u) => u.protocol === "chrome-error:" || u.protocol === "about:", { timeout: 3_000 }).catch(() => null);
      await page.waitForLoadState("load", { timeout: 3_000 }).catch(() => null);
    }
    // a resposta do próprio documento já é reportada pelo status; não repetir como "resposta de erro"
    const doc = caminho(base + esperado.path, base);
    const outras5xx = respostas5xx.filter((r) => !r.endsWith(` em ${doc}`));
    Object.assign(obtido, { errosJs, falhasDeCarga, respostas5xx: outras5xx });
    return { problemas: avaliarVisita(esperado, obtido), obtido };
  };
}
