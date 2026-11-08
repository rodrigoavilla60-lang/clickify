import "server-only";
import { one } from "./db";
import { syncWorkspace } from "./sync";
import { purgeMatchData, retryFailed } from "./pixels";
import { purgeRateLimits } from "./ratelimit";
import { runDueAutopilots } from "./autopilot-run";
import { runDueSummaries } from "./summary-run";

// Rotinas agendadas. Na Vercel quem chamava era o cron dela; na Hostinger é o cron do hPanel,
// a cada 10 minutos, em /api/cron/tick. Cada rotina sabe se já está na hora.

// Pega a vez de uma rotina no banco: só um chamador ganha, mesmo com dois processos rodando.
async function claim(name: string, everyHours: number, note: string): Promise<boolean> {
  const won = await one<{ name: string }>(
    `insert into job_runs (name, last_run_at, note) values ($1, now(), $3)
     on conflict (name) do update set last_run_at = now(), note = excluded.note
       where job_runs.last_run_at < now() - make_interval(hours => $2)
     returning name`,
    [name, everyHours, note],
  );
  return !!won;
}

// Rotina diária: sincroniza todas as contas, reenvia o que o pixel não conseguiu mandar e apaga
// dados de correspondência vencidos. Uma vez a cada ~20h, a partir das 6h de Brasília.
export async function runDailyIfDue(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }).format(now));
  if (hour < 6 || !(await claim("daily", 20, "rodando"))) return null;
  const sync = await syncWorkspace(null);
  const pixelRetries = await retryFailed(null);
  await purgeMatchData();
  await purgeRateLimits();
  const note = `${sync.accounts} contas, ${sync.errors.length} erros, ${pixelRetries} reenvios do pixel`;
  await one("update job_runs set note = $2 where name = $1 returning name", ["daily", note]);
  return { ...sync, pixelRetries };
}

export async function tick(now = new Date()) {
  const daily = await runDailyIfDue(now);
  const autopilot = await runDueAutopilots(now);
  const summaries = await runDueSummaries(now);
  return { daily, autopilot, summaries };
}
