/**
 * Isolamento entre empresas e posse dos registros.
 * Duas empresas (A e B). Um usuário de B tenta, por cada ação de servidor, ler ou alterar dados de A.
 * Cada bloco tem um controle positivo (a mesma ação funciona nos dados da própria empresa),
 * para o teste não passar por engano.
 *
 * Rodar: npm run test:integration   (exige banco local; ver docs/crm/19-ferramentas.md)
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, cleanup, db, form, load, makeOrg, type TestOrg } from "./harness";

let deals: typeof import("../../src/actions/deals");
let crm: typeof import("../../src/actions/crm");
let checklist: typeof import("../../src/actions/checklist");
let settings: typeof import("../../src/actions/settings");
let modules: typeof import("../../src/actions/modules");
let commerce: typeof import("../../src/actions/commerce");

let A: TestOrg;
let B: TestOrg;

/** A ação tem de ser recusada: `ok: false` (ou erro lançado). */
async function denied(label: string, run: () => Promise<{ ok: boolean }>) {
  let ok = false;
  try {
    ok = (await run()).ok;
  } catch {
    ok = false;
  }
  assert.equal(ok, false, `${label}: deveria ter sido recusada`);
}
async function allowed(label: string, run: () => Promise<{ ok: boolean; error?: string }>) {
  const r = await run();
  assert.equal(r.ok, true, `${label}: deveria funcionar (${"error" in r ? r.error : ""})`);
}

before(async () => {
  await load();
  deals = await import("../../src/actions/deals");
  crm = await import("../../src/actions/crm");
  checklist = await import("../../src/actions/checklist");
  settings = await import("../../src/actions/settings");
  modules = await import("../../src/actions/modules");
  commerce = await import("../../src/actions/commerce");
  A = await makeOrg("Alfa", { visibility: "OWN" });
  B = await makeOrg("Beta");
});
after(cleanup);

