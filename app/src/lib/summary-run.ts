import "server-only";
import { one, query } from "./db";
import { workspaceById, type Workspace } from "./auth";
import { shiftDate, todayIn } from "./period";
import { derive, levelRows, totals } from "./metrics";
import { todayDecisions } from "./decisions-data";
import { getAutopilot } from "./autopilot-run";
import { appUrl, sendEmail } from "./email";
import { buildSummary, hasActivity, type SummaryData } from "./summary";

// Lado com banco do resumo diário. O texto sai de ./summary (função pura).

const SEND_HOUR = 8; // no fuso da operação

// "2026-11-07" -> "sexta, 07/11" (a data já está no fuso da operação)
function dayLabel(date: string): string {
  const wd = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long" }).format(new Date(`${date}T12:00:00Z`)).replace("-feira", "");
  return `${wd}, ${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export async function summaryData(ws: Workspace, firstName: string, now = new Date()): Promise<SummaryData> {
  const day = shiftDate(todayIn(ws.timezone, now), -1);
  const t = await totals(ws, day, day);
  const d = derive(ws, t.revenue, t.spend, t.sales, t.productCost);

  const prevFrom = shiftDate(day, -7);
  const prevTo = shiftDate(day, -1);
  const p = await totals(ws, prevFrom, prevTo);
  const avgProfit = p.spend > 0 || p.sales > 0 ? Math.round(derive(ws, p.revenue, p.spend, p.sales, p.productCost).profit / 7) : null;

  const camps = (await levelRows(ws, "campaign", day, day))
    .filter((r) => r.spend > 0 || r.sales > 0)
    .map((r) => ({ name: r.name, profit: derive(ws, r.revenue, r.spend, r.sales, r.productCost).profit }));
  const sorted = [...camps].sort((a, b) => b.profit - a.profit);

  const today = await todayDecisions(ws);
  const pilot = await getAutopilot(ws.id);
  const acts = await one<{ pauses: number; spent: string; scales: number }>(
    `select count(*) filter (where kind = 'pause')::int as pauses,
            coalesce(sum(impact_cents) filter (where kind = 'pause'), 0) as spent,
            count(*) filter (where kind = 'scale')::int as scales
     from autopilot_actions where workspace_id = $1 and mode = $2 and result in ('done','simulated')
       and (created_at at time zone $3)::date = $4`,
    [ws.id, pilot.mode === "live" ? "live" : "dry_run", ws.timezone, day],
  );

  return {
    firstName, wsName: ws.name, dayLabel: dayLabel(day),
    revenue: t.revenue, spend: t.spend, profit: d.profit, sales: t.sales, avgProfit,
    best: sorted[0] ?? null, worst: sorted.length ? sorted[sorted.length - 1] : null,
    pending: { pauses: today.pauses.length, scales: today.scales.length },
    pilot: { mode: pilot.mode, pauses: acts?.pauses ?? 0, pausedSpend: Number(acts?.spent ?? 0), scales: acts?.scales ?? 0 },
    alert: today.alert?.reason ?? today.trackingDrop?.reason ?? null,
    appUrl: appUrl(),
  };
}

interface Owner { id: string; email: string; name: string; verified: boolean }

async function ownerOf(workspaceId: string): Promise<Owner | null> {
  return one<Owner>(
    `select u.id, u.email, u.name, u.email_verified_at is not null as verified
     from workspaces w join users u on u.id = w.owner_id where w.id = $1`,
    [workspaceId],
  );
}

// Manda o resumo de ontem. `force` (botão "enviar agora") manda mesmo num dia parado e não
// conta como o envio do dia.
export async function sendSummary(ws: Workspace, opts: { force?: boolean; now?: Date } = {}): Promise<"sent" | "skipped" | "failed"> {
  const owner = await ownerOf(ws.id);
  if (!owner) return "skipped";
  const data = await summaryData(ws, owner.name.split(" ")[0] || "olá", opts.now);
  if (!opts.force && !hasActivity(data)) return "skipped";
  const ok = await sendEmail({ to: owner.email, ...buildSummary(data) });
  return ok ? "sent" : "failed";
}

function hourIn(tz: string, now: Date): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(now));
}

// Chamado pelo cron a cada 10 minutos: uma vez por dia, a partir das 8h no fuso de cada operação.
// Só para quem deixou o resumo ligado, confirmou o e-mail e ligou a conta de anúncio ou o checkout.
export async function runDueSummaries(now = new Date()) {
  const rows = await query<{ id: string }>(
    `select w.id from workspaces w join users u on u.id = w.owner_id
     where w.daily_summary and u.email_verified_at is not null
       and (exists (select 1 from ad_accounts a where a.workspace_id = w.id and a.enabled)
            or exists (select 1 from webhooks h where h.workspace_id = w.id))`,
  );
  const out: { workspace: string; result: string }[] = [];
  for (const r of rows) {
    const ws = await workspaceById(r.id);
    if (!ws || hourIn(ws.timezone, now) < SEND_HOUR) continue;
    const today = todayIn(ws.timezone, now);
    // Marca antes de enviar: dois chamadores ao mesmo tempo não mandam dois e-mails.
    const claimed = await one("insert into summary_sends (workspace_id, day) values ($1, $2) on conflict do nothing returning day", [ws.id, today]);
    if (!claimed) continue;
    try {
      const res = await sendSummary(ws, { now });
      // Falhou o envio: libera o dia para tentar de novo na próxima rodada.
      if (res === "failed") await query("delete from summary_sends where workspace_id = $1 and day = $2", [ws.id, today]);
      out.push({ workspace: ws.id, result: res });
    } catch (e) {
      await query("delete from summary_sends where workspace_id = $1 and day = $2", [ws.id, today]);
      out.push({ workspace: ws.id, result: `erro: ${(e as Error).message}` });
    }
  }
  return out;
}
