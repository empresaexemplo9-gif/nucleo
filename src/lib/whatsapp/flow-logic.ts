/**
 * Regras do Flow "Atendimento Inteligente": decide a próxima tela e os dados dela.
 * Lógica pura; o acesso ao banco entra pelas dependências (`FlowDeps`), o que permite testar sem servidor.
 * As telas e os campos precisam bater com o JSON do Flow cadastrado na Meta.
 */

import { dayKeyOffset } from "../zoned";

export type FlowRequest = {
  version?: string;
  action?: string;
  screen?: string;
  flow_token?: string;
  data?: Record<string, unknown>;
};

export type FlowOption = { id: string; title: string; description?: string };

export type FlowDeps = {
  greeting: string;
  services: () => Promise<FlowOption[]>;
  /** Dias e horários de agendamento (datas em AAAA-MM-DD, fuso da empresa) */
  schedule: () => { min: string; max: string; blocked: string[]; hours: FlowOption[] };
  save: (action: string, data: Record<string, string>, flowToken?: string) => Promise<string>;
  status: (protocol: string) => Promise<{ protocol: string; status: string; action: string } | null>;
};

export const FLOW_ACTIONS: Record<string, string> = {
  cadastro: "Cadastro",
  orcamento: "Pedido de orçamento",
  agendamento: "Agendamento",
  suporte: "Chamado de suporte",
  atendente: "Pedido de atendente",
};

const SUCCESS: Record<string, string> = {
  cadastro: "Seu cadastro foi feito. Obrigado!",
  orcamento: "Recebemos seu pedido de orçamento. Nossa equipe retorna por aqui em breve.",
  agendamento: "Seu pedido de agendamento foi registrado. Vamos confirmar o horário por aqui.",
  suporte: "Seu chamado foi aberto. Vamos acompanhar por aqui.",
  atendente: "Um atendente vai continuar a conversa aqui no WhatsApp.",
};

export const STATUS_TEXT: Record<string, string> = {
  RECEBIDO: "Recebido: a solicitação está na fila e será analisada em breve.",
  EM_ANDAMENTO: "Em andamento: nossa equipe já está cuidando disso.",
  CONCLUIDO: "Concluído: a solicitação foi finalizada.",
};

const MENU_TARGET: Record<string, string> = {
  catalogo: "CATALOGO",
  orcamento: "ORCAMENTO",
  cadastro: "CADASTRO",
  agendamento: "AGENDAMENTO",
  acompanhar: "ACOMPANHAR",
  suporte: "SUPORTE",
  atendente: "ATENDENTE",
};

/** Campos que cada pedido guarda (o resto do payload é ignorado). */
const FIELDS: Record<string, string[]> = {
  cadastro: ["nome", "email", "empresa", "cidade"],
  orcamento: ["servico", "descricao", "prazo", "nome"],
  agendamento: ["modalidade", "data", "horario", "nome", "assunto"],
  suporte: ["produto", "urgencia", "descricao", "nome"],
  atendente: ["nome", "assunto"],
};

function pick(data: Record<string, unknown>, keys: string[]) {
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = data[k];
    if (v !== undefined && v !== null && String(v).trim()) out[k] = String(v).trim().slice(0, 2000);
  }
  return out;
}

/** Títulos de opções têm limite de 30 caracteres na Meta. */
export function toOption(id: string, title: string, description?: string | null): FlowOption {
  const t = title.trim();
  const opt: FlowOption = { id, title: t.length > 30 ? t.slice(0, 29) + "…" : t };
  if (description?.trim()) opt.description = description.trim().slice(0, 300);
  return opt;
}

async function screenData(target: string, deps: FlowDeps, initialService?: string) {
  if (target === "CATALOGO") return { servicos: (await deps.services()).slice(0, 20) };
  if (target === "ORCAMENTO") {
    const servicos = (await deps.services()).slice(0, 200).map(({ id, title }) => ({ id, title }));
    const inicial = servicos.find((s) => s.id === initialService)?.id ?? servicos[0]?.id ?? "";
    return { servicos, servico_inicial: inicial };
  }
  if (target === "AGENDAMENTO") {
    const s = deps.schedule();
    return { data_minima: s.min, data_maxima: s.max, datas_bloqueadas: s.blocked, horarios: s.hours };
  }
  return {};
}

