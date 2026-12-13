/**
 * Lixeira e auditoria: excluir guarda tudo, restaurar devolve tudo, e nada cruza de uma empresa para outra.
 * Rodar: npm run test:integration
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, cleanup, db, load, makeOrg, type TestOrg } from "./harness";

let deals: typeof import("../../src/actions/deals");
let crm: typeof import("../../src/actions/crm");
let modules: typeof import("../../src/actions/modules");
let settings: typeof import("../../src/actions/settings");
let A: TestOrg;
let B: TestOrg;

const trashOf = (orgId: string, entityId: string) => db.trashItem.findFirst({ where: { orgId, entityId } });

before(async () => {
  await load();
  deals = await import("../../src/actions/deals");
  crm = await import("../../src/actions/crm");
  modules = await import("../../src/actions/modules");
  settings = await import("../../src/actions/settings");
  A = await makeOrg("Gama");
  B = await makeOrg("Delta");
  await actAs(A.owner.id, A.org.id);
});
after(cleanup);

test("negócio: excluir leva atividades, notas, produtos e histórico; restaurar traz tudo de volta", async () => {
  await db.dealProduct.create({ data: { dealId: A.deal.id, productId: A.product.id, quantity: 2, price: 50 } });
  await db.dealChecklistItem.create({ data: { orgId: A.org.id, dealId: A.deal.id, title: "Conferir proposta", position: 10 } });
  await db.timelineEvent.create({ data: { orgId: A.org.id, type: "DEAL_CREATED", dealId: A.deal.id } });
  const proposal = await db.proposal.create({ data: { orgId: A.org.id, number: 1, token: `tok-${A.org.id}`, title: "Proposta", dealId: A.deal.id } });

  assert.equal((await deals.deleteDeal(A.deal.id)).ok, true);
  assert.equal(await db.deal.findUnique({ where: { id: A.deal.id } }), null);
  assert.equal(await db.activity.count({ where: { dealId: A.deal.id } }), 0);
  assert.equal((await db.proposal.findUniqueOrThrow({ where: { id: proposal.id } })).dealId, null, "a proposta fica, sem o vínculo");
  const item = await trashOf(A.org.id, A.deal.id);
  assert.ok(item, "foi para a lixeira");
  assert.ok(item!.expiresAt.getTime() > Date.now() + 29 * 86_400_000);

  assert.equal((await settings.restoreTrashItem(item!.id)).ok, true);
  const d = await db.deal.findUniqueOrThrow({ where: { id: A.deal.id } });
  assert.deepEqual([d.title, Number(d.value), d.stageId, d.ownerId, d.contactId, d.companyId], [A.deal.title, 1000, A.open[0]!.id, A.owner.id, A.contact.id, A.company.id]);
  assert.equal(d.createdAt.toISOString(), A.deal.createdAt.toISOString(), "datas originais preservadas");
  assert.equal(await db.activity.count({ where: { dealId: A.deal.id } }), 1);
  assert.equal(await db.note.count({ where: { dealId: A.deal.id } }), 1);
  assert.equal(await db.dealProduct.count({ where: { dealId: A.deal.id } }), 1);
  assert.equal(await db.dealChecklistItem.count({ where: { dealId: A.deal.id } }), 1);
  assert.equal(await db.timelineEvent.count({ where: { dealId: A.deal.id } }), 1);
  assert.equal((await db.proposal.findUniqueOrThrow({ where: { id: proposal.id } })).dealId, A.deal.id, "a proposta volta a apontar para o negócio");
  assert.equal(await trashOf(A.org.id, A.deal.id), null, "saiu da lixeira");
  assert.equal((await settings.restoreTrashItem(item!.id)).ok, false, "não restaura duas vezes");
});

test("contato: os negócios e a empresa continuam; ao restaurar, os vínculos voltam", async () => {
  await crm.deleteContacts([A.contact.id]);
  assert.equal(await db.contact.findUnique({ where: { id: A.contact.id } }), null);
  assert.equal((await db.deal.findUniqueOrThrow({ where: { id: A.deal.id } })).contactId, null);
  const item = (await trashOf(A.org.id, A.contact.id))!;
  assert.equal((await settings.restoreTrashItem(item.id)).ok, true);
  const c = await db.contact.findUniqueOrThrow({ where: { id: A.contact.id } });
  assert.deepEqual([c.name, c.phone, c.companyId, c.ownerId], [A.contact.name, "11999990000", A.company.id, A.owner.id]);
  assert.equal((await db.deal.findUniqueOrThrow({ where: { id: A.deal.id } })).contactId, A.contact.id);
});

test("empresa excluída e contato vinculado a outra depois: a restauração respeita a escolha nova", async () => {
  await crm.deleteCompanies([A.company.id]);
  const other = await db.company.create({ data: { orgId: A.org.id, name: "Outra empresa" } });
  await db.contact.update({ where: { id: A.contact.id }, data: { companyId: other.id } });
  const item = (await trashOf(A.org.id, A.company.id))!;
  assert.equal((await settings.restoreTrashItem(item.id)).ok, true);
  assert.equal((await db.contact.findUniqueOrThrow({ where: { id: A.contact.id } })).companyId, other.id, "o contato fica onde foi posto");
  assert.equal((await db.deal.findUniqueOrThrow({ where: { id: A.deal.id } })).companyId, A.company.id, "o negócio, que ficou solto, volta");
});

test("registro de módulo: volta com número, status e anexos", async () => {
  const file = await db.storedFile.create({ data: { orgId: A.org.id, recordId: A.record.id, name: "foto.png", mime: "image/png", size: 3, data: Buffer.from([1, 2, 3]) } });
  assert.equal((await modules.deleteRecords([A.record.id])).ok, true);
  assert.equal(await db.moduleRecord.findUnique({ where: { id: A.record.id } }), null);
  assert.ok(await db.storedFile.findUnique({ where: { id: file.id } }), "o anexo não é apagado junto");
  const item = (await trashOf(A.org.id, A.record.id))!;
  assert.equal((await settings.restoreTrashItem(item.id)).ok, true);
  const r = await db.moduleRecord.findUniqueOrThrow({ where: { id: A.record.id } });
  assert.deepEqual([r.title, r.number, r.statusId], [A.record.title, 1, A.status.id]);
  assert.equal((await db.storedFile.findUniqueOrThrow({ where: { id: file.id } })).recordId, A.record.id);
});

test("etapa removida depois da exclusão: o negócio volta para a primeira etapa aberta", async () => {
  const extra = await db.stage.create({ data: { pipelineId: A.pipeline.id, name: "Etapa temporária", position: 999, type: "OPEN" } });
  const d = await db.deal.create({ data: { orgId: A.org.id, title: "Negócio em etapa temporária", pipelineId: A.pipeline.id, stageId: extra.id, ownerId: A.owner.id } });
  await deals.deleteDeal(d.id);
  await db.stage.delete({ where: { id: extra.id } });
  const item = (await trashOf(A.org.id, d.id))!;
  assert.equal((await settings.restoreTrashItem(item.id)).ok, true);
  assert.equal((await db.deal.findUniqueOrThrow({ where: { id: d.id } })).stageId, A.open[0]!.id);
});

test("excluir de vez apaga o item e os anexos soltos; a auditoria registra cada passo", async () => {
  const rec = await db.moduleRecord.create({ data: { orgId: A.org.id, moduleId: A.mod.id, number: 2, title: "Registro descartável", data: {}, position: 2 } });
  const file = await db.storedFile.create({ data: { orgId: A.org.id, recordId: rec.id, name: "a.pdf", mime: "application/pdf", size: 1, data: Buffer.from([1]) } });
  await modules.deleteRecords([rec.id]);
  const item = (await trashOf(A.org.id, rec.id))!;
  assert.equal((await settings.purgeTrashItem(item.id)).ok, true);
  assert.equal(await db.trashItem.findUnique({ where: { id: item.id } }), null);
  assert.equal(await db.storedFile.findUnique({ where: { id: file.id } }), null);
  const actions = (await db.auditLog.findMany({ where: { orgId: A.org.id }, orderBy: { createdAt: "asc" } })).map((l) => `${l.action}:${l.entity}`);
  for (const expected of ["DELETE:DEAL", "RESTORE:DEAL", "DELETE:CONTACT", "RESTORE:CONTACT", "DELETE:COMPANY", "DELETE:RECORD", "PURGE:RECORD"]) assert.ok(actions.includes(expected), `auditoria tem ${expected}`);
  assert.ok((await db.auditLog.findFirstOrThrow({ where: { orgId: A.org.id } })).userName?.startsWith("dono"));
});

test("a lixeira de uma empresa não é alcançada por outra, nem por quem não é gestor", async () => {
  await deals.deleteDeal(A.deal.id);
  const item = (await trashOf(A.org.id, A.deal.id))!;
  await actAs(B.owner.id, B.org.id);
  assert.equal((await settings.restoreTrashItem(item.id)).ok, false);
  assert.equal((await settings.purgeTrashItem(item.id)).ok, false);
  await deals.deleteDeal(A.contact.id).catch(() => null);
  assert.equal(await db.auditLog.count({ where: { orgId: B.org.id } }), 0, "nada foi registrado na empresa B");
  await actAs(A.seller.id, A.org.id);
  assert.equal((await settings.restoreTrashItem(item.id)).ok, false, "vendedor não restaura");
  assert.equal((await deals.deleteDeal(A.deal.id)).ok, false, "vendedor não exclui");
  await actAs(A.owner.id, A.org.id);
  assert.equal((await settings.restoreTrashItem(item.id)).ok, true);
  assert.equal((await settings.updateMember(A.sellerMembership.id, { active: false })).ok, true);
  assert.ok(await db.auditLog.findFirst({ where: { orgId: A.org.id, action: "MEMBER_UPDATE", entityId: A.seller.id } }));
});
