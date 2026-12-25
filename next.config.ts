import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Nenhuma tela usa o otimizador de imagens do Next (logotipos e anexos saem pelas rotas próprias, com <img>).
  // Sem padrões remotos, /_next/image recusa endereços externos: antes aceitava qualquer site https e servia de
  // intermediário aberto (custo de processamento e pedidos saindo do servidor para onde o visitante quisesse).
  async headers() {
    // câmera e localização só são usadas na assinatura de contratos, na própria origem; microfone não é usado
    const protecao = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
    ];
    return [
      { source: "/:path*", headers: protecao },
      // as rotas de arquivo definem a própria política (SVG enviado por usuário sai sem poder executar nada): fora de /api
      { source: "/((?!api/).*)", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }] },
    ];
  },
  // Logotipos em alta resolução e contratos em PDF (até 15 MB) passam pelas Server Actions
  experimental: { serverActions: { bodySizeLimit: "20mb" } },
};

export default nextConfig;