export async function handleFlowRequest(req: FlowRequest, deps: FlowDeps): Promise<Record<string, unknown>> {
  const version = req.version ?? "3.0";
  const action = req.action ?? "";

  // verificação de integridade feita pela Meta
  if (action === "ping") return { version, data: { status: "active" } };
  // aviso de erro do cliente: só confirmar o recebimento
  if (req.data && typeof req.data.error === "string") return { version, data: { acknowledged: true } };

  if (action === "INIT" || action === "BACK") return { version, screen: "MENU", data: { saudacao: deps.greeting } };
  if (action !== "data_exchange") throw new Error(`Ação desconhecida: ${action}`);

  const data = req.data ?? {};
  const acao = String(data.acao ?? "");

  if (acao === "menu") {
    const target = MENU_TARGET[String(data.opcao ?? "")];
    if (!target) return { version, screen: "MENU", data: { saudacao: deps.greeting, error_message: "Escolha uma opção." } };
    return { version, screen: target, data: await screenData(target, deps) };
  }

  if (acao === "catalogo") return { version, screen: "ORCAMENTO", data: await screenData("ORCAMENTO", deps, String(data.servico ?? "")) };

  if (acao === "acompanhar") {
    const protocolo = String(data.protocolo ?? "").trim().toUpperCase();
    const found = protocolo ? await deps.status(protocolo) : null;
    if (!found) return { version, screen: "STATUS", data: { protocolo: protocolo || "Sem protocolo", status_texto: "Não encontramos esse protocolo. Confira o número ou fale com um atendente." } };
    const label = FLOW_ACTIONS[found.action] ?? "Solicitação";
    return { version, screen: "STATUS", data: { protocolo: found.protocol, status_texto: `${label}. ${STATUS_TEXT[found.status] ?? found.status}` } };
  }

  if (FIELDS[acao]) {
    const fields = pick(data, FIELDS[acao]);
    const protocolo = await deps.save(acao, fields, req.flow_token);
    return { version, screen: "SUCESSO", data: { acao, protocolo: `Protocolo ${protocolo}`, mensagem: SUCCESS[acao] } };
  }

  throw new Error(`Pedido do Flow sem tratamento: ${acao || "(vazio)"}`);
}

/** Texto da resposta final do Flow, para aparecer na caixa de entrada. */
export function flowReplySummary(responseJson: string | undefined, details?: Record<string, string> | null) {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(responseJson ?? "{}");
  } catch {}
  const acao = String(parsed.acao ?? "");
  const protocolo = String(parsed.protocolo ?? "").replace(/^Protocolo\s+/i, "");
  const label = acao === "acompanhar" ? "Consulta de protocolo" : FLOW_ACTIONS[acao] ?? "Resposta de formulário";
  const lines = [`[Flow] ${label}${protocolo ? ` · ${protocolo}` : ""}`];
  for (const [k, v] of Object.entries(details ?? {})) lines.push(`${k}: ${v}`);
  return { text: lines.join("\n"), protocol: protocolo || null };
}

/** Agenda oferecida no Flow: de amanhã até 60 dias, sem sábados e domingos, de hora em hora no horário comercial. */
export function flowSchedule(now: Date, timeZone: string, start: number, end: number, days = 60) {
  const keys = Array.from({ length: days }, (_, i) => dayKeyOffset(now, timeZone, i + 1));
  const blocked = keys.filter((k) => {
    const dow = new Date(`${k}T12:00:00Z`).getUTCDay();
    return dow === 0 || dow === 6;
  });
  const first = Math.max(0, Math.min(23, start));
  const last = Math.max(first + 1, Math.min(24, end));
  const hours = Array.from({ length: last - first }, (_, i) => {
    const h = `${String(first + i).padStart(2, "0")}:00`;
    return { id: h, title: h };
  });
  return { min: keys[0], max: keys[keys.length - 1], blocked, hours };
}
