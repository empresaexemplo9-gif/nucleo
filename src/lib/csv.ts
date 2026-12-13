/** Parser CSV simples (suporta aspas, vírgula ou ponto e vírgula). */
export function parseCsv(text: string): Record<string, string>[] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]!;
    if (q) {
      if (c === '"' && clean[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) {
      row.push(cur);
      cur = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && clean[i + 1] === "\n") i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else cur += c;
  }
  if (cur || row.length) {
    row.push(cur);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

/**
 * Gera CSV para o Excel em português: separador ";" e BOM (acentos corretos).
 * - As colunas são a união das chaves de todas as linhas (campos personalizados ausentes na 1ª linha não somem).
 * - Texto que começa com = + - @ ganha um apóstrofo: sem isso, o Excel executaria o conteúdo como fórmula.
 */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const r of rows)
    for (const k of Object.keys(r))
      if (!seen.has(k)) {
        seen.add(k);
        headers.push(k);
      }
  const esc = (v: unknown) => {
    let s = v == null ? "" : Array.isArray(v) ? v.join(", ") : v instanceof Date ? v.toISOString() : String(v);
    // "=" e "@" sempre; "+" e "-" só quando não for número nem telefone ("+55 11 99999-0000", "-12,50")
    if (typeof v !== "number" && (/^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-]?[\d\s().,-]+%?$/.test(s)))) s = "'" + s;
    return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\ufeff" + [headers.map(esc).join(";"), ...rows.map((r) => headers.map((h) => esc(r[h])).join(";"))].join("\r\n");
}
