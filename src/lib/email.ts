import "server-only";
import { isolated } from "./isolation";

/**
 * Envio de e-mails transacionais (redefinição de senha) pela API do Resend, sem dependências.
 * Configuração: RESEND_API_KEY e EMAIL_FROM (ex.: "Minha Empresa <nao-responda@minhaempresa.com.br>").
 * Sem as duas variáveis, o envio fica desligado e o sistema usa o link gerado pela administração.
 */
export function emailEnabled() {
  // em ambiente isolado nenhum e-mail sai: o sistema cai no link gerado pela administração
  return !isolated() && !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendEmail(to: string, subject: string, text: string, link?: { label: string; url: string }) {
  if (!emailEnabled()) return false;
  const html =
    `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1c1c1c;max-width:520px">` +
    text.split("\n").map((l) => `<p style="margin:0 0 12px">${esc(l)}</p>`).join("") +
    (link ? `<p style="margin:20px 0"><a href="${esc(link.url)}" style="background:#1c1c1c;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${esc(link.label)}</a></p><p style="margin:0;color:#666;font-size:13px">Se o botão não abrir, copie este endereço: ${esc(link.url)}</p>` : "") +
    `</div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text: link ? `${text}\n\n${link.label}: ${link.url}` : text, html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("Envio de e-mail falhou:", res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (e) {
    console.error("Envio de e-mail falhou:", e instanceof Error ? e.message : e);
    return false;
  }
}