describe("um usuário da empresa B não altera dados da empresa A", () => {
  before(() => actAs(B.owner.id, B.org.id));

  test("negócios", async () => {
    await denied("editar", () => deals.updateDeal(A.deal.id, form({ title: "invadido", value: "1" })));
    await denied("mover", () => deals.moveDeal(A.deal.id, B.open[1]!.id));
    await denied("mover para etapa de A", () => deals.moveDeal(B.deal.id, A.open[1]!.id));
    await denied("ganhar", () => deals.setDealStatus(A.deal.id, "WON"));
    await denied("excluir", () => deals.deleteDeal(A.deal.id));
    await denied("adicionar produto", () => deals.addDealProduct(A.deal.id, form({ productId: B.product.id })));
    await denied("produto de A no meu negócio", () => deals.addDealProduct(B.deal.id, form({ productId: A.product.id })));
    await deals.bulkDeals([A.deal.id], "delete");
    await deals.bulkDeals([A.deal.id], "owner", B.owner.id);
    const d = await db.deal.findUniqueOrThrow({ where: { id: A.deal.id } });
    assert.deepEqual([d.title, d.status, d.ownerId, d.stageId], [A.deal.title, "OPEN", A.owner.id, A.open[0]!.id]);
    await allowed("controle: editar o próprio", () => deals.updateDeal(B.deal.id, form({ title: "Negócio Beta editado", value: "1500" })));
  });

  test("criar registros apontando para dados de A", async () => {
    await denied("negócio com contato de A", () => deals.createDeal(form({ title: "x", contactId: A.contact.id })));
    await denied("negócio com empresa de A", () => deals.createDeal(form({ title: "x", companyId: A.company.id })));
    await denied("negócio em etapa de A", () => deals.createDeal(form({ title: "x", stageId: A.open[0]!.id })));
    await denied("negócio já em etapa de ganho", () => deals.createDeal(form({ title: "x", stageId: B.stages.find((s) => s.type === "WON")!.id })));
    await denied("contato em empresa de A", () => crm.saveContact(null, form({ name: "x", companyId: A.company.id })));
    await denied("contato com responsável de A", () => crm.saveContact(null, form({ name: "x", ownerId: A.owner.id })));
    await denied("atividade em negócio de A", () => crm.saveActivity(null, form({ title: "x", dealId: A.deal.id })));
    await denied("atividade para usuário de A", () => crm.saveActivity(null, form({ title: "x", assigneeId: A.owner.id })));
    await denied("nota em negócio de A", () => crm.addNote(form({ content: "x", dealId: A.deal.id })));
    await denied("nota em contato de A", () => crm.addNote(form({ content: "x", contactId: A.contact.id })));
    await denied("item de checklist em negócio de A", () => checklist.addChecklistItem(A.deal.id, "x"));
    assert.equal(await db.note.count({ where: { dealId: A.deal.id } }), 1);
    assert.equal(await db.activity.count({ where: { dealId: A.deal.id } }), 1);
    await allowed("controle: nota no próprio negócio", () => crm.addNote(form({ content: "ok", dealId: B.deal.id })));
    await allowed("controle: negócio com o próprio contato", () => deals.createDeal(form({ title: "Novo Beta", contactId: B.contact.id })));
  });

  test("contatos, empresas, atividades e notas", async () => {
    await denied("editar contato", () => crm.saveContact(A.contact.id, form({ name: "invadido" })));
    await denied("editar empresa", () => crm.saveCompany(A.company.id, form({ name: "invadida" })));
    await denied("concluir atividade", () => crm.toggleActivity(A.activity.id, true));
    await denied("excluir atividade", () => crm.deleteActivity(A.activity.id));
    await denied("excluir nota", () => crm.deleteNote(A.note.id));
    await denied("fixar nota", () => crm.togglePinNote(A.note.id));
    await crm.deleteContacts([A.contact.id]);
    await crm.deleteCompanies([A.company.id]);
    assert.equal((await db.contact.findUniqueOrThrow({ where: { id: A.contact.id } })).name, A.contact.name);
    assert.equal((await db.company.findUniqueOrThrow({ where: { id: A.company.id } })).name, A.company.name);
    assert.equal((await db.activity.findUniqueOrThrow({ where: { id: A.activity.id } })).done, false);
    assert.ok(await db.note.findUnique({ where: { id: A.note.id } }));
    await allowed("controle: editar o próprio contato", () => crm.saveContact(B.contact.id, form({ name: "Contato Beta editado" })));
  });

  test("usuários e funis", async () => {
    await denied("alterar membro de A", () => settings.updateMember(A.sellerMembership.id, { role: "ADMIN" }));
    await denied("renomear funil de A", () => settings.updatePipeline(A.pipeline.id, { name: "invadido" }));
    // o objeto vem do navegador: campos extras (orgId, userId) têm de ser ignorados
    const evil = { role: "VIEWER", orgId: A.org.id, userId: A.owner.id } as unknown as { role: "VIEWER" };
    await allowed("controle: alterar o próprio vendedor", () => settings.updateMember(B.sellerMembership.id, evil));
    const m = await db.membership.findUniqueOrThrow({ where: { id: B.sellerMembership.id } });
    assert.deepEqual([m.orgId, m.userId, m.role], [B.org.id, B.seller.id, "VIEWER"]);
    await settings.updatePipeline(B.pipeline.id, { name: "Funil Beta", orgId: A.org.id } as unknown as { name: string });
    assert.equal((await db.pipeline.findUniqueOrThrow({ where: { id: B.pipeline.id } })).orgId, B.org.id);
    assert.equal((await db.pipeline.findUniqueOrThrow({ where: { id: A.pipeline.id } })).name, A.pipeline.name);
  });

  test("módulos, propostas e pedidos", async () => {
    await denied("editar registro de módulo", () => modules.updateRecord(A.record.id, form({ title: "invadido" })));
    await denied("mudar status de registro", () => modules.setRecordStatus(A.record.id, B.status.id));
    await modules.deleteRecords([A.record.id]).catch(() => null);
    assert.equal((await db.moduleRecord.findUniqueOrThrow({ where: { id: A.record.id } })).title, A.record.title);
    const item = { name: "Item", quantity: 1, price: 10, discount: 0, setupFee: 0, billing: "ONE_TIME" };
    await denied("proposta para negócio de A", async () => {
      const r = await commerce.saveProposal(null, { title: "x", dealId: A.deal.id, contactId: A.contact.id, items: [item] } as never);
      // aceitar a criação só vale se o vínculo com A tiver sido descartado
      if (r.ok && r.id) return { ok: (await db.proposal.findUniqueOrThrow({ where: { id: r.id } })).dealId === A.deal.id };
      return r;
    });
    assert.equal(await db.proposal.count({ where: { dealId: A.deal.id } }), 0);
  });
});

