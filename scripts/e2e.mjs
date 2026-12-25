// Testes de ponta a ponta no navegador: percorrem os fluxos principais com os dados de demonstração.
// CRIAM, ALTERAM e EXCLUEM registros — por isso só rodam contra um endereço local (ver scripts/e2e-lib.mjs).
//
// Preparo: banco local com `npm run db:seed`, sistema rodando com NUCLEO_ISOLADO=1 e, para as partes de superadmin,
//   SUPERADMIN_EMAILS=super@nucleo.test e ALLOW_SUPERADMIN_SIGNUP=true (só no ambiente local de teste).
// Uso:  npm run test:e2e                 todas as partes
//       npm run test:e2e -- auth crm     só as partes indicadas
import { BASE, abrirDialogo, clicar, confirmar, contexto, dialogo, enderecoNovo, entrar, errosDe, fechar, ignorado, ir, ok, preencher, resumo, sessao, texto, titulo, resultados } from "./e2e-lib.mjs";

const DEMO = { email: "demo@nucleo.app", senha: "demo1234" };
const SUPER = { email: process.env.E2E_SUPER_EMAIL ?? "super@nucleo.test", senha: "super-e2e-1234" };
const marca = Date.now().toString(36).slice(-5).toUpperCase(); // distingue os registros de cada execução
const caminhoDe = (page) => new URL(page.url()).pathname + new URL(page.url()).search;

