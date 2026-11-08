import type { NextConfig } from "next";
import path from "node:path";

// Política de conteúdo: o Clickify só carrega o que vem dele mesmo. Scripts e estilos em linha
// continuam liberados porque o Next.js e as animações dependem deles; o que fica bloqueado é
// qualquer script, imagem, fonte ou conexão de outro site, e embutir o Clickify em outro site.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-src 'none'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  // Existe um package-lock.json solto na pasta do usuário; sem isto o Next acha que a raiz é lá.
  outputFileTracingRoot: path.resolve("."),
  // PGlite carrega um binário WASM: fica fora do bundle do servidor.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // Schema e migrações são lidos do disco no 1º acesso ao banco: precisam ir junto em toda rota do deploy.
  outputFileTracingIncludes: { "/**": ["./db/schema.sql", "./db/migrations.sql"] },
  // Não anuncia o framework no cabeçalho X-Powered-By.
  poweredByHeader: false,
  // Segredos ficam somente no servidor; estes cabeçalhos reduzem exposição do navegador.
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        // Só em produção: o modo de desenvolvimento do Next precisa de eval e WebSocket.
        ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: CSP }] : []),
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "X-DNS-Prefetch-Control", value: "off" },
      ],
    }];
  },
};

export default nextConfig;