describe("com “apenas os próprios registros”, o vendedor não altera o que é de colegas", () => {
  before(() => actAs(A.seller.id, A.org.id));

  test("negócios, contatos, atividades e notas do dono", async () => {
    await denied("editar negócio do dono", () => deals.updateDeal(A.deal.id, form({ title: "do vendedor", value: "1" })));
    await denied("mover negócio do dono", () => deals.moveDeal(A.deal.id, A.open[1]!.id));
    await denied("ganhar negócio do dono", () => deals.setDealStatus(A.deal.id, "WON"));
    await denied("editar contato do dono", () => crm.saveContact(A.contact.id, form({ name: "do vendedor" })));
    await denied("editar empresa do dono", () => crm.saveCompany(A.company.id, form({ name: "do vendedor" })));
    await denied("concluir atividade do dono", () => crm.toggleActivity(A.activity.id, true));
    await denied("excluir nota do dono", () => crm.deleteNote(A.note.id));
    await denied("nota em negócio do dono", () => crm.addNote(form({ content: "x", dealId: A.deal.id })));
    await denied("item de checklist em negócio do dono", () => checklist.addChecklistItem(A.deal.id, "x"));
    await deals.bulkDeals([A.deal.id], "owner", A.seller.id);
    const d = await db.deal.findUniqueOrThrow({ where: { id: A.deal.id } });
    assert.deepEqual([d.title, d.status, d.ownerId], [A.deal.title, "OPEN", A.owner.id]);
  });

  test("controle: o vendedor trabalha normalmente nos próprios registros", async () => {
    const r = await deals.createDeal(form({ title: "Negócio do vendedor" }));
    assert.equal(r.ok, true);
    const id = (r as { id: string }).id;
    await allowed("editar", () => deals.updateDeal(id, form({ title: "Negócio do vendedor editado", value: "200" })));
    assert.equal((await db.deal.findUniqueOrThrow({ where: { id } })).ownerId, A.seller.id, "editar sem o campo de responsável não pode tirar o dono");
    await allowed("mover", () => deals.moveDeal(id, A.open[1]!.id));
    await allowed("nota", () => crm.addNote(form({ content: "minha nota", dealId: id })));
    await allowed("atividade", () => crm.saveActivity(null, form({ title: "minha atividade", dealId: id, dueAt: "2026-12-20T10:00" })));
    const act = await db.activity.findFirstOrThrow({ where: { dealId: id } });
    assert.equal(act.dueAt?.toISOString(), "2026-12-20T13:00:00.000Z", "hora local da empresa (São Paulo) gravada como UTC");
  });
});

describe("sem sessão, nada é executado", () => {
  test("ações recusam quem não está logado", async () => {
    await actAs("usuario-inexistente", A.org.id);
    await denied("editar negócio", () => deals.updateDeal(A.deal.id, form({ title: "anônimo" })));
    await denied("criar contato", () => crm.saveContact(null, form({ name: "anônimo" })));
  });
});
