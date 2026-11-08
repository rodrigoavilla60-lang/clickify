import "server-only";
import { headers } from "next/headers";
import { one, query } from "./db";

// Os testes e2e criam vários usuários do mesmo IP. Nunca vale em produção.
const skip = () => process.env.E2E === "1" && process.env.NODE_ENV !== "production";

// Limite no banco, para login, senha e cadastro: vale para todos os processos do servidor e
// sobrevive a reinícios. Janela fixa: `max` tentativas a cada `windowMs`.
export async function rateLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  if (skip()) return true;
  const row = await one<{ count: number }>(
    `insert into rate_limits (key, count, reset_at) values ($1, 1, now() + make_interval(secs => $2))
     on conflict (key) do update set
       count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
       reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
     returning count`,
    [key, windowMs / 1000],
  );
  return (row?.count ?? 1) <= max;
}

// Limpa janelas vencidas (rotina diária).
export async function purgeRateLimits() {
  await query("delete from rate_limits where reset_at < now() - interval '1 day'");
}

// Limite em memória, para rotas de muito volume (eventos do pixel): só contra abuso, sem banco.
const g = globalThis as unknown as { __rl?: Map<string, { count: number; reset: number }> };
const hits = (g.__rl ??= new Map());

export function memoryRateLimit(key: string, max: number, windowMs: number): boolean {
  if (skip()) return true;
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  h.count++;
  return h.count <= max;
}

// IP de quem fez a requisição. Na Hostinger o pedido passa pela CDN e pelo servidor web antes de
// chegar ao Node; o X-Real-IP é escrito por eles (o visitante não consegue forjar), e o primeiro
// item do X-Forwarded-For fica só como reserva, porque esse o visitante consegue inventar.
let described = false;

export async function clientIp(): Promise<string> {
  const h = await headers();
  const real = h.get("x-real-ip")?.trim() || "";
  const xff = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!described && process.env.NODE_ENV === "production") {
    // Diagnóstico, uma vez por processo e sem nenhum IP: de onde o IP do visitante está vindo.
    described = true;
    console.log(`ip: x-real-ip=${real ? "sim" : "não"} x-forwarded-for=${xff.length} itens` +
      (real && xff.length ? ` real=primeiro:${real === xff[0]} real=último:${real === xff[xff.length - 1]}` : ""));
  }
  return real || xff[0] || "local";
}
