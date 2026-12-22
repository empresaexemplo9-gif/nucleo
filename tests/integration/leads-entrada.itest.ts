/**
 * Entrada de leads do site (POST /api/public/leads): segredo, empresa única fixada no ambiente,
 * exigência de meio de contato, reaproveitamento do contato, envio repetido e envios simultâneos.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { cleanup, db, load, makeOrg, type TestOrg } from "./harness";

const TOKEN = "segredo-de-teste-da-entrada-de-leads-0123456789";
let route: typeof import("../../src/app/api/public/leads/route");
let A: TestOrg;
let B: TestOrg;
let n = 0;

const post = (body: unknown, token: string | null = TOKEN) =>
  route.POST(new Request("http://localhost/api/public/leads", { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: typeof body === "string" ? body : JSON.stringify(body) }));
const id = () => `lead:teste-${++n}`;

before(async () => {
  await load();
  route = await import("../../src/app/api/public/leads/route");
  A = await makeOrg("Entrada");
  B = await makeOrg("Vizinha");
  process.env.LEADS_INTAKE_TOKEN = TOKEN;
  process.env.LEADS_INTAKE_ORG = A.org.slug;
  process.env.LEADS_INTAKE_ORIGIN = "site DRAP";
});
after(cleanup);

test("sem segredo, com segredo errado ou sem configuração, nada é gravado", async () => {
  const before = await db.contact.count({ where: { orgId: A.org.id } });
  assert.equal((await post({ name: "X", email: "x@teste.local" }, null)).status, 401);
  assert.equal((await post({ name: "X", email: "x@teste.local" }, TOKEN.replace("0", "1"))).status, 401);
  process.env.LEADS_INTAKE_TOKEN = "curto";
  assert.equal((await post({ name: "X", email: "x@teste.local" }, "curto")).status, 503);
  process.env.LEADS_INTAKE_TOKEN = TOKEN;
  assert.equal(await db.contact.count({ where: { orgId: A.org.id } }), before);
});

test("lead sem nenhum meio de contato é recusado; JSON quebrado também", async () => {
  assert.equal((await post({ externalId: id(), name: "Só o nome", message: "oi" })).status, 422);
  assert.equal((await post({ externalId: id(), name: "E-mail ruim", email: "nao-e-email" })).status, 422);
  assert.equal((await post("{quebrado")).status, 400);
});

test("lead novo vira contato, negócio no funil padrão, nota e aviso, só na empresa configurada", async () => {
  const ext = id();
  const r = await post({ externalId: ext, name: "Marina Teste", email: "Marina@Teste.Local", whatsapp: "(62) 98888-1111", company: "Padaria Teste", interest: "CRM", message: "Quero uma demonstração", source: "utm_source=google" });
  assert.equal(r.status, 201);
  const out = (await r.json()) as { contactId: string; dealId: string; created: boolean };
  assert.equal(out.created, true);
  const c = await db.contact.findUniqueOrThrow({ where: { id: out.contactId } });
  assert.deepEqual([c.orgId, c.email, c.whatsapp, c.lifecycle, c.source], [A.org.id, "marina@teste.local", "5562988881111", "lead", "Site"]);
  const deal = await db.deal.findUniqueOrThrow({ where: { id: out.dealId } });
  assert.deepEqual([deal.orgId, deal.pipelineId, deal.stageId, deal.title], [A.org.id, A.pipeline.id, A.open[0]!.id, "Padaria Teste · CRM"]);
  const note = await db.note.findFirstOrThrow({ where: { contactId: c.id } });
  assert.match(note.content, /site DRAP[\s\S]*Interesse: CRM[\s\S]*Quero uma demonstração/);
  const warned = await db.notification.findMany({ where: { orgId: A.org.id, type: "LEAD" } });
  assert.deepEqual(warned.map((w) => w.userId), [A.owner.id]);
  assert.equal(await db.contact.count({ where: { orgId: B.org.id, email: "marina@teste.local" } }), 0);

  // o mesmo envio de novo (o site reenviou): nada é duplicado
  const again = await post({ externalId: ext, name: "Marina Teste", email: "marina@teste.local" });
  assert.equal(again.status, 200);
  assert.equal(((await again.json()) as { repeated: boolean }).repeated, true);
  assert.equal(await db.note.count({ where: { contactId: c.id } }), 1);

  // a mesma pessoa em outro formulário (telefone com outra máscara): mesmo contato, mesmo negócio, nota nova
  const other = await post({ externalId: id(), name: "Marina T.", whatsapp: "+55 62 8888-1111", message: "Agendei uma reunião" });
  const o2 = (await other.json()) as { contactId: string; dealId: string; created: boolean };
  assert.deepEqual([o2.contactId, o2.dealId, o2.created], [c.id, deal.id, false]);
  assert.equal(await db.note.count({ where: { contactId: c.id } }), 2);
  assert.equal(await db.deal.count({ where: { orgId: A.org.id, contactId: c.id } }), 1);
});

test("só WhatsApp, só e-mail ou só outro canal: todos entram", async () => {
  const soWa = (await (await post({ externalId: id(), whatsapp: "62 97777-2222" })).json()) as { contactId: string };
  assert.equal((await db.contact.findUniqueOrThrow({ where: { id: soWa.contactId } })).name, "Lead 5562977772222");
  const soMail = (await (await post({ externalId: id(), email: "joao.silva@teste.local" })).json()) as { contactId: string };
  assert.equal((await db.contact.findUniqueOrThrow({ where: { id: soMail.contactId } })).name, "joao.silva");
  const r = await post({ externalId: id(), name: "Pelo Instagram", channels: { Instagram: "@loja.teste", "chave inválida!": "x" } });
  assert.equal(r.status, 201);
  const insta = (await r.json()) as { contactId: string };
  assert.match((await db.note.findFirstOrThrow({ where: { contactId: insta.contactId } })).content, /Instagram: @loja\.teste/);
});

test("contato que já existia é completado sem perder o que a equipe cadastrou", async () => {
  // o contato de fábrica tem telefone 11999990000, dono e um negócio aberto
  const r = await post({ externalId: id(), name: "Outro Nome", email: "novo@teste.local", phone: "11 99999-0000" });
  const out = (await r.json()) as { contactId: string; dealId: string; created: boolean };
  assert.deepEqual([out.contactId, out.dealId, out.created], [A.contact.id, A.deal.id, false]);
  const c = await db.contact.findUniqueOrThrow({ where: { id: A.contact.id } });
  assert.deepEqual([c.name, c.email, c.phone, c.whatsapp], [A.contact.name, "novo@teste.local", "11999990000", null]);
});

test("envios simultâneos da mesma pessoa não criam contatos repetidos", async () => {
  const rs = await Promise.all(Array.from({ length: 6 }, () => post({ externalId: id(), name: "Em Paralelo", email: "paralelo@teste.local", whatsapp: "62966663333" })));
  assert.deepEqual(rs.map((r) => r.status), Array(6).fill(201));
  assert.equal(await db.contact.count({ where: { orgId: A.org.id, email: "paralelo@teste.local" } }), 1);
  assert.equal(await db.deal.count({ where: { orgId: A.org.id, contact: { email: "paralelo@teste.local" } } }), 1);
});

test("empresa de destino pelo nome exato, só quando o nome é único", async () => {
  process.env.LEADS_INTAKE_ORG = A.org.name.toUpperCase();
  assert.equal((await route.GET()).status, 200);
  const out = (await (await post({ externalId: id(), email: "pelo.nome@teste.local" })).json()) as { contactId: string };
  assert.equal((await db.contact.findUniqueOrThrow({ where: { id: out.contactId } })).orgId, A.org.id);
  const twin = await db.organization.create({ data: { name: A.org.name, slug: `gemea-${A.org.slug}` } });
  assert.equal((await route.GET()).status, 503);
  assert.equal((await post({ externalId: id(), email: "ambiguo@teste.local" })).status, 503);
  process.env.LEADS_INTAKE_ORG = "empresa-que-nao-existe";
  assert.equal((await route.GET()).status, 503);
  await db.organization.delete({ where: { id: twin.id } });
  process.env.LEADS_INTAKE_ORG = A.org.slug;
  assert.equal((await route.GET()).status, 200);
});

test("createDeal: false grava só o contato", async () => {
  const out = (await (await post({ externalId: id(), email: "sem.negocio@teste.local", createDeal: false })).json()) as { dealId: string | null };
  assert.equal(out.dealId, null);
});
