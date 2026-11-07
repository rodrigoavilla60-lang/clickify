import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Existe um package-lock.json solto na pasta do usuário; sem isto o Next acha que a raiz é lá.
  outputFileTracingRoot: path.resolve("."),
  // PGlite carrega um binário WASM: fica fora do bundle do servidor.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // Schema e migrações são lidos do disco no 1º acesso ao banco: precisam ir junto em toda rota do deploy.
  outputFileTracingIncludes: { "/**": ["./db/schema.sql", "./db/migrations.sql"] },
  // Segredos ficam somente no servidor; estes cabeçalhos reduzem exposição do navegador.
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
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
