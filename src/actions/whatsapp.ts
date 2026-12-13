"use server";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { ownerScope, requireRole, requireSuperadmin, type Ctx } from "@/lib/auth";
import { decrypt, encrypt } from "@/lib/crypto";
import { generateFlowKeyPair } from "@/lib/whatsapp/flow-crypto";
import { fetchPhoneInfo, listTemplates, type WaTemplateInfo } from "@/lib/whatsapp/client";
import { resolveBot } from "@/lib/whatsapp/bot-config";
import { aiAvailable } from "@/lib/whatsapp/ai";
import { conversationForContact, getAccount, queueMessage } from "@/lib/whatsapp/service";
import { notify } from "@/lib/notify";
import { transferDeals } from "@/lib/transfer";
import { fail, numOr, str } from "./helpers";
import { exchangeSignupCode, numbersOfToken, signupConfig, subscribeApp, type SignupNumber } from "@/lib/whatsapp/signup";
import { publicBaseUrl } from "@/lib/password-reset";
import { audit } from "@/lib/audit";
import type { ActionResult } from "@/components/use-action";

const done = (message: string, id?: string): ActionResult => {
  revalidatePath("/", "layout");
  return { ok: true, message, id };
};

/* ------------------------------ Conexão ------------------------------ */

/** Conexão do número: parte da implantação, feita pelo superadmin da plataforma. */
export async function saveWhatsappConnection(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    const current = await getAccount(ctx.org.id);
    const phoneNumberId = str(fd, "phoneNumberId")?.replace(/\D/g, "");
    // campos de segredo em branco mantêm o valor já salvo
    const token = str(fd, "token") ?? (current ? decrypt(current.tokenEnc) : null);
    const appSecret = str(fd, "appSecret") ?? (current ? decrypt(current.appSecretEnc) : null);
    if (!phoneNumberId || !token || !appSecret) return { ok: false, error: "Informe o ID do número, o token de acesso e o segredo do app." };
    // proteção contra preenchimento automático do navegador (e-mail ou senha salvos nos campos errados)
    const rawId = str(fd, "phoneNumberId") ?? "";
    if (/[@a-z]/i.test(rawId) || phoneNumberId.length < 8) return { ok: false, error: "O ID do número de telefone deve ter só números (veja em WhatsApp → Configuração da API, na Meta). Não é o telefone nem o e-mail." };
    if (str(fd, "appSecret") && !/^[a-f0-9]{32}$/i.test(appSecret)) return { ok: false, error: "A chave secreta do app tem 32 letras e números (Meta → Configurações do app → Básico). Confira se o navegador não preencheu uma senha salva." };
    if (str(fd, "token") && !/^EAA[A-Za-z0-9]{20,}$/.test(token)) return { ok: false, error: "O token de acesso começa com EAA… (gerado no usuário do sistema da Meta). Confira se o navegador não preencheu uma senha salva." };
    const taken = await db.whatsappAccount.findFirst({ where: { phoneNumberId, orgId: { not: ctx.org.id } }, select: { id: true } });
    if (taken) return { ok: false, error: "Este número já está conectado a outra empresa." };
    const info = await fetchPhoneInfo(phoneNumberId, token);
    if (!info.ok) return { ok: false, error: `A Meta recusou as credenciais: ${info.error}` };
    const sendStart = Math.min(23, Math.max(0, numOr(fd, "sendStart", 8)));
    const sendEnd = Math.min(24, Math.max(1, numOr(fd, "sendEnd", 20)));
    if (sendStart >= sendEnd) return { ok: false, error: "O horário de início dos envios deve ser anterior ao de término." };
    const data = {
      phoneNumberId,
      displayPhone: info.displayPhone || null,
      tokenEnc: encrypt(token),
      appSecretEnc: encrypt(appSecret),
      sendStart,
      sendEnd,
      autoCreateContact: fd.get("autoCreateContact") === "on",
      active: true,
    };
    await db.whatsappAccount.upsert({ where: { orgId: ctx.org.id }, update: data, create: { ...data, orgId: ctx.org.id, verifyToken: randomBytes(24).toString("hex") } });
    return done(`WhatsApp conectado${info.displayPhone ? `: ${info.displayPhone}` : ""}`);
  } catch (e) {
    return fail(e);
  }
}

