/**
 * Cabeçalhos seguros para servir arquivos enviados pelos usuários.
 * - SVG pode conter script: recebe uma política que bloqueia qualquer execução.
 * - Só imagens e PDF abrem no navegador; os demais tipos são sempre baixados.
 * - O nome do arquivo segue o RFC 6266 (acentos aparecem corretamente no download).
 */
const INLINE = /^(image\/(png|jpeg|webp|gif|svg\+xml)|application\/pdf)$/;

export function fileHeaders(f: { mime: string; name: string }, opts: { download?: boolean; cache: string }) {
  const inline = !opts.download && INLINE.test(f.mime);
  const ascii = f.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const headers: Record<string, string> = {
    "Content-Type": f.mime,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    "Cache-Control": opts.cache,
    "X-Content-Type-Options": "nosniff",
  };
  if (f.mime === "image/svg+xml") headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  return headers;
}
