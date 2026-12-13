/**
 * Duplicados: aviso ao cadastrar, mesclagem e importação sem repetição.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, cleanup, db, form, load, makeOrg, type TestOrg } from "./harness";

let crm: typeof import("../../src/actions/crm");
let settings: typeof import("../../src/actions/settings");
let dup: typeof import("../../src/lib/duplicates");
let A: TestOrg;
let B: TestOrg;

before(async () => {
  await load();
  crm = await import("../../src/actions/crm");
  settings = await import("../../src/actions/settings");
  dup = await import("../../src/lib/duplicates");
  A = await makeOrg("Kappa");
  B = await makeOrg("Lambda");
  await actAs(A.owner.id, A.org.id);
});
after(cleanup);

test("cadastrar alguém com telefone ou e-mail já existente avisa e não cria; confirmando, cria", async () => {
  // o contato da empresa tem o telefone 11999990000
  const r = await crm.saveContact(null, form({ name: "Mesmo telefone", phone: "+55 (11) 99999-0000" }));
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.duplicates?.[0]?.id, A.contact.id);
  assert.equal(await db.contact.count({ where: { orgId: A.org.id } }), 1, "nada foi criado");
  await db.contact.update({ where: { id: A.contact.id }, data: { email: "Pessoa@Exemplo.com" } });
  assert.equal((await crm.saveContact(null, form({ name: "Mesmo e-mail", email: "pessoa@exemplo.com" }))).ok, false);
  assert.equal((await crm.saveContact(null, form({ name: "Outra pessoa", phone: "(21) 98888-1111" }))).ok, true);
  assert.equal((await crm.saveContact(null, form({ name: "Sócio, mesmo telefone", phone: "11999990000", allowDuplicate: "1" }))).ok, true);
  // editar um contato não dispara o aviso contra ele mesmo
  assert.equal((await crm.saveContact(A.contact.id, form({ name: A.contact.name, phone: "11999990000" }))).ok, true);
});

test("o mesmo telefone em outra empresa não conta como duplicado", async () => {
  await actAs(B.owner.id, B.org.id);
  await db.contact.deleteMany({ where: { orgId: B.org.id } });
  assert.equal((await crm.saveContact(null, form({ name: "Cliente da Lambda", phone: "11999990000" }))).ok, true);
  await actAs(A.owner.id, A.org.id);
});

test("mesclar junta negócios, conversas, histórico e campos; os descartados vão para a lixeira", async () => {
  const drop = await db.contact.findFirstOrThrow({ where: { orgId: A.org.id, name: "Sócio, mesmo telefone" } });
  await db.contact.update({ where: { id: drop.id }, data: { position: "Diretor", tags: ["vip"], lifecycle: "customer", customFields: { plano: "Ouro" } } });
  const deal = await db.deal.create({ data: { orgId: A.org.id, title: "Negócio do duplicado", pipelineId: A.pipeline.id, stageId: A.open[0]!.id, contactId: drop.id } });
  const conv = await db.whatsappConversation.create({ data: { orgId: A.org.id, phone: "5511999990000", contactId: drop.id } });
  await db.note.create({ data: { orgId: A.org.id, content: "nota do duplicado", contactId: drop.id } });
  const rec = await db.moduleRecord.create({ data: { orgId: A.org.id, moduleId: A.mod.id, number: 5, title: "OS do duplicado", contactId: drop.id, data: { cliente: drop.id, obs: "x" }, position: 5 } });

  const groups = await dup.duplicateGroups(A.org.id);
  assert.ok(groups.some((g) => g.some((c) => c.id === A.contact.id) && g.some((c) => c.id === drop.id)), "o par aparece como grupo de duplicados");

  await actAs(A.seller.id, A.org.id);
  assert.equal((await crm.mergeDuplicateContacts(A.contact.id, [drop.id])).ok, false, "vendedor não mescla");
  await actAs(B.owner.id, B.org.id);
  assert.equal((await crm.mergeDuplicateContacts(A.contact.id, [drop.id])).ok, false, "outra empresa não mescla");
  await actAs(A.owner.id, A.org.id);
  const r = await crm.mergeDuplicateContacts(A.contact.id, [drop.id]);
  assert.equal(r.ok, true, "error" in r ? r.error : "");

  const keep = await db.contact.findUniqueOrThrow({ where: { id: A.contact.id } });
  assert.deepEqual([keep.name, keep.position, keep.lifecycle, keep.tags, (keep.customFields as { plano: string }).plano], [A.contact.name, "Diretor", "customer", ["vip"], "Ouro"]);
  assert.equal((await db.deal.findUniqueOrThrow({ where: { id: deal.id } })).contactId, keep.id);
  assert.equal((await db.whatsappConversation.findUniqueOrThrow({ where: { id: conv.id } })).contactId, keep.id);
  assert.equal(await db.note.count({ where: { contactId: keep.id, content: "nota do duplicado" } }), 1);
  const moved = await db.moduleRecord.findUniqueOrThrow({ where: { id: rec.id } });
  assert.deepEqual([moved.contactId, (moved.data as { cliente: string }).cliente], [keep.id, keep.id], "o campo do registro também aponta para o mantido");
  assert.equal(await db.contact.findUnique({ where: { id: drop.id } }), null);
  const trash = await db.trashItem.findFirstOrThrow({ where: { orgId: A.org.id, entityId: drop.id } });
  assert.ok(await db.auditLog.findFirst({ where: { orgId: A.org.id, action: "MERGE", entityId: keep.id } }));

  // desfazer um engano: o cadastro volta, mas o que foi unido continua com o mantido
  assert.equal((await settings.restoreTrashItem(trash.id)).ok, true);
  assert.ok(await db.contact.findUnique({ where: { id: drop.id } }));
  assert.equal((await db.deal.findUniqueOrThrow({ where: { id: deal.id } })).contactId, keep.id);
});

test("importar o mesmo arquivo duas vezes não duplica", async () => {
  const rows: Record<string, string>[] = [
    { nome: "Importado Um", telefone: "(31) 97777-1111", email: "um@importado.com" },
    { nome: "Importado Dois", telefone: "(31) 97777-2222" },
    { nome: "Repetido no arquivo", telefone: "31 97777-1111" },
    { nome: "Já existe", telefone: "'+55 11 99999-0000" },
  ];
  const first = await crm.importContacts(rows);
  assert.match(first.ok ? first.message ?? "" : "", /^2 contato\(s\) importado\(s\) · 2 já existia/);
  const second = await crm.importContacts(rows);
  assert.match(second.ok ? second.message ?? "" : "", /^0 contato\(s\) importado\(s\) · 4 já existia/);
  assert.equal(await db.contact.count({ where: { orgId: A.org.id, name: { startsWith: "Importado" } } }), 2);
});
