// Agendador interno. A Hostinger não tem o cron da Vercel, então o próprio servidor chama
// /api/cron/tick a cada 10 minutos; lá cada rotina (diária, piloto automático) vê se é a hora.
// Em produção liga sozinho; em desenvolvimento só com SCHEDULER=on. SCHEDULER=off desliga.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const flag = (process.env.SCHEDULER ?? "").trim();
  if (flag === "off" || (process.env.NODE_ENV !== "production" && flag !== "on")) return;

  const { randomBytes } = await import("node:crypto");
  const token = randomBytes(32).toString("hex");
  (globalThis as { __clickifyTick?: string }).__clickifyTick = token;
  const secret = process.env.CRON_SECRET?.trim();
  const port = process.env.PORT || "3000";
  const every = Number(process.env.SCHEDULER_MS) || 10 * 60e3;

  const run = async () => {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/cron/tick`, {
        method: "POST",
        headers: { "x-clickify-tick": token, ...(secret ? { authorization: `Bearer ${secret}` } : {}) },
        signal: AbortSignal.timeout(5 * 60e3),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const r = (await res.json()) as { daily: unknown; autopilot: { note: string }[] };
      if (r.daily || r.autopilot.length) console.log("agendador:", JSON.stringify(r));
    } catch (e) {
      console.error("agendador: falhou", (e as Error).message);
    }
  };
  // Primeira rodada 1 minuto depois de subir, para o servidor já estar aceitando requisições.
  setTimeout(run, 60e3).unref();
  setInterval(run, every).unref();
}
