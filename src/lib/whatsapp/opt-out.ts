/**
 * O cliente pediu para não receber mais mensagens automáticas?
 * - "sair", "parar", "pare", "stop", "descadastrar" e "não quero (mais) receber" valem no começo da mensagem,
 *   com qualquer complemento ("pare de enviar mensagens", "sair por favor").
 * - "cancelar" é ambíguo: "cancelar meu pedido" é atendimento. Só vale sozinho ou seguido do que se cancela
 *   aqui (mensagens, envio, inscrição, cadastro).
 */
const CLEAR = /^\s*(sair|parar|pare|stop|descadastrar|n[aã]o quero (mais )?receber)(?![\p{L}\p{N}])/iu;
const CANCEL = /^\s*cancelar(\s+(as\s+|os\s+|o\s+|a\s+|minha\s+|meu\s+)?(mensage(m|ns)|envios?|inscri[cç][aã]o|cadastro|assinatura das mensagens))?[\s.!🙏]*$/iu;

export function isOptOut(text: string | null | undefined) {
  const t = (text ?? "").trim();
  return !!t && (CLEAR.test(t) || CANCEL.test(t));
}
