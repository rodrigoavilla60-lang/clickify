import "server-only";
import { one, query } from "./db";
import { decrypt } from "./crypto";
import { meta } from "./meta";
import { syncWorkspace } from "./sync";
import { workspaceById, type Workspace } from "./auth";
import { todayDecisions } from "./decisions-data";
import { DEFAULT_AUTOPILOT, inWindow, plan, RUN_EVERY_MS, type AutopilotMode, type AutopilotSettings, type PastAction } from "./autopilot";

// Lado com banco e Meta do piloto automático. As escolhas ficam em ./autopilot (função pura).

interface SettingsRow {
  mode: AutopilotMode;
  rule_pause_no_sale: boolean;
  rule_pause_loss: boolean;
  rule_scale: boolean;
  max_budget_cents: string | number;
  max_actions_per_day: number;
  dry_run_started_at: Date | null;
  last_run_at: Date | null;
  last_run_note: string | null;
}

export interface AutopilotState extends AutopilotSettings {
  dryRunStartedAt: Date | null;
  lastRunAt: Date | null;
  lastRunNote: string | null;
}

export async function getAutopilot(workspaceId: string): Promise<AutopilotState> {
  const r = await one<SettingsRow>("select * from autopilot_settings where workspace_id = $1", [workspaceId]);
  if (!r) return { ...DEFAULT_AUTOPILOT, dryRunStartedAt: null, lastRunAt: null, lastRunNote: null };
  return {
    mode: r.mode, rulePauseNoSale: r.rule_pause_no_sale, rulePauseLoss: r.rule_pause_loss, ruleScale: r.rule_scale,
    maxBudgetCents: Number(r.max_budget_cents), maxActionsPerDay: r.max_actions_per_day,
    dryRunStartedAt: r.dry_run_started_at, lastRunAt: r.last_run_at, lastRunNote: r.last_run_note,
  };
}

export async function saveAutopilot(workspaceId: string, s: AutopilotSettings) {
  // O ensaio conta a partir de quando começou; voltar a "desligado" zera a contagem.
  await query(
    `insert into autopilot_settings (workspace_id, mode, rule_pause_no_sale, rule_pause_loss, rule_scale,
       max_budget_cents, max_actions_per_day, dry_run_started_at)
     values ($1,$2,$3,$4,$5,$6,$7, case when $2 = 'dry_run' then now() end)
     on conflict (workspace_id) do update set
       mode = excluded.mode, rule_pause_no_sale = excluded.rule_pause_no_sale, rule_pause_loss = excluded.rule_pause_loss,
       rule_scale = excluded.rule_scale, max_budget_cents = excluded.max_budget_cents,
       max_actions_per_day = excluded.max_actions_per_day,
       dry_run_started_at = case
         when excluded.mode = 'dry_run' and autopilot_settings.mode <> 'dry_run' then now()
         when excluded.mode = 'off' then null
         else autopilot_settings.dry_run_started_at end,
       updated_at = now()`,
    [workspaceId, s.mode, s.rulePauseNoSale, s.rulePauseLoss, s.ruleScale, s.maxBudgetCents, s.maxActionsPerDay],
  );
}

function hourIn(tz: string, now: Date): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(now));
}

async function objectToken(workspaceId: string, externalId: string) {
  return one<{ id: string; access_token_enc: string | null; status: string; daily_budget_cents: string | null }>(
    `select o.id, a.access_token_enc, o.status, o.daily_budget_cents from ad_objects o join ad_accounts a on a.id = o.ad_account_id
     where o.workspace_id = $1 and o.external_id = $2`,
    [workspaceId, externalId],
  );
}

// Assinatura vencida ou cancelada: o piloto não mexe em conta de anúncio de ninguém.
async function subscriptionOk(workspaceId: string): Promise<boolean> {
  const s = await one<{ status: string; plan: string; current_period_end: Date | null }>(
    "select status, plan, current_period_end from subscriptions where workspace_id = $1", [workspaceId],
  );
  if (!s) return true;
  if (s.status !== "active" && s.status !== "trialing") return false;
  return !(s.plan === "trial" && s.current_period_end && s.current_period_end < new Date());
}