export async function disconnectWhatsapp(): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    await db.whatsappAccount.deleteMany({ where: { orgId: ctx.org.id } });
    await db.whatsappMessage.updateMany({ where: { orgId: ctx.org.id, status: "SCHEDULED" }, data: { status: "CANCELED", error: "WhatsApp desconectado." } });
    return done("WhatsApp desconectado");
  } catch (e) {
    return fail(e);
  }
}

/** Par de chaves RSA do endpoint de WhatsApp Flows: a privada fica cifrada no banco, a pública vai para a Meta. */
export async function generateFlowKeys(): Promise<ActionResult> {
  try {
    const ctx = await requireSuperadmin();
    const account = await getAccount(ctx.org.id);
    if (!account) return { ok: false, error: "Conecte o WhatsApp antes de ativar os Flows." };
    const { publicKey, privateKey } = generateFlowKeyPair();
    await db.whatsappAccount.update({ where: { id: account.id }, data: { flowPrivateKeyEnc: encrypt(privateKey), flowPublicKey: publicKey } });
    return done("Chaves do Flow geradas. Cadastre a chave pública na Meta.");
  } catch (e) {
    return fail(e);
  }
}

export async function saveWhatsappBot(fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const account = await getAccount(ctx.org.id);
    if (!account) return { ok: false, error: "Conecte o WhatsApp antes de configurar o chatbot." };
    let options: unknown = [];
    try {
      options = JSON.parse(str(fd, "options") ?? "[]");
    } catch {}
    const botConfig = resolveBot({
      greeting: str(fd, "greeting"),
      fallback: str(fd, "fallback"),
      handoffMessage: str(fd, "handoffMessage"),
      aiInstructions: str(fd, "aiInstructions") ?? "",
      options,
      roundRobin: fd.get("roundRobin") === "on",
      createDeal: fd.get("createDeal") === "on",
    });
    const wantsAi = str(fd, "botMode") === "AI";
    if (wantsAi && !ctx.settings.modules.aiBot) return { ok: false, error: "O chatbot com IA não está incluído no plano desta empresa." };
    if (wantsAi && !aiAvailable()) return { ok: false, error: "A chave de IA da plataforma (ANTHROPIC_API_KEY) não está configurada." };
    await db.whatsappAccount.update({ where: { id: account.id }, data: { botEnabled: fd.get("botEnabled") === "on", botMode: wantsAi ? "AI" : "MENU", botConfig } });
    return done("Chatbot salvo");
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------------ Conversas ------------------------------ */

/** Vendedores com visibilidade restrita só acessam conversas dos próprios contatos. */
function scope(ctx: Ctx) {
  const own = ownerScope(ctx);
  return own.ownerId ? { contact: { ownerId: own.ownerId } } : {};
}

async function conversationOf(ctx: Ctx, id: string) {
  const conv = await db.whatsappConversation.findFirst({ where: { id, orgId: ctx.org.id, ...scope(ctx) } });
  if (!conv) throw new Error("Conversa não encontrada");
  return conv;
}

export async function sendWhatsappMessage(conversationId: string, fd: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const conv = await conversationOf(ctx, conversationId);
    const body = str(fd, "body");
    if (!body) return { ok: false, error: "Escreva a mensagem" };
    const templateName = str(fd, "templateName");
    const templateNames = (str(fd, "templateNames") ?? "").split("|").map((p) => p.trim()).filter(Boolean);
    const r = await queueMessage({
      orgId: ctx.org.id,
      conversationId: conv.id,
      body: body.slice(0, 4000),
      source: "MANUAL",
      userId: ctx.user.id,
      template: templateName ? { name: templateName, lang: str(fd, "templateLang") ?? "pt_BR", params: fd.getAll("templateParam").length ? fd.getAll("templateParam").map((p) => String(p).trim() || "-") : (str(fd, "templateParams") ?? "").split("|").map((p) => p.trim()).filter(Boolean), ...(templateNames.length ? { names: templateNames } : {}) } : null,
    });
    // quem responde pela empresa assume a conversa: o robô se cala e o contador zera
    await db.whatsappConversation.update({ where: { id: conv.id }, data: { botPaused: true, unread: 0 } });
    revalidatePath("/whatsapp");
    if (r.status === "FAILED") return { ok: false, error: r.error ?? "Não foi possível enviar." };
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Modelos aprovados na Meta para o envio fora da janela de 24h. */
export async function getWhatsappTemplates(): Promise<{ ok: true; templates: WaTemplateInfo[] } | { ok: false; error: string }> {
  try {
    const ctx = await requireRole("SALES");
    const account = await getAccount(ctx.org.id);
    if (!account || !account.active) return { ok: false, error: "WhatsApp não conectado." };
    return await listTemplates(account.phoneNumberId, decrypt(account.tokenEnc));
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Falha ao buscar os modelos" };
  }
}

export async function markWhatsappRead(conversationId: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const conv = await conversationOf(ctx, conversationId);
    if (conv.unread) await db.whatsappConversation.update({ where: { id: conv.id }, data: { unread: 0 } });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setWhatsappBotPaused(conversationId: string, paused: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const conv = await conversationOf(ctx, conversationId);
    await db.whatsappConversation.update({ where: { id: conv.id }, data: { botPaused: paused } });
    return done(paused ? "Você assumiu a conversa: o robô não responde mais" : "Robô reativado nesta conversa");
  } catch (e) {
    return fail(e);
  }
}

export async function cancelWhatsappMessage(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const r = await db.whatsappMessage.updateMany({ where: { id, orgId: ctx.org.id, status: "SCHEDULED", conversation: scope(ctx) }, data: { status: "CANCELED", error: `Cancelada por ${ctx.user.name}.` } });
    return r.count ? done("Envio cancelado") : { ok: false, error: "Esta mensagem não está mais agendada." };
  } catch (e) {
    return fail(e);
  }
}

/** Abre (ou cria) a conversa com um contato. */
export async function openWhatsappConversation(contactId: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const contact = await db.contact.findFirst({ where: { id: contactId, orgId: ctx.org.id, ...ownerScope(ctx) }, select: { id: true } });
    if (!contact) return { ok: false, error: "Contato não encontrado" };
    const conv = await conversationForContact(ctx.org.id, contact.id);
    if (!conv) return { ok: false, error: "O contato não tem um número de WhatsApp ou telefone válido." };
    return { ok: true, id: conv.id };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Transfere o atendimento: o contato e os negócios em aberto dele passam para o novo responsável
 * (com o aviso de transferência no card do funil) e o robô fica calado na conversa.
 */
export async function transferWhatsappConversation(conversationId: string, toId: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("SALES");
    const conv = await conversationOf(ctx, conversationId);
    if (!conv.contactId) return { ok: false, error: "Vincule a conversa a um contato antes de transferir." };
    const to = await db.membership.findFirst({ where: { orgId: ctx.org.id, userId: toId, active: true }, include: { user: { select: { name: true } } } });
    if (!to) return { ok: false, error: "Responsável inválido" };
    await db.contact.update({ where: { id: conv.contactId }, data: { ownerId: toId } });
    const deals = await db.deal.findMany({ where: { orgId: ctx.org.id, contactId: conv.contactId, status: "OPEN" }, select: { id: true, title: true, ownerId: true } });
    await transferDeals(ctx, deals, toId);
    await db.whatsappConversation.update({ where: { id: conv.id }, data: { botPaused: true } });
    if (toId !== ctx.user.id)
      await notify(ctx.org.id, [toId], { type: "WHATSAPP", title: `Conversa no WhatsApp transferida para você: ${conv.name || conv.phone}`, body: `Transferida por ${ctx.user.name}`, href: `/whatsapp?c=${conv.id}` });
    return done(toId === ctx.user.id ? "Você assumiu o atendimento" : `Atendimento transferido para ${to.user.name}`);
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------- Cadastro incorporado da Meta ------------------------- */

type SignupStart = { ok: true; ticket: string; numbers: { id: string; display: string; name: string }[] } | { ok: false; error: string };
/** O token fica cifrado na mão do navegador por poucos minutos, preso à empresa e ao usuário que iniciou. */
type Ticket = { token: string; orgId: string; userId: string; exp: number; numbers: SignupNumber[] };
const TICKET_MINUTES = 15;

/**
 * Retorno do cadastro incorporado: troca o código pelo token e lista os números que o cliente compartilhou.
 * Ainda não conecta nada: a conexão exige a confirmação do número em `finishEmbeddedSignup`.
 * Administradores da própria empresa podem concluir (o número é deles).
 */
export async function startEmbeddedSignup(code: string): Promise<SignupStart> {
  try {
    const ctx = await requireRole("ADMIN");
    if (!signupConfig()) return { ok: false, error: "O cadastro incorporado ainda não está configurado nesta instalação. A equipe da plataforma conclui a conexão." };
    if (!/^[\w\-.~%#=+/]{10,2000}$/.test(code)) return { ok: false, error: "Código de retorno inválido" };
    const base = await publicBaseUrl();
    const exchanged = await exchangeSignupCode(code, base ? `${base}/settings/whatsapp` : null);
    if (!exchanged.ok) return { ok: false, error: `A Meta não aceitou o código de retorno (ele vale por pouco tempo e só uma vez). Refaça o cadastro pelo link. Detalhe: ${exchanged.error}` };
    const found = await numbersOfToken(exchanged.token);
    if (!found.ok) return { ok: false, error: found.error };
    // números já conectados a outra empresa não são oferecidos
    const taken = new Set((await db.whatsappAccount.findMany({ where: { phoneNumberId: { in: found.numbers.map((n) => n.id) }, orgId: { not: ctx.org.id } }, select: { phoneNumberId: true } })).map((a) => a.phoneNumberId));
    const numbers = found.numbers.filter((n) => !taken.has(n.id));
    if (!numbers.length) return { ok: false, error: found.numbers.length ? "O número compartilhado já está conectado a outra empresa." : "A conta compartilhada ainda não tem número de telefone. Conclua o registro do número na Meta e refaça o cadastro." };
    const ticket: Ticket = { token: exchanged.token, orgId: ctx.org.id, userId: ctx.user.id, exp: Date.now() + TICKET_MINUTES * 60_000, numbers };
    return { ok: true, ticket: encrypt(JSON.stringify(ticket)), numbers: numbers.map((n) => ({ id: n.id, display: n.display, name: n.name })) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Não foi possível concluir" };
  }
}

/** Conecta à empresa o número escolhido no retorno do cadastro incorporado. */
export async function finishEmbeddedSignup(ticketEnc: string, phoneNumberId: string): Promise<ActionResult> {
  try {
    const ctx = await requireRole("ADMIN");
    const cfg = signupConfig();
    if (!cfg) return { ok: false, error: "O cadastro incorporado não está configurado." };
    let t: Ticket;
    try {
      t = JSON.parse(decrypt(ticketEnc)) as Ticket;
    } catch {
      return { ok: false, error: "Sessão de conexão inválida. Refaça o cadastro pelo link." };
    }
    if (t.orgId !== ctx.org.id || t.userId !== ctx.user.id) return { ok: false, error: "Esta conexão foi iniciada em outra empresa ou por outro usuário." };
    if (t.exp < Date.now()) return { ok: false, error: "A conexão expirou. Refaça o cadastro pelo link." };
    const n = t.numbers.find((x) => x.id === phoneNumberId);
    if (!n) return { ok: false, error: "Número inválido" };
    const taken = await db.whatsappAccount.findFirst({ where: { phoneNumberId: n.id, orgId: { not: ctx.org.id } }, select: { id: true } });
    if (taken) return { ok: false, error: "Este número já está conectado a outra empresa." };
    const info = await fetchPhoneInfo(n.id, t.token);
    if (!info.ok) return { ok: false, error: `A Meta recusou o acesso ao número: ${info.error}` };
    const sub = await subscribeApp(n.wabaId, t.token);
    const data = { phoneNumberId: n.id, displayPhone: info.displayPhone || n.display || null, tokenEnc: encrypt(t.token), appSecretEnc: encrypt(cfg.appSecret), active: true };
    await db.whatsappAccount.upsert({ where: { orgId: ctx.org.id }, update: data, create: { ...data, orgId: ctx.org.id, verifyToken: randomBytes(24).toString("hex") } });
    await audit(ctx, { action: "WHATSAPP_CONNECT", entity: "WHATSAPP", entityId: n.id, label: data.displayPhone ?? n.id, data: { via: "cadastro incorporado", inscricao_webhook: sub.ok } });
    revalidatePath("/settings/whatsapp");
    return {
      ok: true,
      message: sub.ok
        ? `WhatsApp conectado: ${data.displayPhone ?? n.id}`
        : `WhatsApp conectado: ${data.displayPhone ?? n.id}. Atenção: a Meta não confirmou a inscrição para receber mensagens (${sub.error}). Avise a equipe da plataforma.`,
    };
  } catch (e) {
    return fail(e);
  }
}