const partes = {
  // ------------------------------------------------------------------ autenticação, cadastro e senha
  async auth() {
    const anon = await contexto();
    await ir(anon, "/deals");
    ok(caminhoDe(anon) === "/login?next=%2Fdeals", "sem sessão, tela protegida leva ao login guardando o destino", caminhoDe(anon));

    await anon.fill("input[name=email]", DEMO.email);
    await anon.fill("input[name=password]", "senha-errada");
    await anon.press("input[name=password]", "Enter");
    await anon.waitForTimeout(1500);
    ok((await texto(anon)).includes("E-mail ou senha inválidos") && caminhoDe(anon).startsWith("/login"), "senha errada é recusada com mensagem");
    ok((await anon.inputValue("input[name=email]")) === DEMO.email, "depois da senha errada, o e-mail digitado continua no campo", await anon.inputValue("input[name=email]"));

    await anon.fill("input[name=email]", DEMO.email);
    await anon.fill("input[name=password]", DEMO.senha);
    await anon.press("input[name=password]", "Enter");
    await anon.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20_000 }).catch(() => null);
    ok(caminhoDe(anon) === "/deals", "depois de entrar, volta para a tela pedida", caminhoDe(anon));
    ok((await titulo(anon)).startsWith("Negócios"), "a tela pedida abre de fato", await anon.title());

    await ir(anon, "/login");
    ok(caminhoDe(anon) === "/", "com sessão, /login leva ao painel", caminhoDe(anon));
    await anon.goto(BASE + "/api/logout", { waitUntil: "networkidle" });
    ok(caminhoDe(anon).startsWith("/login"), "sair leva ao login", caminhoDe(anon));
    await ir(anon, "/contacts");
    ok(caminhoDe(anon).startsWith("/login"), "depois de sair, a sessão não vale mais", caminhoDe(anon));
    ok(!errosDe(anon), "login e saída sem erro de servidor ou de JavaScript", errosDe(anon));

    // limite de tentativas: 5 senhas erradas em 15 minutos e a 6ª é recusada. E-mail descartável e endereço
    // próprio, para o contador não atrapalhar as outras entradas da suíte.
    const insistente = await contexto({ endereco: enderecoNovo() });
    const alvo = `limite.${marca.toLowerCase()}@nucleo.test`;
    await ir(insistente, "/login");
    for (let i = 1; i <= 6; i++) {
      await insistente.fill("input[name=email]", alvo);
      await insistente.fill("input[name=password]", `senha-errada-${i}`);
      await insistente.press("input[name=password]", "Enter");
      // a resposta chegou quando o formulário é limpo (a senha some do campo); enviar antes disso não conta, o botão ainda está ocupado
      await insistente.waitForFunction(() => document.querySelector("input[name=password]")?.value === "", null, { timeout: 10_000 }).catch(() => null);
      if (i === 5) ok((await texto(insistente)).includes("E-mail ou senha inválidos"), "até a 5ª senha errada, a resposta é a comum");
    }
    ok(/Muitas tentativas seguidas\. Aguarde \d+ minutos? e tente de novo\./.test(await texto(insistente)), "a 6ª tentativa em 15 minutos é recusada com aviso e prazo");
    ok(caminhoDe(insistente).startsWith("/login") && (await insistente.inputValue("input[name=email]")) === alvo, "depois do limite, continua no login com o e-mail no campo");
    ok(!errosDe(insistente), "limite de tentativas sem erro de servidor ou de JavaScript", errosDe(insistente));

    // cadastro: validações e criação de uma empresa nova
    await ir(anon, "/register");
    const campos = async (dados) => {
      for (const [k, v] of Object.entries(dados)) await anon.fill(`input[name=${k}]`, v);
    };
    await campos({ name: "Pessoa Teste", company: `Empresa E2E ${marca}`, email: `pessoa-${marca.toLowerCase()}@nucleo.test`, password: "curta" });
    await anon.press("input[name=password]", "Enter");
    await anon.waitForTimeout(1200);
    ok(caminhoDe(anon).startsWith("/register") && (await anon.locator("input[name=password]:invalid").count()) === 1, "cadastro não envia senha curta (o navegador barra antes)", caminhoDe(anon));
    // e-mail já cadastrado com outra senha: recusa e devolve o que foi digitado (menos a senha)
    await campos({ email: DEMO.email, password: "outra-senha-1234" });
    await anon.press("input[name=password]", "Enter");
    await anon.waitForTimeout(1500);
    ok(/já está cadastrado/.test(await texto(anon)), "cadastro recusa e-mail já cadastrado com outra senha", (await texto(anon)).slice(-200));
    ok((await anon.inputValue("input[name=company]")) === `Empresa E2E ${marca}` && (await anon.inputValue("input[name=email]")) === DEMO.email && (await anon.inputValue("input[name=password]")) === "", "depois do erro, o cadastro mantém o que foi digitado (menos a senha)", await anon.inputValue("input[name=company]"));
    await campos({ email: `pessoa-${marca.toLowerCase()}@nucleo.test`, password: "senha-e2e-1234" });
    await anon.press("input[name=password]", "Enter");
    await anon.waitForURL((u) => !u.pathname.startsWith("/register"), { timeout: 30_000 }).catch(() => null);
    ok(caminhoDe(anon) === "/?welcome=1", "cadastro cria a empresa e entra no painel", caminhoDe(anon));
    await ir(anon, "/settings/pipelines");
    ok(/Vendas/.test(await texto(anon)), "a empresa nova já nasce com funil configurado");
    ok(!errosDe(anon), "cadastro sem erro de servidor ou de JavaScript", errosDe(anon));
    await anon.context().close();

    // cadastro com o nome de uma empresa existente vira pedido de acesso (não entra direto)
    const intruso = await contexto();
    await ir(intruso, "/register");
    for (const [k, v] of Object.entries({ name: "Intruso Teste", company: "Acme Soluções", email: `intruso-${marca.toLowerCase()}@nucleo.test`, password: "senha-e2e-1234" })) await intruso.fill(`input[name=${k}]`, v);
    await intruso.press("input[name=password]", "Enter");
    await intruso.waitForTimeout(2500);
    ok(caminhoDe(intruso).startsWith("/register") && /pedido de acesso/.test(await texto(intruso)), "nome de empresa existente vira pedido de acesso, sem entrada automática", (await texto(intruso)).slice(0, 200));
    await ir(intruso, "/contacts");
    ok(caminhoDe(intruso).startsWith("/login"), "quem pediu acesso continua sem sessão", caminhoDe(intruso));
    await intruso.context().close();

    // esqueci minha senha (sem serviço de e-mail em ambiente isolado: orienta a procurar o administrador)
    const esq = await contexto();
    await ir(esq, "/forgot");
    await esq.fill("input[name=email]", "bruno@nucleo.app");
    await esq.press("input[name=email]", "Enter");
    await esq.waitForTimeout(1500);
    ok(/administrador|enviamos|link/i.test(await texto(esq)), "esqueci minha senha responde com orientação", (await texto(esq)).slice(0, 200));
    ok(!errosDe(esq), "esqueci minha senha sem erro", errosDe(esq));
    await esq.context().close();

    // redefinição: o administrador gera o link de uso único e a pessoa cria a senha nova
    // sessão que a pessoa já tinha aberta em outro aparelho: precisa cair quando a senha for trocada
    const aberta = await sessao("bruno@nucleo.app", DEMO.senha);
    await ir(aberta, "/contacts");
    const estavaDentro = caminhoDe(aberta) === "/contacts";
    const adm = await sessao(DEMO.email, DEMO.senha);
    await adm.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
    await ir(adm, "/settings/users");
    const linhaDe = (email) => adm.locator("main div.py-3").filter({ hasText: email }).last();
    await linhaDe("bruno@nucleo.app").locator("button", { hasText: "Redefinir senha" }).click();
    await adm.waitForTimeout(1500);
    const link = await adm.evaluate(() => navigator.clipboard.readText()).catch(() => "");
    if (!ok(/\/reset\/[\w-]{16,}$/.test(link), "administrador gera o link de redefinição de senha", link.slice(0, 80))) return;
    const pessoa = await contexto();
    await pessoa.goto(link, { waitUntil: "networkidle" });
    const novaSenha = `nova-${marca.toLowerCase()}-1234`;
    for (const campo of await pessoa.locator("input[type=password]").all()) await campo.fill(novaSenha);
    await pessoa.locator("input[type=password]").last().press("Enter");
    await pessoa.waitForTimeout(2500);
    ok(!/inválido|expirad/i.test(await texto(pessoa)), "link de redefinição aceita a senha nova", (await texto(pessoa)).slice(0, 200));
    await ir(aberta, "/contacts");
    ok(estavaDentro && caminhoDe(aberta).startsWith("/login"), "redefinir a senha derruba a sessão que estava aberta em outro aparelho", `${estavaDentro} ${caminhoDe(aberta)}`);
    await aberta.context().close();
    await pessoa.goto(BASE + "/api/logout", { waitUntil: "networkidle" });
    ok(await entrar(pessoa, "bruno@nucleo.app", novaSenha), "entra com a senha nova");
    const velha = await contexto();
    ok(!(await entrar(velha, "bruno@nucleo.app", DEMO.senha)), "a senha antiga deixa de valer");
    await velha.goto(link, { waitUntil: "networkidle" });
    ok(/inválido|expirad|utilizado/i.test(await texto(velha)), "o link de redefinição é de uso único", (await texto(velha)).slice(0, 200));
    // devolve a senha de demonstração, para o banco continuar servindo às outras partes
    await ir(adm, "/settings/users");
    await linhaDe("bruno@nucleo.app").locator("button", { hasText: "Redefinir senha" }).click();
    await adm.waitForTimeout(1500);
    const volta = await contexto();
    await volta.goto(await adm.evaluate(() => navigator.clipboard.readText()), { waitUntil: "networkidle" });
    for (const campo of await volta.locator("input[type=password]").all()) await campo.fill(DEMO.senha);
    await volta.locator("input[type=password]").last().press("Enter");
    await volta.waitForTimeout(2000);
    for (const p of [adm, pessoa, velha, volta]) await p.context().close();
  },

  // ------------------------------------------------------------------ contatos e empresas
  async crm() {
    const p = await sessao(DEMO.email, DEMO.senha);
    const nome = `Contato E2E ${marca}`;
    const empresa = `Empresa Cliente ${marca}`;

    // empresa: criar, consultar, editar
    await ir(p, "/companies");
    let d = await abrirDialogo(p, "Empresa");
    if (!ok(!!d, "abre o formulário de nova empresa")) return;
    await preencher(d, { name: empresa, document: "11.222.333/0001-81", city: "Goiânia", state: "GO", phone: "(62) 3333-4444" });
    { const msg = await confirmar(p); ok(msg === null, "salva a empresa nova", msg ?? ""); }
    await ir(p, "/companies");
    ok((await texto(p, "main")).includes(empresa), "a empresa aparece na lista depois de recarregar");
    await p.locator("main a", { hasText: empresa }).first().click();
    await p.waitForURL(/\/companies\/[^/]+$/, { timeout: 15_000 }).catch(() => null);
    ok(/\/companies\/[^/]+$/.test(caminhoDe(p)) && (await texto(p, "main")).includes("Goiânia"), "a ficha da empresa mostra os dados gravados", caminhoDe(p));
    const fichaEmpresa = caminhoDe(p);
    d = await abrirDialogo(p, "Editar");
    if (ok(!!d, "abre a edição da empresa")) {
      await preencher(d, { city: "Anápolis" });
      { const msg = await confirmar(p); ok(msg === null, "salva a edição da empresa", msg ?? ""); }
      await ir(p, fichaEmpresa);
      ok((await texto(p, "main")).includes("Anápolis"), "a edição da empresa persiste");
    }

    // contato: validação, criar, consultar, buscar, editar
    await ir(p, "/contacts");
    d = await abrirDialogo(p, "Contato");
    if (!ok(!!d, "abre o formulário de novo contato")) return;
    await d.locator("button", { hasText: /^\s*Salvar\s*$/ }).click();
    await p.waitForTimeout(600);
    ok(await d.isVisible(), "contato sem nome não é salvo (campo obrigatório)");
    await preencher(d, { name: nome, email: `contato-${marca.toLowerCase()}@exemplo.test`, phone: `(62) 9${String(Date.now()).slice(-8, -4)}-${String(Date.now()).slice(-4)}`, position: "Compras" });
    { const msg = await confirmar(p); ok(msg === null, "salva o contato novo", msg ?? ""); }
    await ir(p, `/contacts?q=${encodeURIComponent(nome)}`);
    ok((await texto(p, "main")).includes(nome), "o contato aparece na busca depois de recarregar");
    await p.locator("main a", { hasText: nome }).first().click();
    await p.waitForURL(/\/contacts\/[^/]+$/, { timeout: 15_000 }).catch(() => null);
    const fichaContato = caminhoDe(p);
    ok(/\/contacts\/[^/]+$/.test(fichaContato) && (await texto(p, "main")).includes("Compras"), "a ficha do contato mostra os dados gravados", fichaContato);
    d = await abrirDialogo(p, "Editar");
    if (ok(!!d, "abre a edição do contato")) {
      await preencher(d, { position: "Diretoria" });
      { const msg = await confirmar(p); ok(msg === null, "salva a edição do contato", msg ?? ""); }
      await ir(p, fichaContato);
      ok((await texto(p, "main")).includes("Diretoria"), "a edição do contato persiste");
    }

    // exportação: o CSV traz o registro criado
    const csv = await p.request.get(`${BASE}/api/export/contacts`);
    ok(csv.status() === 200 && (csv.headers()["content-type"] ?? "").includes("text/csv") && (await csv.text()).includes(nome), "a exportação de contatos traz o contato criado");

    // exclusão → lixeira → restauração
    await ir(p, fichaContato);
    if (ok(await clicar(p, "Excluir"), "a ficha do contato tem o botão de excluir")) {
      const conf = dialogo(p);
      if (await conf.isVisible().catch(() => false)) await conf.locator("button", { hasText: /Excluir|Confirmar|Sim/ }).last().click();
      await p.waitForLoadState("networkidle").catch(() => null);
      await p.waitForTimeout(800);
      await ir(p, `/contacts?q=${encodeURIComponent(nome)}`);
      ok(!(await texto(p, "main")).includes(nome), "o contato excluído sai da lista");
      await ir(p, "/settings/trash");
      ok((await texto(p, "main")).includes(nome), "o contato excluído aparece na lixeira");
      const item = p.locator("main li").filter({ hasText: nome }).first();
      await item.locator("button", { hasText: /Restaurar/ }).first().click();
      await p.waitForLoadState("networkidle").catch(() => null);
      await p.waitForTimeout(800);
      await ir(p, `/contacts?q=${encodeURIComponent(nome)}`);
      ok((await texto(p, "main")).includes(nome), "o contato restaurado volta para a lista");
      await ir(p, "/settings/audit");
      ok((await texto(p, "main")).includes(nome), "a auditoria registra as ações sobre o contato");
    }
    ok(!errosDe(p), "contatos e empresas sem erro de servidor ou de JavaScript", errosDe(p));
    await p.context().close();
  },
  // ------------------------------------------------------------------ produtos, negócios, propostas, contratos e pedidos
  async vendas() {
    const p = await sessao(DEMO.email, DEMO.senha);
    const produto = `Produto E2E ${marca}`;
    const negocio = `Negócio E2E ${marca}`;

    // produto: criar, editar e conferir que persiste
    await ir(p, "/products");
    let d = await abrirDialogo(p, "Produto");
    if (!ok(!!d, "abre o formulário de novo produto")) return;
    await preencher(d, { name: produto, sku: `E2E-${marca}`, price: "1500", description: "Criado pelo teste de ponta a ponta" });
    { const msg = await confirmar(p); ok(msg === null, "salva o produto novo", msg ?? ""); }
    await ir(p, "/products");
    ok((await texto(p, "main")).includes(produto), "o produto aparece no catálogo depois de recarregar");
    await p.locator("main tr").filter({ hasText: produto }).locator('button[aria-label="Editar"]').click().catch(() => null);
    d = dialogo(p);
    await d.waitFor({ state: "visible", timeout: 5_000 }).catch(() => null);
    if (ok(await d.isVisible().catch(() => false), "abre a edição do produto")) {
      await preencher(d, { price: "1750" });
      { const msg = await confirmar(p); ok(msg === null, "salva a edição do produto", msg ?? ""); }
      await ir(p, "/products");
      ok(/1\.750/.test(await texto(p, "main")), "o preço editado do produto persiste");
    }

    // estoque: começar a controlar, dar entrada e ajustar (a baixa pelo pedido é conferida mais abaixo)
    const estoqueDe = async () => {
      await ir(p, "/products?tab=stock");
      const linha = p.locator("main tr").filter({ hasText: produto }).first();
      return (await linha.count()) ? (await linha.locator("td").nth(1).innerText()).replace(/\s+/g, " ").trim() : null;
    };
    const registrar = async (campos) => {
      const dm = dialogo(p);
      await dm.waitFor({ state: "visible", timeout: 5_000 }).catch(() => null);
      if (!(await dm.isVisible().catch(() => false))) return "o formulário de estoque não abriu";
      if (campos.dir && !(await dm.locator('[name="dir"]').count())) delete campos.dir;
      await preencher(dm, campos);
      return confirmar(p, "Registrar");
    };
    await ir(p, "/products?tab=stock");
    await p.locator("main select").filter({ has: p.locator("option", { hasText: produto }) }).first().selectOption({ label: produto }).catch(() => null);
    await clicar(p, "Registrar estoque inicial");
    { const msg = await registrar({ dir: "in", qty: "10", note: "Estoque inicial do teste" }); ok(msg === null, "registra a entrada de estoque", msg ?? ""); }
    ok(/^10\b/.test((await estoqueDe()) ?? ""), "o estoque do produto passa a ser controlado com a quantidade informada", String(await estoqueDe()));
    await p.locator("main tr").filter({ hasText: produto }).first().locator('button[aria-label="Ajustar"]').click().catch(() => null);
    { const msg = await registrar({ dir: "out", qty: "3", note: "Avaria (teste)" }); ok(msg === null, "registra o ajuste de saída", msg ?? ""); }
    ok(/^7\b/.test((await estoqueDe()) ?? ""), "o ajuste de saída reduz o estoque", String(await estoqueDe()));

    // negócio: criar, mover de etapa, anotar
    await ir(p, "/deals");
    d = await abrirDialogo(p, "Negócio");
    if (!ok(!!d, "abre o formulário de novo negócio")) return;
    await preencher(d, { title: negocio, value: "3000" });
    { const msg = await confirmar(p, "Salvar"); ok(msg === null, "salva o negócio novo", msg ?? ""); }
    await ir(p, "/deals");
    const coluna = async (etapa) => (await p.locator("main").locator("section, div").filter({ has: p.locator(`:scope > * >> text=${etapa}`) }).count()) > 0;
    void coluna;
    ok((await texto(p, "main")).includes(negocio), "o negócio aparece no funil");
    await ir(p, `/deals?view=list&q=${encodeURIComponent(negocio)}`);
    ok((await texto(p, "main")).includes(negocio), "o negócio aparece na lista, pela busca");
    await p.locator("main a", { hasText: negocio }).first().click();
    await p.waitForURL(/\/deals\/[^/?]+$/, { timeout: 15_000 }).catch(() => null);
    const fichaNegocio = caminhoDe(p);
    if (!ok(/\/deals\/[^/?]+$/.test(fichaNegocio), "abre a ficha do negócio", fichaNegocio)) return;
    await p.locator('main button[title="Mover para Qualificação"]').click();
    await p.waitForLoadState("networkidle").catch(() => null);
    await p.waitForTimeout(800);
    const etapaNoBanco = async () => p.evaluate(async (id) => (await (await fetch(`/api/lookup?type=deal&q=`)).json()).length ?? id, fichaNegocio).catch(() => null);
    void etapaNoBanco;
    await ir(p, "/deals");
    const colunaDoCartao = await p.evaluate((titulo) => {
      const cartao = [...document.querySelectorAll("main a")].find((a) => a.textContent.includes(titulo));
      for (let el = cartao; el; el = el.parentElement) {
        const cab = el.querySelector(":scope > header, :scope > div > h3, :scope > h3, :scope > div:first-child");
        if (cab && /Prospecção|Qualificação|Apresentação|Proposta|Negociação/i.test(cab.textContent) && !cab.contains(cartao)) return cab.textContent.replace(/\s+/g, " ").trim().slice(0, 40);
      }
      return null;
    }, negocio);
    ok(/Qualifica/i.test(colunaDoCartao ?? ""), "mudar a etapa na ficha move o cartão no funil", colunaDoCartao ?? "coluna não identificada");
    await ir(p, fichaNegocio);
    await p.locator("main textarea[placeholder^='Escreva uma nota']").fill(`Nota do teste ${marca}`);
    await p.locator("main button", { hasText: "Salvar nota" }).click();
    await p.waitForTimeout(1200);
    await ir(p, fichaNegocio);
    ok((await texto(p, "main")).includes(`Nota do teste ${marca}`), "a nota do negócio persiste");

    // proposta a partir do negócio: item do catálogo, total, link público e aceite pelo cliente
    await p.locator("main a", { hasText: /^\s*Proposta\s*$/ }).first().click();
    await p.waitForURL(/\/proposals\/new/, { timeout: 15_000 }).catch(() => null);
    await p.waitForLoadState("networkidle").catch(() => null);
    if (!ok(caminhoDe(p).startsWith("/proposals/new?deal="), "o botão Proposta abre a proposta já ligada ao negócio", caminhoDe(p))) return;
    await p.fill("input[name=title]", `Proposta E2E ${marca}`);
    await p.locator("input[placeholder='Buscar produto ou SKU']").fill(produto);
    await p.waitForTimeout(500);
    await p.locator("main button", { hasText: produto }).first().click();
    await p.locator("main button", { hasText: "Salvar proposta" }).first().click();
    await p.waitForURL(/\/proposals\/(?!new)[^/?]+$/, { timeout: 20_000 }).catch(() => null);
    await p.waitForLoadState("networkidle").catch(() => null);
    const fichaProposta = caminhoDe(p);
    if (!ok(/\/proposals\/(?!new)[^/?]+$/.test(fichaProposta), "salva a proposta e abre a ficha", fichaProposta + " " + (await texto(p, "main")).slice(-160))) return;
    ok(/1\.750/.test(await texto(p, "main")), "a proposta traz o item do catálogo com o preço atual");
    await p.locator("main button", { hasText: "Gerar link de envio" }).click();
    await p.waitForTimeout(1500);
    await ir(p, fichaProposta);
    const linkPublico = await p.locator("main a[href^='/p/']").first().getAttribute("href");
    if (!ok(!!linkPublico, "gera o link público da proposta")) return;
    const cliente = await contexto();
    const stProposta = await ir(cliente, linkPublico);
    ok(stProposta === 200 && (await texto(cliente)).includes(`Proposta E2E ${marca}`), "o cliente abre a proposta pelo link, sem login", String(stProposta));
    await cliente.locator("button", { hasText: "Aceitar proposta" }).click();
    await cliente.fill("input[name=name]", "Cliente de Teste");
    await cliente.fill("input[name=email]", "cliente@exemplo.test");
    await cliente.check("input[name=agree]");
    await cliente.locator("form button", { hasText: "Confirmar aceite" }).click();
    await cliente.locator("text=Proposta aceita").first().waitFor({ timeout: 15_000 }).catch(() => null);
    ok((await texto(cliente)).includes("Proposta aceita"), "o cliente aceita a proposta pelo link", (await texto(cliente)).slice(-200));
    ok(!errosDe(cliente), "página pública da proposta sem erro", errosDe(cliente));
    await cliente.context().close();
    await ir(p, fichaProposta);
    ok((await texto(p, "main")).includes("Cliente de Teste") && (await p.locator("main button", { hasText: "Gerar link de envio" }).count()) === 0, "a ficha da proposta mostra quem aceitou", (await texto(p, "main")).slice(0, 200));
    await ir(p, fichaNegocio);
    ok((await p.locator("main button", { hasText: "Reabrir" }).count()) === 1 && (await p.locator("main button", { hasText: /^\s*Perdido\s*$/ }).count()) === 0, "o aceite da proposta marca o negócio como ganho");
    await ir(p, "/orders");
    const pedidos = await texto(p, "main");
    ok(pedidos.includes(`1 × ${produto}`) && /PED-\d+/.test(pedidos), "o aceite gera o pedido com o item da proposta", pedidos.slice(280, 600));
    ok(/^6\b/.test((await estoqueDe()) ?? ""), "o pedido dá baixa no estoque do produto", String(await estoqueDe()));
    await ir(p, "/orders");
    const linhaPedido = p.locator("main tr").filter({ hasText: produto }).first();
    await linhaPedido.locator("select").selectOption({ label: "Em separação" }).catch(() => null);
    await p.waitForTimeout(1200);
    await ir(p, "/orders");
    ok(/EM SEPARAÇÃO\s*0*[1-9]/i.test(await texto(p, "main")), "o status do pedido muda e persiste", (await texto(p, "main")).slice(280, 420));

    // contrato: texto livre, PDF, liberação e assinatura pelo link público
    await ir(p, "/contracts/new");
    await p.locator("main button", { hasText: "Escrever agora" }).click();
    await p.fill("input[name=title]", `Contrato E2E ${marca}`);
    await p.fill("textarea[name=body]", "CONTRATO DE PRESTAÇÃO DE SERVIÇOS\n\nCláusula 1 — Objeto: serviços de teste.\nCláusula 2 — Valor: R$ 1.750,00.");
    await p.locator("main input[placeholder='Nome completo']").first().fill("Signatário de Teste");
    await p.locator("main input[placeholder='E-mail']").first().fill("signatario@exemplo.test");
    // a captura facial depende de câmera, que não existe no navegador de teste: este contrato dispensa a selfie
    const selfie = p.locator("main input[name=requireSelfie], main input[type=checkbox]").first();
    if (await selfie.isChecked().catch(() => false)) await selfie.uncheck();
    await p.locator("main button", { hasText: "Salvar como rascunho" }).click();
    await p.waitForURL(/\/contracts\/(?!new)[^/?]+$/, { timeout: 20_000 }).catch(() => null);
    await p.waitForLoadState("networkidle").catch(() => null);
    const fichaContrato = caminhoDe(p);
    if (!ok(/\/contracts\/(?!new)[^/?]+$/.test(fichaContrato), "salva o contrato como rascunho", fichaContrato + " " + (await texto(p, "main")).slice(-160))) return;
    const pdf = await p.request.get(`${BASE}/api${fichaContrato}/pdf`);
    const corpo = await pdf.body();
    ok(pdf.status() === 200 && (pdf.headers()["content-type"] ?? "").includes("application/pdf") && corpo.subarray(0, 5).toString() === "%PDF-" && corpo.length > 1000, "o PDF do contrato é gerado", `${pdf.status()} ${pdf.headers()["content-type"]} ${corpo.length} bytes`);
    await p.locator("main button", { hasText: "Liberar para assinatura" }).click();
    await p.waitForTimeout(1500);
    await ir(p, fichaContrato);
    const linkAssinatura = await p.evaluate(() => [...document.querySelectorAll("main a[href*='/c/'], main input")].map((e) => e.getAttribute("href") ?? e.value ?? "").map((v) => (v.match(/\/c\/[\w-]+/) ?? [])[0]).find(Boolean) ?? document.body.innerHTML.match(/\/c\/[\w-]{10,}/)?.[0] ?? null);
    if (!ok(!!linkAssinatura, "liberar o contrato gera o link de assinatura")) return;
    const signatario = await contexto();
    const stContrato = await ir(signatario, linkAssinatura);
    ok(stContrato === 200 && /Cláusula 1|Contrato E2E/.test(await texto(signatario)), "o signatário abre o contrato pelo link, sem login", String(stContrato));
    const quadro = signatario.locator("canvas").first();
    await quadro.scrollIntoViewIfNeeded();
    const caixa = await quadro.boundingBox();
    if (caixa) {
      await signatario.mouse.move(caixa.x + 30, caixa.y + caixa.height / 2);
      await signatario.mouse.down();
      for (let i = 1; i <= 12; i++) await signatario.mouse.move(caixa.x + 30 + i * 14, caixa.y + caixa.height / 2 + (i % 2 ? -18 : 18), { steps: 3 });
      await signatario.mouse.up();
    }
    await signatario.locator("input[type=checkbox]").first().check();
    const assinar = signatario.locator("button", { hasText: "Assinar documento" });
    if (ok(await assinar.isEnabled().catch(() => false), "com nome, assinatura e aceite, o botão de assinar libera")) {
      await assinar.click();
      await signatario.waitForTimeout(3000);
      ok(/assinatura foi registrada/i.test(await texto(signatario)), "a assinatura é registrada", (await texto(signatario)).slice(-200));
      const via = await signatario.request.get(`${BASE}/api/public/contract/${linkAssinatura.split("/").pop()}/pdf`);
      ok(via.status() === 200 && (await via.body()).subarray(0, 5).toString() === "%PDF-", "a via assinada sai em PDF", String(via.status()));
      await ir(p, fichaContrato);
      ok(/Assinado/i.test(await texto(p, "main")), "a ficha do contrato mostra a assinatura");
    }
    ok(!errosDe(signatario), "página pública do contrato sem erro", errosDe(signatario));
    await signatario.context().close();

    // perdido com motivo, reabrir e excluir
    await ir(p, "/deals");
    d = await abrirDialogo(p, "Negócio");
    await preencher(d, { title: `${negocio} B`, value: "500" });
    await confirmar(p, "Salvar e abrir");
    await p.waitForURL(/\/deals\/[^/?]+$/, { timeout: 15_000 }).catch(() => null);
    await p.waitForLoadState("networkidle").catch(() => null);
    const fichaB = caminhoDe(p);
    if (ok(/\/deals\/[^/?]+$/.test(fichaB), "“Salvar e abrir” leva direto à ficha do negócio", fichaB)) {
      await p.locator("main button", { hasText: /^\s*Perdido\s*$/ }).click();
      const m = dialogo(p);
      await m.waitFor({ state: "visible", timeout: 5000 }).catch(() => null);
      const motivo = m.locator("select").first();
      if (await motivo.count()) await motivo.selectOption({ index: 1 }).catch(() => null);
      else await m.locator("button").filter({ hasNotText: /Marcar como perdido|Cancelar/ }).first().click().catch(() => null);
      await m.locator("button", { hasText: "Marcar como perdido" }).click();
      await p.waitForTimeout(1500);
      await ir(p, fichaB);
      ok(/Perdido/.test(await texto(p, "main")) && (await p.locator("main button", { hasText: "Reabrir" }).count()) === 1, "marca o negócio como perdido com motivo");
      await p.locator("main button", { hasText: "Reabrir" }).click();
      await p.waitForTimeout(1200);
      await ir(p, fichaB);
      ok((await p.locator("main button", { hasText: /^\s*Ganho\s*$/ }).count()) === 1, "reabre o negócio perdido");
      await clicar(p, "Excluir");
      await p.waitForURL((u) => u.pathname === "/deals", { timeout: 10_000 }).catch(() => null);
      await ir(p, `/deals?view=list&q=${encodeURIComponent(negocio + " B")}`);
      ok(!(await texto(p, "main")).includes(`${negocio} B`), "o negócio excluído sai da lista");
      await ir(p, "/settings/trash");
      ok((await texto(p, "main")).includes(`${negocio} B`), "o negócio excluído vai para a lixeira");
    }
    ok(!errosDe(p), "vendas sem erro de servidor ou de JavaScript", errosDe(p));
    await p.context().close();
  },
  // ------------------------------------------------------------------ painel, atividades, calendário, relatórios, importação, avisos
  async operacao() {
    const p = await sessao(DEMO.email, DEMO.senha);
    const atividade = `Atividade E2E ${marca}`;

    // painel e relatórios: abrem com números e respondem ao filtro de período
    await ir(p, "/");
    ok((await titulo(p)).startsWith("Painel") && /R\$\s*[\d.]+/.test(await texto(p, "main")), "o painel abre com indicadores em reais", (await texto(p, "main")).slice(0, 160));
    await ir(p, "/reports");
    const relatorio = await texto(p, "main");
    ok((await titulo(p)).startsWith("Relatórios") && /R\$\s*[\d.]+/.test(relatorio), "os relatórios abrem com valores");
    const stPeriodo = await ir(p, "/reports?period=year");
    ok(stPeriodo === 200 && (await titulo(p)).startsWith("Relatórios") && !/Algo deu errado/.test(await texto(p, "main")), "os relatórios aceitam o filtro de período", String(stPeriodo));
    const stInvalido = await ir(p, "/reports?period=nao-existe&pipeline=nao-existe");
    ok(stInvalido === 200 && !/Algo deu errado/.test(await texto(p, "main")), "filtro inválido nos relatórios não quebra a tela", String(stInvalido));

    // atividade: agendar para hoje, ver no calendário e no "Meu dia", concluir
    await ir(p, "/activities");
    let d = await abrirDialogo(p, "Atividade");
    if (!ok(!!d, "abre o formulário de nova atividade")) return;
    await d.locator("button", { hasText: /^\s*Reunião\s*$/i }).first().click();
    const hoje = await p.evaluate(() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`; });
    await preencher(d, { title: atividade, dueAt: `${hoje}T23:45`, description: "Criada pelo teste de ponta a ponta" });
    { const msg = await confirmar(p, "Agendar"); ok(msg === null, "agenda a atividade", msg ?? ""); }
    await ir(p, "/activities?when=all");
    ok((await texto(p, "main")).includes(atividade), "a atividade aparece na lista depois de recarregar");
    // dia cheio: o calendário mostra quatro atividades por dia e as demais ao pedir ("+N mais")
    for (let i = 1; i <= 4; i++) {
      await ir(p, "/activities");
      const extra = await abrirDialogo(p, "Atividade");
      await preencher(extra, { title: `Extra ${i} ${marca}`, dueAt: `${hoje}T23:4${i}` });
      await confirmar(p, "Agendar");
    }
    await ir(p, "/activities?view=calendar");
    const diaMes = `${hoje.slice(8, 10)}/${hoje.slice(5, 7)}`;
    const mais = p.locator(`main button[aria-label^="Ver as"][aria-label$="de ${diaMes}"]`);
    if (ok((await mais.count()) === 1, "dia com mais de quatro atividades oferece “+N mais” no calendário", String(await mais.count()))) {
      await mais.click();
      await p.waitForTimeout(300);
    }
    const noDia = await texto(p, "main");
    ok(noDia.includes(`23:45 ${atividade}`) && [1, 2, 3, 4].every((i) => noDia.includes(`Extra ${i} ${marca}`)), "ao pedir, o calendário do mês mostra todas as atividades do dia", noDia.slice(-300));
    await ir(p, "/today");
    ok((await texto(p, "main")).includes(atividade), "a atividade de hoje aparece no “Meu dia”");
    await ir(p, "/activities?when=all");
    const linha = () => p.locator("main div").filter({ hasText: atividade }).filter({ has: p.locator('button[aria-label="Concluir"], button[aria-label="Reabrir"]') }).last();
    await linha().locator('button[aria-label="Concluir"]').click();
    await p.waitForTimeout(1200);
    await ir(p, "/activities?when=done");
    ok((await texto(p, "main")).includes(atividade), "a atividade concluída passa para “Concluídas”");
    await ir(p, "/activities");
    ok(!(await texto(p, "main")).includes(atividade), "a atividade concluída sai das pendentes");
    await ir(p, "/activities?when=done");
    await linha().locator('button[aria-label="Excluir"]').click();
    await p.waitForTimeout(1200);
    await ir(p, "/activities?when=all");
    ok(!(await texto(p, "main")).includes(atividade), "a atividade excluída some da lista");

    // importação de contatos por CSV: novos entram, repetidos não duplicam
    const csv = `nome;email;telefone;empresa\nImportado Um ${marca};imp1-${marca.toLowerCase()}@exemplo.test;(62) 98888-${String(Date.now()).slice(-4)};Empresa Importada ${marca}\nImportado Dois ${marca};imp2-${marca.toLowerCase()}@exemplo.test;;\n;sem-nome@exemplo.test;;\n`;
    const importar = async () => {
      await ir(p, "/contacts");
      await clicar(p, "Importar");
      const m = dialogo(p);
      await m.waitFor({ state: "visible", timeout: 5_000 }).catch(() => null);
      await m.locator("input[type=file]").setInputFiles({ name: "contatos.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") });
      await p.waitForTimeout(800);
      const botao = m.locator("button", { hasText: /^\s*Importar\s*\d*\s*$/ }).last();
      const rotulo = (await botao.innerText()).replace(/\s+/g, " ").trim();
      await botao.click();
      await p.waitForTimeout(2500);
      return rotulo;
    };
    const rotulo = await importar();
    ok(/Importar [23]/.test(rotulo), "o arquivo CSV é lido e mostra quantas linhas vão entrar", rotulo);
    await ir(p, `/contacts?q=${encodeURIComponent("Importado")}`);
    const lista1 = await texto(p, "main");
    ok(lista1.includes(`Importado Um ${marca}`) && lista1.includes(`Importado Dois ${marca}`), "os contatos do CSV entram na base");
    await importar();
    await ir(p, `/contacts?q=${encodeURIComponent(`Importado Um ${marca}`)}`);
    ok((await p.locator("main a", { hasText: `Importado Um ${marca}` }).count()) === 1, "importar o mesmo arquivo de novo não duplica contatos", String(await p.locator("main a", { hasText: `Importado Um ${marca}` }).count()));
    await ir(p, `/companies?q=${encodeURIComponent(`Empresa Importada ${marca}`)}`);
    ok((await texto(p, "main")).includes(`Empresa Importada ${marca}`), "a empresa citada no CSV é criada e ligada ao contato");

    // exportações: cada uma devolve CSV com cabeçalho, e só para quem está logado
    for (const [alvo, esperado] of [["contacts", `Importado Um ${marca}`], ["companies", `Empresa Importada ${marca}`], ["deals", "Negócio"]]) {
      const r = await p.request.get(`${BASE}/api/export/${alvo}`);
      const corpo = r.status() === 200 ? await r.text() : "";
      ok(r.status() === 200 && (r.headers()["content-type"] ?? "").includes("text/csv") && corpo.split("\n").length > 1 && (!esperado || corpo.includes(esperado)), `exportação de ${alvo} devolve CSV com dados`, `${r.status()} ${r.headers()["content-type"]} ${corpo.length} bytes`);
    }
    const semSessao = await contexto();
    const rAnon = await semSessao.request.get(`${BASE}/api/export/contacts`, { maxRedirects: 0 });
    ok([401, 403, 307, 302].includes(rAnon.status()) && !(await rAnon.text()).includes("Importado"), "exportação sem sessão é recusada", String(rAnon.status()));
    const rInexistente = await p.request.get(`${BASE}/api/export/nao-existe`);
    ok(rInexistente.status() === 404 || rInexistente.status() === 400, "exportação de entidade desconhecida responde 4xx, não 500", String(rInexistente.status()));
    await semSessao.context().close();

    // avisos: o sino lista os avisos do usuário e marca como lidos
    const avisos = await (await p.request.get(`${BASE}/api/notifications`)).json();
    ok(Array.isArray(avisos.items) && typeof avisos.unread === "number", "a API de avisos responde com a lista do usuário");
    await ir(p, "/");
    await p.locator('button[aria-label="Avisos"]').first().click();
    await p.waitForTimeout(800);
    const painelAvisos = await texto(p);
    ok(avisos.items.length === 0 || painelAvisos.includes(avisos.items[0].title), "o sino mostra os avisos", painelAvisos.slice(0, 120));
    if (avisos.unread > 0) {
      await p.locator("button", { hasText: "Marcar todos como lidos" }).first().click();
      await p.waitForTimeout(1200);
      const depois = await (await p.request.get(`${BASE}/api/notifications`)).json();
      ok(depois.unread === 0, "marcar todos como lidos zera os avisos pendentes", String(depois.unread));
    } else ignorado("marcar avisos como lidos", "não havia aviso pendente para o usuário de demonstração");
    ok(!errosDe(p), "operação sem erro de servidor ou de JavaScript", errosDe(p));
    await p.context().close();
  },
  // ------------------------------------------------------------------ usuários e permissões, campos, etiquetas, metas, funis, automações, identidade, perfil, auditoria
  async config() {
    const p = await sessao(DEMO.email, DEMO.senha);
    await p.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
    const m = marca.toLowerCase();
    const linhaDe = (email) => p.locator("main div.py-3").filter({ hasText: email }).last();

    // convite: gera o link, a pessoa aceita e entra como vendedora, sem acesso às telas de administração
    await ir(p, "/settings/users");
    let d = await abrirDialogo(p, "Adicionar usuário");
    if (!ok(!!d, "abre o formulário de novo usuário")) return;
    await preencher(d, { email: `vendedor-${m}@nucleo.test` });
    { const msg = await confirmar(p, "Gerar convite"); ok(msg === null, "gera o convite", msg ?? ""); }
    const convite = await p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
    if (!ok(/\/invite\/[\w-]{16,}$/.test(convite), "o link do convite é copiado para o administrador", convite.slice(0, 60))) return;
    const vend = await contexto();
    await vend.goto(convite, { waitUntil: "networkidle" });
    await vend.fill("input[name=name]", "Vendedor Teste");
    await vend.fill("input[name=password]", "vendedor-e2e-1234");
    await vend.press("input[name=password]", "Enter");
    await vend.waitForURL((u) => !u.pathname.startsWith("/invite"), { timeout: 20_000 }).catch(() => null);
    ok(caminhoDe(vend) === "/" || caminhoDe(vend).startsWith("/?"), "quem aceita o convite entra na empresa", caminhoDe(vend));
    for (const tela of ["/settings/users", "/settings/audit", "/settings/trash", "/settings/automations", "/settings/modules", "/clients"]) {
      await ir(vend, tela);
      ok(caminhoDe(vend) !== tela, `vendedor não abre ${tela}`, caminhoDe(vend));
    }
    await vend.goto(convite, { waitUntil: "networkidle" });
    ok(/inválido|utilizado/i.test(await texto(vend)) || !caminhoDe(vend).startsWith("/invite"), "o convite não pode ser usado duas vezes", (await texto(vend)).slice(0, 160));

    // criar com senha (somente leitura): entra, mas não consegue gravar
    await ir(p, "/settings/users");
    d = await abrirDialogo(p, "Adicionar usuário");
    await d.locator("button", { hasText: /Criar com senha/i }).click();
    await preencher(d, { name: "Leitor Teste", email: `leitor-${m}@nucleo.test`, password: "leitor-e2e-1234", role: "VIEWER" });
    { const msg = await confirmar(p, "Criar usuário"); ok(msg === null, "cria usuário com senha inicial", msg ?? ""); }
    const leitor = await contexto();
    ok(await entrar(leitor, `leitor-${m}@nucleo.test`, "leitor-e2e-1234"), "o usuário criado com senha consegue entrar");
    await ir(leitor, "/contacts");
    const botaoNovo = leitor.locator("main button", { hasText: /^\s*Contato\s*$/ });
    if (await botaoNovo.count()) {
      await botaoNovo.first().click();
      const dl = dialogo(leitor);
      await dl.waitFor({ state: "visible", timeout: 5_000 }).catch(() => null);
      await preencher(dl, { name: `Não Deveria Existir ${marca}` });
      await dl.locator("button", { hasText: /^\s*Salvar\s*$/ }).click();
      await leitor.waitForTimeout(1500);
    }
    await ir(p, `/contacts?q=${encodeURIComponent(`Não Deveria Existir ${marca}`)}`);
    ok(!(await texto(p, "main")).includes(`Não Deveria Existir ${marca}`), "perfil de visualização não consegue criar contato");

    // desativar: a sessão aberta cai e o login passa a ser recusado
    await ir(p, "/settings/users");
    await linhaDe(`leitor-${m}@nucleo.test`).locator("button", { hasText: /^\s*Desativar\s*$/ }).click();
    await p.waitForTimeout(1200);
    await ir(leitor, "/contacts");
    ok(caminhoDe(leitor).startsWith("/login"), "desativar o usuário derruba a sessão aberta dele", caminhoDe(leitor));
    ok(!(await entrar(leitor, `leitor-${m}@nucleo.test`, "leitor-e2e-1234")) && /desativado/i.test(await texto(leitor)), "usuário desativado não consegue mais entrar", (await texto(leitor)).slice(-160));
    await leitor.context().close();

    // pedido de acesso: avisa a administração, que aprova e define o perfil
    const novo = await contexto();
    await ir(novo, "/register");
    for (const [k, v] of Object.entries({ name: `Pedido Teste ${marca}`, company: "acme soluções", email: `pedido-${m}@nucleo.test`, password: "pedido-e2e-1234" })) await novo.fill(`input[name=${k}]`, v);
    await novo.press("input[name=password]", "Enter");
    await novo.waitForTimeout(2500);
    ok(/pedido de acesso/i.test(await texto(novo)), "cadastro com o nome da empresa (mesmo com outra grafia) vira pedido de acesso", (await texto(novo)).slice(-200));
    const avisos = await (await p.request.get(`${BASE}/api/notifications`)).json();
    ok(avisos.items.some((a) => a.title.includes(`Pedido Teste ${marca}`)), "a administração recebe o aviso do pedido de acesso", JSON.stringify(avisos.items.slice(0, 2)).slice(0, 200));
    await ir(p, "/settings/users");
    await linhaDe(`pedido-${m}@nucleo.test`).locator("button", { hasText: /^\s*Aprovar\s*$/ }).click();
    await p.waitForTimeout(1200);
    ok(await entrar(novo, `pedido-${m}@nucleo.test`, "pedido-e2e-1234"), "depois de aprovado, quem pediu acesso consegue entrar");
    await novo.context().close();
    await vend.context().close();

    // campo personalizado: aparece no formulário de negócio
    await ir(p, "/settings/fields");
    d = await abrirDialogo(p, "Novo campo");
    if (ok(!!d, "abre o formulário de campo personalizado")) {
      await preencher(d, { label: `Campo E2E ${marca}` });
      { const msg = await confirmar(p); ok(msg === null, "salva o campo personalizado", msg ?? ""); }
      await ir(p, "/deals");
      const dn = await abrirDialogo(p, "Negócio");
      ok(!!dn && (await dn.locator(`[name="cf_campo_e2e_${m}"]`).count()) === 1, "o campo personalizado aparece no formulário de negócio");
      await p.keyboard.press("Escape");
      await ir(p, "/settings/fields");
      await p.locator("main div").filter({ hasText: `Campo E2E ${marca}` }).filter({ has: p.locator('button[aria-label="Excluir"]') }).last().locator('button[aria-label="Excluir"]').click();
      await p.waitForTimeout(1200);
      await ir(p, "/settings/fields");
      ok(!(await texto(p, "main")).includes(`Campo E2E ${marca}`), "o campo personalizado pode ser removido");
    }

    // etiquetas e motivos de perda
    await ir(p, "/settings/tags");
    await p.fill("main input[placeholder='Nova etiqueta']", `etiqueta-${m}`);
    await p.locator("main form", { has: p.locator("input[placeholder='Nova etiqueta']") }).locator("button", { hasText: "Adicionar" }).click();
    await p.waitForTimeout(1000);
    await p.fill("main input[placeholder='Novo motivo']", `Motivo E2E ${marca}`);
    await p.locator("main form", { has: p.locator("input[placeholder='Novo motivo']") }).locator("button", { hasText: "Adicionar" }).click();
    await p.waitForTimeout(1000);
    await ir(p, "/settings/tags");
    ok((await texto(p, "main")).includes(`etiqueta-${m}`) && (await texto(p, "main")).includes(`Motivo E2E ${marca}`), "etiqueta e motivo de perda são gravados");

    // meta do mês
    await ir(p, "/settings/goals");
    await p.fill("main input[name=target]", "123456");
    await p.locator("main button", { hasText: "Salvar meta" }).click();
    await p.waitForTimeout(1200);
    await ir(p, "/settings/goals");
    ok(/123\.456/.test(await texto(p, "main")), "a meta do mês é gravada", (await texto(p, "main")).slice(0, 300));

    // funil novo e exclusão
    await ir(p, "/settings/pipelines");
    await p.fill("main input[placeholder='Nome do novo funil']", `Funil E2E ${marca}`);
    await p.locator("main button", { hasText: "Criar funil" }).click();
    await p.waitForTimeout(1500);
    await ir(p, "/settings/pipelines");
    ok((await texto(p, "main")).includes(`Funil E2E ${marca}`) || (await p.locator(`main input[value="Funil E2E ${marca}"]`).count()) > 0, "o funil novo é criado");
    await ir(p, "/deals");
    ok((await p.locator("main select option", { hasText: `Funil E2E ${marca}` }).count()) > 0 || (await texto(p, "main")).includes(`Funil E2E ${marca}`), "o funil novo aparece em Negócios");
    await ir(p, "/settings/pipelines");
    await p.locator("main button", { hasText: `Funil E2E ${marca}` }).first().click();
    await p.waitForTimeout(400);
    await p.locator("main button", { hasText: "Excluir funil" }).click().catch(() => null);
    await p.waitForTimeout(1500);
    await ir(p, "/settings/pipelines");
    ok(!(await texto(p, "main")).includes(`Funil E2E ${marca}`), "o funil criado pode ser excluído");

    // automação: criar, desligar e excluir
    await ir(p, "/settings/automations");
    d = await abrirDialogo(p, "Nova automação");
    if (ok(!!d, "abre o formulário de automação")) {
      await preencher(d, { name: `Automação E2E ${marca}`, message: "Olá! Mensagem de teste." });
      { const msg = await confirmar(p); ok(msg === null, "salva a automação", msg ?? ""); }
      await ir(p, "/settings/automations");
      ok((await texto(p, "main")).includes(`Automação E2E ${marca}`), "a automação aparece na lista");
      const item = p.locator("main div, main li").filter({ hasText: `Automação E2E ${marca}` }).filter({ has: p.locator('button[aria-label="Editar"]') }).last();
      await item.locator("input[type=checkbox]").first().click();
      await p.waitForTimeout(1000);
      await item.locator("button").last().click();
      await p.waitForTimeout(1200);
      await ir(p, "/settings/automations");
      ok(!(await texto(p, "main")).includes(`Automação E2E ${marca}`), "a automação pode ser excluída");
    }

    // automação em funcionamento: negócio criado recebe a nota definida na regra
    await ir(p, "/settings/automations");
    d = await abrirDialogo(p, "Nova automação");
    if (ok(!!d, "abre o formulário de uma segunda automação")) {
      await preencher(d, { name: `Regra E2E ${marca}`, trigger: "DEAL_CREATED", action: "ADD_NOTE" });
      await preencher(d, { note: `Nota automática ${marca}` });
      { const msg = await confirmar(p); ok(msg === null, "salva a automação de nota em negócio criado", msg ?? ""); }
      await ir(p, "/deals");
      const da = await abrirDialogo(p, "Negócio");
      await preencher(da, { title: `Negócio da regra ${marca}`, value: "100" });
      await confirmar(p, "Salvar e abrir");
      await p.waitForURL(/\/deals\/[^/?]+$/, { timeout: 15_000 }).catch(() => null);
      await ir(p, caminhoDe(p));
      ok((await texto(p, "main")).includes(`Nota automática ${marca}`), "a automação dispara: o negócio criado recebe a nota da regra", (await texto(p, "main")).slice(0, 200));
      await ir(p, "/settings/automations");
      const regra = p.locator("main div, main li").filter({ hasText: `Regra E2E ${marca}` }).filter({ has: p.locator('button[aria-label="Editar"]') }).last();
      await regra.locator("button").last().click();
      await p.waitForTimeout(1200);
      await ir(p, "/settings/automations");
      ok(!(await texto(p, "main")).includes(`Regra E2E ${marca}`), "a automação de teste é removida");
    }

    // nomenclatura (whitelabel de termos): o menu passa a usar o nome escolhido; depois volta ao original
    await ir(p, "/settings");
    const plural = p.locator('main input[name="deal.plural"]');
    const original = await plural.inputValue();
    await plural.fill("Oportunidades");
    await p.locator("main button", { hasText: "Salvar nomenclatura" }).click();
    await p.waitForTimeout(1500);
    await ir(p, "/deals");
    ok((await texto(p, "aside")).includes("Oportunidades") || (await texto(p, "nav")).includes("Oportunidades"), "a nomenclatura escolhida aparece no menu", (await texto(p, "aside")).slice(0, 200));
    ok((await texto(p, "main h1")).includes("Oportunidades"), "a nomenclatura escolhida aparece no cabeçalho da tela", await texto(p, "main h1"));
    ok((await titulo(p)).startsWith("Oportunidades"), "a nomenclatura escolhida aparece no título da aba", await p.title());
    await ir(p, "/settings");
    await p.locator('main input[name="deal.plural"]').fill(original);
    await p.locator("main button", { hasText: "Salvar nomenclatura" }).click();
    await p.waitForTimeout(1500);
    await ir(p, "/deals");
    ok((await titulo(p)).startsWith(original), "a nomenclatura volta ao original", await p.title());

    // a identidade visual (whitelabel) é do superadmin: o administrador da empresa não recebe esse painel
    await ir(p, "/settings");
    ok((await p.locator("main button", { hasText: "Salvar identidade" }).count()) === 0, "administrador da empresa não vê o painel de identidade (é do superadmin)");

    // perfil: nome e troca de senha com a senha atual errada
    await ir(p, "/settings/profile");
    await p.fill("main input[name=currentPassword]", "senha-atual-errada");
    await p.fill("main input[name=newPassword]", "qualquer-nova-1234");
    await p.locator("main button", { hasText: /^\s*Salvar\s*$/ }).click();
    await p.waitForTimeout(1500);
    const outro = await contexto();
    ok(await entrar(outro, DEMO.email, DEMO.senha), "troca de senha com a senha atual errada é recusada (a senha antiga continua valendo)");
    await outro.context().close();

    // auditoria: as ações administrativas ficam registradas
    await ir(p, "/settings/audit");
    const auditoria = await texto(p, "main");
    ok(auditoria.includes(`vendedor-${m}@nucleo.test`) || auditoria.includes(`leitor-${m}@nucleo.test`) || /convite|usuário/i.test(auditoria), "a auditoria registra as ações sobre usuários", auditoria.slice(0, 300));
    ok(!errosDe(p), "configurações sem erro de servidor ou de JavaScript", errosDe(p));
    await p.context().close();
  },
  // ------------------------------------------------------------------ superadmin: clientes, módulos de controle interno, registros, identidade
  async superadmin() {
    const s = await contexto();
    const empresa = "Operadora E2E";
    let entrou = await entrar(s, SUPER.email, SUPER.senha);
    if (!entrou) {
      // primeira execução: a conta de teste nasce pelo cadastro, liberado só neste ambiente por ALLOW_SUPERADMIN_SIGNUP
      await ir(s, "/register");
      for (const [k, v] of Object.entries({ name: "Super Teste", company: empresa, email: SUPER.email, password: SUPER.senha })) await s.fill(`input[name=${k}]`, v);
      await s.press("input[name=password]", "Enter");
      await s.waitForURL((u) => !u.pathname.startsWith("/register"), { timeout: 30_000 }).catch(() => null);
      entrou = !caminhoDe(s).startsWith("/register");
    }
    if (!entrou) {
      ignorado("fluxos de superadmin", `não foi possível entrar como ${SUPER.email}: defina SUPERADMIN_EMAILS e ALLOW_SUPERADMIN_SIGNUP=true no ambiente local de teste`);
      await s.context().close();
      return;
    }
    ok(true, "superadmin de teste entra (conta que só existe no banco local)");

    for (const [tela, prefixo] of [["/clients", "Clientes"], ["/settings/modules", "Módulos"], ["/settings/usage", "Uso"]]) {
      const st = await ir(s, tela);
      ok(st === 200 && caminhoDe(s) === tela && (await titulo(s)).startsWith(prefixo), `superadmin abre ${tela}`, `${st} ${caminhoDe(s)} ${await s.title()}`);
    }
    await ir(s, "/clients");
    ok((await texto(s, "main")).includes("Acme Soluções"), "a lista de clientes mostra as empresas da plataforma");
    await s.locator("main a", { hasText: "Acme Soluções" }).first().click();
    await s.waitForURL(/\/clients\/[^/]+$/, { timeout: 15_000 }).catch(() => null);
    ok(/\/clients\/[^/]+$/.test(caminhoDe(s)) && (await titulo(s)).startsWith("Cliente") && !/Algo deu errado/.test(await texto(s, "main")), "a ficha do cliente abre", caminhoDe(s));
    await ir(s, "/settings/usage");
    ok((await texto(s, "main")).includes("Acme Soluções"), "o uso das empresas lista os clientes");

    // módulo criado do zero: aparece no menu, recebe registros e exporta
    const modulo = `Vistorias ${marca}`;
    await ir(s, "/settings/modules");
    let d = await abrirDialogo(s, "Criar do zero");
    if (!ok(!!d, "abre o formulário de módulo novo")) return;
    await preencher(d, { name: modulo, singular: `Vistoria ${marca}`, prefix: "VIS", description: "Criado pelo teste de ponta a ponta" });
    await d.locator("button", { hasText: "Criar módulo" }).click();
    await s.waitForTimeout(2500);
    await ir(s, "/");
    const linkModulo = s.locator("aside a[href^='/m/'], nav a[href^='/m/']").filter({ hasText: modulo }).first();
    if (!ok((await linkModulo.count()) === 1, "o módulo criado aparece no menu")) return;
    const rota = await linkModulo.getAttribute("href");
    const stModulo = await ir(s, rota);
    ok(stModulo === 200 && (await titulo(s)).startsWith(modulo), "a tela do módulo abre", `${stModulo} ${await s.title()}`);
    await s.locator("main button", { hasText: /^\s*Novo\(a\)/ }).first().click();
    d = dialogo(s);
    await d.waitFor({ state: "visible", timeout: 5_000 }).catch(() => null);
    await preencher(d, { title: `Registro E2E ${marca}` });
    await d.locator("form button:not([type=button])").last().click();
    await d.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => null);
    await ir(s, rota);
    ok((await texto(s, "main")).includes(`Registro E2E ${marca}`) && /VIS-0001/.test(await texto(s, "main")), "o registro do módulo é gravado com o código do prefixo", (await texto(s, "main")).slice(0, 200));
    const expMod = await s.request.get(`${BASE}/api/export/module/${rota.split("/").pop()}`);
    ok(expMod.status() === 200 && (expMod.headers()["content-type"] ?? "").includes("text/csv") && (await expMod.text()).includes(`Registro E2E ${marca}`), "a exportação do módulo traz o registro", String(expMod.status()));
    await s.locator("main a", { hasText: `Registro E2E ${marca}` }).first().click();
    await s.waitForURL(/\/m\/[^/]+\/[^/]+$/, { timeout: 15_000 }).catch(() => null);
    ok(/\/m\/[^/]+\/[^/]+$/.test(caminhoDe(s)) && (await texto(s, "main")).includes(`Registro E2E ${marca}`), "a ficha do registro abre", caminhoDe(s));

    // o módulo é da empresa do superadmin: a empresa de demonstração não o enxerga
    const demo = await sessao(DEMO.email, DEMO.senha);
    const stFora = await ir(demo, rota);
    ok(stFora === 404 || !(await texto(demo, "main")).includes(`Registro E2E ${marca}`), "outra empresa não abre o módulo nem os registros", `${stFora} ${caminhoDe(demo)}`);
    const expFora = await demo.request.get(`${BASE}/api/export/module/${rota.split("/").pop()}`);
    ok(expFora.status() !== 200 || !(await expFora.text()).includes(`Registro E2E ${marca}`), "outra empresa não exporta o módulo", String(expFora.status()));
    await demo.context().close();

    // pacote do catálogo: revisar e instalar
    await ir(s, "/settings/modules");
    const antes = await s.locator("aside a[href^='/m/'], nav a[href^='/m/']").count();
    const revisar = s.locator("main button", { hasText: "Revisar módulos" }).first();
    if (await revisar.count()) {
      await revisar.click();
      d = dialogo(s);
      await d.waitFor({ state: "visible", timeout: 5_000 }).catch(() => null);
      const instalar = d.locator("button", { hasText: /^\s*Instalar \d+ módulo/ });
      if (await instalar.isEnabled().catch(() => false)) {
        await instalar.click();
        await s.waitForTimeout(4000);
        await ir(s, "/settings/modules");
        const depois = await s.locator("aside a[href^='/m/'], nav a[href^='/m/']").count();
        ok(depois > antes, "instalar um pacote do catálogo adiciona módulos ao menu", `${antes} → ${depois}`);
      } else ignorado("instalação de pacote do catálogo", "o primeiro pacote já estava instalado ou exige revisão de módulo sensível");
    } else ignorado("instalação de pacote do catálogo", "nenhum pacote disponível para revisar");

    // identidade da empresa (whitelabel): o nome novo aparece no título das telas; depois volta
    await ir(s, "/settings");
    const marcarNome = (valor) => s.evaluate((v) => { const el = [...document.querySelectorAll("main input:not([type=hidden])")].find((i) => i.value === v); el?.setAttribute("data-e2e", "nome-empresa"); return !!el; }, valor);
    const nomeEmpresa = s.locator('main input[data-e2e="nome-empresa"]');
    if (await marcarNome(empresa)) {
      await nomeEmpresa.fill(`${empresa} ${marca}`);
      await s.locator("main button", { hasText: "Salvar identidade" }).click();
      await s.waitForTimeout(2500);
      await ir(s, "/deals");
      ok((await titulo(s)).includes(`${empresa} ${marca}`), "o nome da empresa (identidade) é aplicado às telas", await s.title());
      await ir(s, "/settings");
      await marcarNome(`${empresa} ${marca}`);
      await nomeEmpresa.fill(empresa);
      await s.locator("main button", { hasText: "Salvar identidade" }).click();
      await s.waitForTimeout(2500);
      await ir(s, "/deals");
      ok((await titulo(s)).endsWith(empresa), "o nome da empresa volta ao original", await s.title());
    } else ignorado("identidade da empresa", "campo do nome da empresa não localizado na tela de identidade");
    ok(!errosDe(s), "superadmin sem erro de servidor ou de JavaScript", errosDe(s));
    await s.context().close();
  },
  // ------------------------------------------------------------------ entrada de leads, agendador, Asaas e WhatsApp (simulador local)
  async integracoes() {
    const anon = await contexto();
    const api = anon.request;
    const json = (dados, cabecalhos = {}) => ({ data: JSON.stringify(dados), headers: { "Content-Type": "application/json", ...cabecalhos }, maxRedirects: 0 });

    // entrada de leads: só com o segredo, validação do corpo, sem duplicar no reenvio
    const segredoLeads = process.env.LEADS_INTAKE_TOKEN ?? "";
    if (segredoLeads.length >= 32) {
      const situacao = await api.get(`${BASE}/api/public/leads`);
      ok(situacao.status() === 200 && (await situacao.json()).pronto === true, "a entrada de leads informa que está pronta, sem expor configuração", `${situacao.status()} ${await situacao.text()}`);
      const lead = { externalId: `e2e-${marca}`, name: `Lead E2E ${marca}`, email: `lead-${marca.toLowerCase()}@exemplo.test`, company: `Empresa do Lead ${marca}`, interest: "Demonstração", message: "Quero conhecer o sistema.", createDeal: true };
      ok((await api.post(`${BASE}/api/public/leads`, json(lead))).status() === 401, "lead sem segredo é recusado (401)");
      ok((await api.post(`${BASE}/api/public/leads`, json(lead, { Authorization: `Bearer ${"x".repeat(segredoLeads.length)}` }))).status() === 401, "lead com segredo errado é recusado (401)");
      const auth = { Authorization: `Bearer ${segredoLeads}` };
      ok((await api.post(`${BASE}/api/public/leads`, { data: Buffer.from("{isto não é json"), headers: { "Content-Type": "application/json", ...auth } })).status() === 400, "lead com JSON inválido responde 400");
      ok((await api.post(`${BASE}/api/public/leads`, json({ name: "Sem contato" }, auth))).status() === 422, "lead sem meio de contato responde 422");
      ok((await api.post(`${BASE}/api/public/leads`, json({ ...lead, message: "x".repeat(40_000) }, auth))).status() === 413, "lead grande demais responde 413");
      const criado = await api.post(`${BASE}/api/public/leads`, json(lead, auth));
      ok(criado.status() === 201 && (await criado.json()).ok === true, "lead válido é gravado (201)", `${criado.status()} ${(await criado.text()).slice(0, 160)}`);
      const repetido = await api.post(`${BASE}/api/public/leads`, json(lead, auth));
      ok(repetido.status() === 200 && (await repetido.json()).repeated === true, "o reenvio do mesmo lead não grava em dobro", `${repetido.status()} ${(await repetido.text()).slice(0, 160)}`);
      const p = await sessao(DEMO.email, DEMO.senha);
      await ir(p, `/contacts?q=${encodeURIComponent(`Lead E2E ${marca}`)}`);
      ok((await p.locator("main a", { hasText: `Lead E2E ${marca}` }).count()) === 1, "o lead vira um único contato na empresa configurada", String(await p.locator("main a", { hasText: `Lead E2E ${marca}` }).count()));
      await ir(p, `/deals?view=list&q=${encodeURIComponent(`Lead E2E ${marca}`)}`);
      const comNegocio = (await texto(p, "main")).includes(marca);
      await ir(p, `/deals?view=list&q=${encodeURIComponent(`Empresa do Lead ${marca}`)}`);
      ok(comNegocio || (await texto(p, "main")).includes(marca), "o lead com createDeal abre um negócio no funil");
      await p.context().close();
    } else ignorado("entrada de leads", "LEADS_INTAKE_TOKEN não está no ambiente deste teste (use um segredo descartável no .env local)");

    // agendador: só com o segredo; em ambiente isolado não dispara nada
    const cron = process.env.CRON_SECRET ?? "";
    ok([401, 503].includes((await api.get(`${BASE}/api/cron/automations`, { maxRedirects: 0 })).status()), "agendador sem segredo é recusado");
    if (cron) {
      ok((await api.get(`${BASE}/api/cron/automations`, { headers: { Authorization: `Bearer ${"y".repeat(cron.length)}` } })).status() === 401, "agendador com segredo errado é recusado (401)");
      const r = await api.get(`${BASE}/api/cron/automations`, { headers: { Authorization: `Bearer ${cron}` } });
      const corpo = r.status() === 200 ? await r.json() : {};
      ok(r.status() === 200 && corpo.ok === true, "agendador com o segredo responde 200", `${r.status()}`);
      if (process.env.NUCLEO_ISOLADO === "1") ok(corpo.skipped === "ambiente isolado" && corpo.fired === 0, "em ambiente isolado o agendador não dispara nada", JSON.stringify(corpo).slice(0, 160));
    } else ignorado("agendador com segredo", "CRON_SECRET não está no ambiente deste teste");

    // avisos do Asaas: só com o token; evento que não é de cobrança é aceito e ignorado
    const asaas = process.env.ASAAS_WEBHOOK_TOKEN ?? "";
    ok((await api.post(`${BASE}/api/public/asaas`, json({ event: "PAYMENT_RECEIVED", payment: { id: "pay_x" } }))).status() === 401, "aviso do Asaas sem token é recusado (401)");
    if (asaas.length >= 32) {
      ok((await api.post(`${BASE}/api/public/asaas`, json({ event: "PAYMENT_RECEIVED", payment: { id: "pay_x" } }, { "asaas-access-token": "z".repeat(asaas.length) }))).status() === 401, "aviso do Asaas com token errado é recusado (401)");
      const ign = await api.post(`${BASE}/api/public/asaas`, json({ event: "ACCOUNT_STATUS_UPDATED" }, { "asaas-access-token": asaas }));
      ok(ign.status() === 200 && (await ign.json()).ignored === true, "aviso do Asaas que não é de cobrança é aceito e ignorado");
      const desconhecida = await api.post(`${BASE}/api/public/asaas`, json({ id: `evt_${marca}`, event: "PAYMENT_RECEIVED", payment: { id: `pay_inexistente_${marca}` } }, { "asaas-access-token": asaas }));
      ok(desconhecida.status() === 200, "aviso do Asaas de cobrança desconhecida não derruba o servidor", String(desconhecida.status()));
    } else ignorado("avisos do Asaas com token", "ASAAS_WEBHOOK_TOKEN não está no ambiente deste teste");

    // WhatsApp: conexão, verificação do webhook, mensagem recebida com assinatura e resposta — tudo contra um simulador local da Meta
    const graph = process.env.WHATSAPP_GRAPH_URL ?? "";
    const s = await contexto();
    if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(graph)) ignorado("WhatsApp com simulador", "WHATSAPP_GRAPH_URL não aponta para um simulador local");
    else if (!(await entrar(s, SUPER.email, SUPER.senha))) ignorado("WhatsApp com simulador", "a conexão do WhatsApp é feita pelo superadmin; rode antes a parte “superadmin”");
    else {
      const { createServer } = await import("node:http");
      const { createHmac, randomBytes } = await import("node:crypto");
      const numero = `1${String(Date.now()).slice(-12)}`;
      const segredoApp = randomBytes(16).toString("hex");
      const enviadas = [];
      const simulador = createServer((req, res) => {
        let corpo = "";
        req.on("data", (c) => (corpo += c));
        req.on("end", () => {
          const caminho = new URL(req.url, "http://x").pathname.replace(/^\//, "");
          const responder = (status, dados) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(dados));
          if (req.method === "GET" && caminho === numero) return responder(200, { display_phone_number: "+55 62 90000-0001", verified_name: "Simulador E2E" });
          if (req.method === "POST" && caminho === `${numero}/messages`) {
            enviadas.push(JSON.parse(corpo || "{}"));
            return responder(200, { messages: [{ id: `wamid.SIM${enviadas.length}${marca}` }] });
          }
          return responder(404, { error: { message: "não encontrado no simulador" } });
        });
      });
      await new Promise((r) => simulador.listen(Number(new URL(graph).port), "127.0.0.1", r));
      try {
        await ir(s, "/settings/whatsapp");
        await s.fill("main input[name=phoneNumberId]", numero);
        await s.fill("main input[name=appSecret]", segredoApp);
        await s.fill("main input[name=token]", `EAA${randomBytes(18).toString("hex")}`);
        await s.selectOption("main select[name=sendStart]", { index: 0 });
        await s.locator("main select[name=sendEnd] option").last().evaluate((o) => { o.parentElement.value = o.value; o.parentElement.dispatchEvent(new Event("change", { bubbles: true })); });
        await s.locator("main button", { hasText: /^\s*(Conectar|Salvar conexão)\s*$/ }).first().click();
        await s.waitForTimeout(2500);
        await ir(s, "/settings/whatsapp");
        const tokenVerificacao = await s.evaluate(() => [...document.querySelectorAll("main p")].find((e) => e.textContent.trim() === "Token de verificação")?.parentElement?.querySelector("input")?.value ?? "");
        if (!ok(tokenVerificacao.length >= 16 && (await texto(s, "main")).includes("90000-0001"), "o WhatsApp conecta usando o simulador local da Meta", (await texto(s, "main")).slice(0, 200))) return;

        const webhook = `${BASE}/api/public/whatsapp/webhook`;
        const desafio = await api.get(`${webhook}?hub.mode=subscribe&hub.verify_token=${tokenVerificacao}&hub.challenge=desafio-${marca}`);
        ok(desafio.status() === 200 && (await desafio.text()) === `desafio-${marca}`, "o webhook devolve o desafio para o token certo");
        ok((await api.get(`${webhook}?hub.mode=subscribe&hub.verify_token=token-errado-${marca}&hub.challenge=1`)).status() === 403, "o webhook recusa token de verificação errado (403)");

        const cliente = `5562${String(Date.now()).slice(-9)}`;
        const recebida = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: numero }, contacts: [{ wa_id: cliente, profile: { name: `Cliente WhatsApp ${marca}` } }], messages: [{ id: `wamid.IN${marca}`, from: cliente, timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: `Olá, mensagem de teste ${marca}` } }] } }] }] });
        const assinar = (segredo) => `sha256=${createHmac("sha256", segredo).update(recebida).digest("hex")}`;
        const falsa = await api.post(webhook, { data: recebida, headers: { "Content-Type": "application/json", "x-hub-signature-256": assinar("0".repeat(32)) } });
        ok(falsa.status() === 401, "mensagem com assinatura errada é recusada (401)", String(falsa.status()));
        const boa = await api.post(webhook, { data: recebida, headers: { "Content-Type": "application/json", "x-hub-signature-256": assinar(segredoApp) } });
        ok(boa.status() === 200, "mensagem com a assinatura certa é aceita", String(boa.status()));
        await s.waitForTimeout(1500);
        await ir(s, "/whatsapp");
        ok((await texto(s, "main")).includes(`Cliente WhatsApp ${marca}`), "a conversa recebida aparece na caixa de entrada", (await texto(s, "main")).slice(0, 200));
        await s.locator("main a", { hasText: `Cliente WhatsApp ${marca}` }).first().click();
        await s.waitForTimeout(1500);
        ok((await texto(s, "main")).includes(`Olá, mensagem de teste ${marca}`), "a mensagem recebida aparece na conversa");
        await s.locator("main textarea[name=body]").fill(`Resposta de teste ${marca}`);
        await s.locator("main textarea[name=body]").press("Enter");
        await s.waitForTimeout(4000);
        ok(enviadas.some((m) => m.to === cliente && m.text?.body === `Resposta de teste ${marca}`), "a resposta sai para o simulador (nada vai para a Meta de verdade)", JSON.stringify(enviadas).slice(0, 200));
        await ir(s, "/contacts?q=" + encodeURIComponent(`Cliente WhatsApp ${marca}`));
        ok((await texto(s, "main")).includes(`Cliente WhatsApp ${marca}`), "quem escreveu pelo WhatsApp vira contato");
      } finally {
        await new Promise((r) => simulador.close(r));
      }
      ok(!errosDe(s), "WhatsApp sem erro de servidor ou de JavaScript", errosDe(s));
    }
    await s.context().close();
    await anon.context().close();
  },
  // ------------------------------------------------------------------ isolamento entre empresas, sessão, redirecionamentos, cabeçalhos
  async seguranca() {
    const a = await sessao(DEMO.email, DEMO.senha);
    const primeiro = async (lista, prefixo) => {
      await ir(a, lista);
      return a.locator(`main a[href^="${prefixo}/"]:not([href$="/new"]):not([href$="/duplicates"])`).first().getAttribute("href").catch(() => null);
    };
    const alvos = { contato: await primeiro("/contacts", "/contacts"), empresa: await primeiro("/companies", "/companies"), negócio: await primeiro("/deals?view=list", "/deals"), proposta: await primeiro("/proposals", "/proposals"), contrato: await primeiro("/contracts", "/contracts") };
    await ir(a, alvos.contato);
    const nomeDoContato = (await texto(a, "main h1")).trim();
    ok(!!alvos.contato && nomeDoContato.length > 2, "há um contato da empresa de demonstração para servir de alvo", String(alvos.contato));

    // outra empresa, criada agora: não pode ver nada da primeira, nem conhecendo os endereços
    const b = await contexto();
    await ir(b, "/register");
    for (const [k, v] of Object.entries({ name: "Outra Pessoa", company: `Outra Empresa ${marca}`, email: `outra-${marca.toLowerCase()}@nucleo.test`, password: "outra-e2e-1234" })) await b.fill(`input[name=${k}]`, v);
    await b.press("input[name=password]", "Enter");
    await b.waitForURL((u) => !u.pathname.startsWith("/register"), { timeout: 30_000 }).catch(() => null);
    if (!ok(!caminhoDe(b).startsWith("/register"), "a segunda empresa é criada")) return;
    for (const [tipo, href] of Object.entries(alvos)) {
      if (!href) { ignorado(`isolamento de ${tipo}`, "não há registro desse tipo na empresa de demonstração (rode antes a parte “vendas”)"); continue; }
      const st = await ir(b, href);
      const corpo = await texto(b);
      // com a tela enviada aos poucos, o "não encontrado" pode chegar com HTTP 200: vale o conteúdo, não só o código
      ok((st === 404 || /Registro não encontrado|não encontrad[oa]/i.test(corpo)) && !corpo.includes(nomeDoContato), `outra empresa não abre ${tipo} alheio pelo endereço`, `${st} ${corpo.slice(-160)}`);
    }
    const idContato = alvos.contato.split("/").pop();
    const idContrato = alvos.contrato?.split("/").pop();
    for (const [nome, rota] of [["dados do titular", `/api/export/titular/${idContato}`], ["PDF do contrato", idContrato ? `/api/contracts/${idContrato}/pdf` : null]]) {
      if (!rota) continue;
      const r = await b.request.get(BASE + rota);
      ok([403, 404].includes(r.status()) && !(await r.text()).includes(nomeDoContato), `outra empresa não baixa ${nome} alheio`, String(r.status()));
    }
    const busca = await b.request.get(`${BASE}/api/lookup?q=${encodeURIComponent(nomeDoContato.split(" ")[0])}`);
    ok(busca.status() === 200 && !(await busca.text()).includes(nomeDoContato), "a busca rápida não devolve registros de outra empresa");
    const expB = await b.request.get(`${BASE}/api/export/contacts`);
    ok(expB.status() === 200 && !(await expB.text()).includes(nomeDoContato), "a exportação não traz contatos de outra empresa");
    const meu = await a.request.get(`${BASE}/api/export/titular/${idContato}`);
    ok(meu.status() === 200 && (await meu.text()).includes(nomeDoContato), "a própria empresa baixa os dados do titular (LGPD)", String(meu.status()));

    // conteúdo digitado pelo usuário nunca vira código na tela
    await ir(b, "/contacts");
    let d = await abrirDialogo(b, "Contato");
    await preencher(d, { name: `<img src=x onerror="window.__xss=1"> ${marca}`, position: `<script>window.__xss=2</script>` });
    await confirmar(b);
    await ir(b, `/contacts?q=${encodeURIComponent(marca)}`);
    await b.locator("main a", { hasText: marca }).first().click().catch(() => null);
    await b.waitForTimeout(1200);
    ok((await b.evaluate(() => window.__xss)) === undefined && (await texto(b, "main")).includes("<img src=x"), "texto com marcação HTML é exibido como texto, sem executar");

    // sem sessão: telas levam ao login e as APIs não entregam nada
    const anon = await contexto();
    for (const tela of ["/", "/contacts", alvos.contato, "/settings/users", "/reports", "/m/qualquer"]) {
      await ir(anon, tela);
      ok(caminhoDe(anon).startsWith("/login") && !(await texto(anon)).includes(nomeDoContato), `sem sessão, ${tela} leva ao login`, caminhoDe(anon));
    }
    for (const rota of ["/api/export/contacts", "/api/lookup?q=a", "/api/notifications", `/api/files/${idContato}`, `/api/export/titular/${idContato}`, "/api/export/module/qualquer", idContrato ? `/api/contracts/${idContrato}/pdf` : "/api/contracts/x/pdf"]) {
      const r = await anon.request.get(BASE + rota, { maxRedirects: 0 });
      ok([401, 302, 307].includes(r.status()) && !(await r.text()).includes(nomeDoContato), `sem sessão, ${rota.replace(idContato, ":id").replace(idContrato ?? "§", ":id")} é recusada`, String(r.status()));
    }
    // endereços terminados em extensão de imagem não passam pela barreira de rotas: as telas precisam se proteger sozinhas
    for (const rota of ["/contacts.png", `${alvos.contato}.png`, "/api/export/contacts.png", "/settings/users/x.svg", "/deals.jpg"]) {
      const r = await anon.request.get(BASE + rota, { maxRedirects: 0 });
      const corpo = await r.text();
      ok(r.status() !== 200 || (!corpo.includes(nomeDoContato) && !/text\/csv/.test(r.headers()["content-type"] ?? "")), `sem sessão, ${rota.replace(idContato, ":id")} não entrega conteúdo protegido`, `${r.status()} ${r.headers()["content-type"]}`);
    }

    // sessão: cookie protegido, e cookie adulterado não vale
    const cookie = (await a.context().cookies()).find((c) => c.name === "crm_session");
    ok(!!cookie && cookie.httpOnly === true && cookie.sameSite === "Lax", "o cookie de sessão é HttpOnly e SameSite=Lax", JSON.stringify({ httpOnly: cookie?.httpOnly, sameSite: cookie?.sameSite }));
    if (cookie?.secure) ok(true, "o cookie de sessão é Secure (build de produção)");
    else ignorado("cookie de sessão Secure", "o servidor de desenvolvimento não marca o cookie como Secure; confira com npm run start");
    const falso = await contexto();
    await falso.context().addCookies([{ name: "crm_session", value: cookie.value.slice(0, -4) + (cookie.value.endsWith("AAAA") ? "BBBB" : "AAAA"), domain: new URL(BASE).hostname, path: "/" }]);
    await ir(falso, "/contacts");
    ok(caminhoDe(falso).startsWith("/login"), "cookie de sessão adulterado é recusado", caminhoDe(falso));
    await falso.context().close();

    // o destino depois do login só pode ser um caminho interno
    for (const destino of ["//exemplo-externo.test/x", "/\\exemplo-externo.test", "https://exemplo-externo.test/"]) {
      const r = await contexto();
      await r.route("**/*exemplo-externo.test*/**", (rota) => rota.abort());
      await r.goto(`${BASE}/login?next=${encodeURIComponent(destino)}`, { waitUntil: "networkidle" });
      await r.fill("input[name=email]", DEMO.email);
      await r.fill("input[name=password]", DEMO.senha);
      await r.press("input[name=password]", "Enter");
      await r.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20_000 }).catch(() => null);
      ok(new URL(r.url()).host === new URL(BASE).host && new URL(r.url()).pathname === "/", `login com next=${destino} não sai do sistema`, r.url());
      await r.context().close();
    }

    // links públicos inexistentes respondem "não encontrado", nunca erro de servidor
    for (const rota of ["/p/nao-existe", "/c/nao-existe", "/f/nao-existe", "/api/public/feed/nao-existe", "/api/public/contract/nao-existe/pdf", "/api/public/contract/nao-existe/file", "/api/public/logo/nao-existe"]) {
      const r = await anon.request.get(BASE + rota, { maxRedirects: 0 });
      ok(r.status() === 404, `${rota} responde 404`, String(r.status()));
    }
    for (const rota of ["/reset/nao-existe", "/invite/nao-existe"]) {
      const st = await ir(anon, rota);
      ok(st < 500 && /inválido|expirou|não encontrad/i.test(await texto(anon)), `${rota} avisa que o link não vale`, `${st} ${(await texto(anon)).slice(0, 100)}`);
    }

    // cabeçalhos de proteção nas respostas
    const cab = (await anon.request.get(`${BASE}/login`)).headers();
    ok(cab["x-content-type-options"] === "nosniff", "as páginas enviam X-Content-Type-Options: nosniff", String(cab["x-content-type-options"]));
    ok(/SAMEORIGIN|DENY/i.test(cab["x-frame-options"] ?? "") || /frame-ancestors/.test(cab["content-security-policy"] ?? ""), "as páginas não podem ser embutidas por outros sites (antirroubo de clique)", `${cab["x-frame-options"]} | ${cab["content-security-policy"]}`);
    ok(!!cab["referrer-policy"], "as páginas definem a política de referência (links com token não vazam para fora)", String(cab["referrer-policy"]));
    const img = await anon.request.get(`${BASE}/_next/image?url=${encodeURIComponent("https://exemplo-externo.test/a.png")}&w=640&q=75`, { maxRedirects: 0 });
    ok(img.status() === 400, "o otimizador de imagens não busca imagens de sites quaisquer", `${img.status()} ${(await img.text()).slice(0, 80)}`);

    ok(!errosDe(a) && !errosDe(b), "segurança sem erro de servidor ou de JavaScript", `${errosDe(a)} ${errosDe(b)}`);
    for (const pg of [a, b, anon]) await pg.context().close();
  },

  // ------------------------------------------------------------------ telas principais em celular e em computador
  async responsivo() {
    const telas = ["/", "/today", "/deals", "/deals?view=list", "/contacts", "/companies", "/activities", "/activities?view=calendar", "/products", "/proposals", "/contracts", "/orders", "/reports", "/settings", "/settings/users", "/settings/pipelines"];
    for (const [nome, opcoes] of [["celular (390×844)", { largura: 390, altura: 844, movel: true }], ["computador (1366×900)", { largura: 1366, altura: 900 }]]) {
      const p = await sessao(DEMO.email, DEMO.senha, opcoes);
      const comProblema = [];
      for (const tela of telas) {
        const st = await ir(p, tela);
        const medida = await p.evaluate(() => ({ largura: document.documentElement.scrollWidth, janela: window.innerWidth, h1: !!document.querySelector("main h1, main h2") }));
        if (st !== 200 || medida.largura > medida.janela + 2 || !medida.h1) comProblema.push(`${tela} (HTTP ${st}, página ${medida.largura}px em janela de ${medida.janela}px${medida.h1 ? "" : ", sem cabeçalho"})`);
      }
      ok(comProblema.length === 0, `${telas.length} telas abrem em ${nome} sem rolagem lateral da página`, comProblema.join("; "));
      if (opcoes.movel) {
        await ir(p, "/");
        const menu = p.locator('button[aria-label="Menu"]:visible').first();
        if (await menu.count()) {
          await menu.click();
          await p.waitForTimeout(500);
          const link = p.locator('a[href="/contacts"]:visible').first();
          ok((await link.count()) === 1, "no celular, o botão de menu abre a navegação");
          await link.click().catch(() => null);
          await p.waitForURL(/\/contacts/, { timeout: 10_000 }).catch(() => null);
          ok(caminhoDe(p) === "/contacts", "no celular, o menu leva à tela escolhida", caminhoDe(p));
        } else {
          const link = p.locator('a[href="/contacts"]:visible').first();
          ok((await link.count()) === 1, "no celular, a navegação fica visível sem botão de menu");
        }
        await ir(p, "/contacts");
        const d = await abrirDialogo(p, "Contato");
        const caixa = d ? await d.boundingBox() : null;
        ok(!!caixa && caixa.x >= 0 && caixa.x + caixa.width <= 392, "no celular, o formulário de contato cabe na tela", JSON.stringify(caixa));
      }
      ok(!errosDe(p), `telas em ${nome} sem erro de servidor ou de JavaScript`, errosDe(p));
      await p.context().close();
    }
  },
};

const pedidas = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const fila = pedidas.length ? pedidas : Object.keys(partes);
for (const nome of fila) {
  if (!partes[nome]) {
    console.error(`Parte desconhecida: ${nome}. Disponíveis: ${Object.keys(partes).join(", ")}`);
    process.exit(2);
  }
  console.log(`\n== ${nome}`);
  const antes = resultados.length;
  try {
    await partes[nome]();
  } catch (e) {
    ok(false, `parte "${nome}" interrompida`, e?.message ?? e);
  }
  const feitas = resultados.slice(antes);
  const conta = (valor) => feitas.filter((r) => r.passou === valor).length;
  console.log(`   ${conta(true)} aprovadas, ${conta(false)} reprovadas, ${conta(null)} ignoradas`);
}
await fechar();
const r = resumo();
if (r.passou === 0) {
  console.error("Nenhuma verificação foi aprovada: o teste não vale como aprovação.");
  process.exit(1);
}
process.exit(r.falhou ? 1 : 0);