export interface RunResult { ran: number; held: number; blocked: string | null; note: string }

export async function runAutopilot(ws: Workspace, now = new Date()): Promise<RunResult> {
  const s = await getAutopilot(ws.id);
  const done = async (r: RunResult) => {
    await query("update autopilot_settings set last_run_at = $2, last_run_note = $3 where workspace_id = $1", [ws.id, now, r.note]);
    return r;
  };
  if (s.mode === "off") return { ran: 0, held: 0, blocked: null, note: "Desligado" };

  // Dados frescos antes de decidir. Se o Meta falhar, não age com números velhos.
  const sync = await syncWorkspace(ws.id);
  let blocked: string | null = null;
  if (sync.errors.length) blocked = `Não consegui atualizar os dados do Meta (${sync.errors[0]}).`;
  else if (s.mode === "live" && !(await subscriptionOk(ws.id))) blocked = "A assinatura não está ativa.";

  const t = await todayDecisions(ws);
  if (!blocked && !t.ready) blocked = "Falta ligar a conta de anúncio ou o checkout.";
  if (!blocked && t.alert) blocked = "Há gasto em anúncios e nenhum pedido chegando do checkout. Confira o rastreio antes.";
  if (!blocked && t.trackingDrop) blocked = "Muitas vendas estão chegando sem origem. Confira o rastreio antes.";

  const [{ day_start }] = await query<{ day_start: Date }>(
    "select (date_trunc('day', $2::timestamptz at time zone $1) at time zone $1) as day_start", [ws.timezone, now],
  );
  const past = (await query<{ external_id: string; kind: "pause" | "scale"; mode: "dry_run" | "live"; created_at: Date; result: string }>(
    `select external_id, kind, mode, created_at, result from autopilot_actions
     where workspace_id = $1 and created_at > $2::timestamptz - interval '8 days'`, [ws.id, now],
  )).map((r): PastAction => ({
    externalId: r.external_id, kind: r.kind, mode: r.mode, createdAt: new Date(r.created_at),
    counted: r.result === "done" || r.result === "simulated", undone: r.result === "undone",
  }));
  // "Não mexer" vale para a campanha e tudo dentro dela.
  const skipped = new Set((await query<{ external_id: string }>(
    `select o.external_id from ad_objects o where o.workspace_id = $1 and exists (
       select 1 from ad_objects c where c.workspace_id = o.workspace_id and c.level = 'campaign'
         and c.external_id = o.campaign_external_id and c.autopilot_skip)`, [ws.id],
  )).map((r) => r.external_id));

  const p = plan({ decisions: [...t.pauses, ...t.scales], settings: s, past, skipped, blocked, now, dayStart: new Date(day_start) });
  if (p.blocked) return done({ ran: 0, held: 0, blocked: p.blocked, note: `Parado: ${p.blocked}` });

  let ran = 0;
  let failed = 0;
  for (const { decision: d, newBudget, reason } of p.run) {
    const obj = await objectToken(ws.id, d.id);
    const before = obj?.daily_budget_cents != null ? Number(obj.daily_budget_cents) : d.budget ?? null;
    let result: "done" | "failed" | "simulated" = "simulated";
    let error: string | null = null;
    if (s.mode === "live") {
      try {
        if (!obj?.access_token_enc) throw new Error("Conta desconectada");
        const token = decrypt(obj.access_token_enc);
        if (d.kind === "pause") {
          await meta().setStatus(token, d.id, "PAUSED");
          await query("update ad_objects set status = 'PAUSED', updated_at = now() where id = $1", [obj.id]);
        } else {
          await meta().setDailyBudget(token, d.id, newBudget!);
          await query("update ad_objects set daily_budget_cents = $2, updated_at = now() where id = $1", [obj.id, newBudget]);
        }
        result = "done";
        ran++;
      } catch (e) {
        result = "failed";
        error = (e as Error).message;
        failed++;
      }
    } else ran++;
    await query(
      `insert into autopilot_actions (workspace_id, created_at, mode, kind, level, external_id, name,
         budget_before_cents, budget_after_cents, reason, impact_cents, result, error)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [ws.id, now, s.mode, d.kind, d.level, d.id, d.name, d.kind === "scale" ? before : null,
        d.kind === "scale" ? newBudget : null, reason, d.impact, result, error],
    );
  }
  const verb = s.mode === "live" ? "feita" : "registrada no ensaio";
  const note = ran === 0 && failed === 0 ? "Nada a fazer" :
    `${ran} ${ran === 1 ? `ação ${verb}` : `ações ${verb.replace("feita", "feitas").replace("registrada", "registradas")}`}${failed ? `, ${failed} com erro` : ""}`;
  return done({ ran, held: p.held.length, blocked: null, note });
}

// Chamado pelo agendador: roda cada operação com o piloto ligado, de 3 em 3 horas, das 8h às 22h.
export async function runDueAutopilots(now = new Date()) {
  const rows = await query<{ workspace_id: string }>(
    `select workspace_id from autopilot_settings
     where mode <> 'off' and (last_run_at is null or last_run_at < $1::timestamptz - make_interval(secs => $2))`,
    [now, RUN_EVERY_MS / 1000 - 300], // 5 min de folga para o agendador não pular uma rodada
  );
  const out: { workspace: string; note: string }[] = [];
  for (const r of rows) {
    const ws = await workspaceById(r.workspace_id);
    if (!ws || !inWindow(hourIn(ws.timezone, now))) continue;
    try {
      out.push({ workspace: ws.id, note: (await runAutopilot(ws, now)).note });
    } catch (e) {
      out.push({ workspace: ws.id, note: `erro: ${(e as Error).message}` });
    }
  }
  return out;
}

export interface ActionRow {
  id: string;
  created_at: Date;
  mode: "dry_run" | "live";
  kind: "pause" | "scale";
  level: "campaign" | "adset" | "ad";
  external_id: string;
  name: string;
  budget_before_cents: string | null;
  budget_after_cents: string | null;
  reason: string;
  impact_cents: string;
  result: "done" | "failed" | "simulated" | "undone";
  error: string | null;
}

export async function listActions(workspaceId: string, limit = 50) {
  return query<ActionRow>(
    `select id, created_at, mode, kind, level, external_id, name, budget_before_cents, budget_after_cents,
       reason, impact_cents, result, error from autopilot_actions where workspace_id = $1 order by created_at desc limit $2`,
    [workspaceId, limit],
  );
}

// Desfaz uma ação real: reativa o que foi pausado ou volta o orçamento anterior. Só se ninguém
// mexeu naquilo depois (senão desfazer apagaria uma mudança feita por você).
export async function undoAction(workspaceId: string, actionId: string): Promise<{ error?: string }> {
  const a = await one<ActionRow>(
    "select * from autopilot_actions where id = $1 and workspace_id = $2", [actionId, workspaceId],
  );
  if (!a || a.mode !== "live" || a.result !== "done") return { error: "Essa ação não pode ser desfeita." };
  await syncWorkspace(workspaceId);
  const obj = await objectToken(workspaceId, a.external_id);
  if (!obj?.access_token_enc) return { error: "Conta desconectada. Reconecte em Contas." };
  if (a.kind === "pause" && obj.status !== "PAUSED")
    return { error: "Isso já foi reativado depois. Nada para desfazer." };
  if (a.kind === "scale" && Number(obj.daily_budget_cents) !== Number(a.budget_after_cents))
    return { error: "O orçamento foi mudado depois disso. Ajuste direto em Campanhas." };
  try {
    const token = decrypt(obj.access_token_enc);
    if (a.kind === "pause") {
      await meta().setStatus(token, a.external_id, "ACTIVE");
      await query("update ad_objects set status = 'ACTIVE', updated_at = now() where id = $1", [obj.id]);
    } else {
      await meta().setDailyBudget(token, a.external_id, Number(a.budget_before_cents));
      await query("update ad_objects set daily_budget_cents = $2, updated_at = now() where id = $1", [obj.id, a.budget_before_cents]);
    }
  } catch (e) {
    return { error: `O Meta recusou: ${(e as Error).message}` };
  }
  await query("update autopilot_actions set result = 'undone', undone_at = now() where id = $1", [a.id]);
  return {};
}
