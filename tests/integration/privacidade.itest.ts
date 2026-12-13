/**
 * LGPD: exportar e apagar os dados pessoais de um contato.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, cleanup, db, load, makeOrg, type TestOrg } from "./harness";

let crm: typeof import("../../src/actions/crm");
let privacy: typeof import("../../src/lib/privacy");
let A: TestOrg;
let B: TestOrg;

before(async () => {
  await load();
  crm = await import("../../src/actions/crm");
  privacy = await import("../../src/lib/privacy");
  A = await makeOrg("Sigma");
  B = await makeOrg("Omega");
});
after(cleanup);

test("exportação traz o que a empresa guarda sobre a pessoa, e só da própria empresa", async () => {
  const conv = await db.whatsappConversation.create({ data: { orgId: A.org.id, phone: "5511999990000", contactId: A.contact.id } });
  await db.whatsappMessage.create({ data: { orgId: A.org.id, conversationId: conv.id, direction: "IN", body: "Olá, quero um orçamento", status: "RECEIVED" } });
  await db.note.create({ data: { orgId: A.org.id, content: "Prefere contato à tarde", contactId: A.contact.id } });
  const data = (await privacy.titularData(A.org.id, A.contact.id))!;
  assert.equal(data.cadastro.nome, A.contact.name);
  assert.equal(data.negocios.length, 1);
  assert.equal(data.conversas_whatsapp[0]!.messages[0]!.body, "Olá, quero um orçamento");
  assert.ok(data.notas.some((n) => n.content === "Prefere contato à tarde"));
  assert.equal(await privacy.titularData(B.org.id, A.contact.id), null, "outra empresa não exporta");
});

test("só administradores apagam, e nunca dados de outra empresa", async () => {
  await actAs(A.seller.id, A.org.id);
  assert.equal((await crm.eraseContactData(A.contact.id)).ok, false, "vendedor não apaga");
  await actAs(B.owner.id, B.org.id);
  assert.equal((await crm.eraseContactData(A.contact.id)).ok, false, "outra empresa não apaga");
  assert.ok(await db.contact.findUnique({ where: { id: A.contact.id } }));
});

test("apagar remove cadastro, conversas, mensagens, atividades e notas; documentos da empresa ficam sem o vínculo", async () => {
  // conversa antiga do mesmo número, sem vínculo com o contato, e uma cópia do contato esquecida na lixeira
  const loose = await db.whatsappConversation.create({ data: { orgId: A.org.id, phone: "5511988887777" } });
  await db.contact.update({ where: { id: A.contact.id }, data: { whatsapp: "(11) 98888-7777" } });
  await db.trashItem.create({ data: { orgId: A.org.id, entity: "CONTACT", entityId: A.contact.id, label: A.contact.name, snapshot: {}, expiresAt: new Date(Date.now() + 86_400_000) } });
  // mesmo número em OUTRA empresa: não pode ser tocado
  const other = await db.whatsappConversation.create({ data: { orgId: B.org.id, phone: "5511999990000" } });
  await db.activity.create({ data: { orgId: A.org.id, title: "Ligar", type: "CALL", contactId: A.contact.id } });

  await actAs(A.owner.id, A.org.id);
  const r = await crm.eraseContactData(A.contact.id);
  assert.equal(r.ok, true, "error" in r ? r.error : "");

  assert.equal(await db.contact.findUnique({ where: { id: A.contact.id } }), null);
  assert.equal(await db.whatsappConversation.count({ where: { orgId: A.org.id } }), 0, "conversas apagadas, inclusive a sem vínculo");
  assert.equal(await db.whatsappMessage.count({ where: { orgId: A.org.id } }), 0);
  assert.equal(await db.whatsappConversation.findUnique({ where: { id: loose.id } }), null);
  assert.equal(await db.activity.count({ where: { orgId: A.org.id, contactId: A.contact.id } }), 0);
  assert.equal(await db.note.count({ where: { orgId: A.org.id, contactId: A.contact.id } }), 0);
  assert.equal(await db.trashItem.count({ where: { orgId: A.org.id, entityId: A.contact.id } }), 0, "nada sobra na lixeira");
  assert.equal((await db.deal.findUniqueOrThrow({ where: { id: A.deal.id } })).contactId, null, "o negócio fica, sem o vínculo");
  assert.ok(await db.whatsappConversation.findUnique({ where: { id: other.id } }), "a outra empresa não é afetada");

  const log = await db.auditLog.findFirstOrThrow({ where: { orgId: A.org.id, action: "ERASE" } });
  assert.ok(!JSON.stringify(log).includes(A.contact.name), "a auditoria não guarda o nome do titular");
  assert.equal((log.data as { mantido_sem_vinculo: { negocios: number } }).mantido_sem_vinculo.negocios, 1);
});
