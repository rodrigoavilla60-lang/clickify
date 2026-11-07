"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/auth";
import { query } from "@/lib/db";
import { getAutopilot, runAutopilot, saveAutopilot, undoAction } from "@/lib/autopilot-run";
import type { AutopilotMode } from "@/lib/autopilot";

export interface PilotState { error?: string; ok?: string }

const MODES: AutopilotMode[] = ["off", "dry_run", "live"];

// "300", "300,50", "R$ 1.200" -> centavos
function parseMoney(v: string): number | null {
  const clean = v.replace(/[R$\s]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(clean);
  return clean && Number.isFinite(n) ? Math.round(n * 100) : null;
}

export async function savePilot(_: PilotState, form: FormData): Promise<PilotState> {
  const { ws } = await requireWorkspace();
  const mode = String(form.get("mode")) as AutopilotMode;
  if (!MODES.includes(mode)) return { error: "Escolha como o piloto deve funcionar." };
  const maxBudget = parseMoney(String(form.get("max_budget") ?? ""));
  if (maxBudget === null || maxBudget < 1000 || maxBudget > 10_000_000)
    return { error: "O teto de orçamento precisa ficar entre R$ 10 e R$ 100.000 por dia." };
  const maxActions = Number(form.get("max_actions"));
  if (!Number.isInteger(maxActions) || maxActions < 1 || maxActions > 50)
    return { error: "O limite de ações por dia precisa ficar entre 1 e 50." };
  const current = await getAutopilot(ws.id);
  // Ligar de verdade mexe na conta de anúncio sem perguntar: exige o "entendi" marcado.
  if (mode === "live" && current.mode !== "live" && form.get("confirm_live") !== "on")
    return { error: "Para ligar de verdade, marque que você entendeu que o Clickify vai pausar anúncios e mudar orçamentos sozinho." };
  await saveAutopilot(ws.id, {
    mode, maxBudgetCents: maxBudget, maxActionsPerDay: maxActions,
    rulePauseNoSale: form.get("rule_pause_no_sale") === "on",
    rulePauseLoss: form.get("rule_pause_loss") === "on",
    ruleScale: form.get("rule_scale") === "on",
  });
  revalidatePath("/piloto");
  revalidatePath("/hoje");
  const msg = { off: "Piloto desligado.", dry_run: "Ensaio ligado: o Clickify vai registrar o que faria, sem mexer no Meta.", live: "Piloto ligado." }[mode];
  return { ok: msg };
}

export async function saveSkips(form: FormData) {
  const { ws } = await requireWorkspace();
  const ids = form.getAll("skip").map(String);
  await query(
    `update ad_objects set autopilot_skip = (external_id = any($2::text[]))
     where workspace_id = $1 and level = 'campaign'`,
    [ws.id, ids],
  );
  revalidatePath("/piloto");
}

export async function undoPilotAction(actionId: string): Promise<{ error?: string }> {
  const { ws } = await requireWorkspace();
  const r = await undoAction(ws.id, actionId);
  revalidatePath("/piloto");
  revalidatePath("/hoje");
  revalidatePath("/campanhas");
  return r;
}

export async function runPilotNow() {
  const { ws } = await requireWorkspace();
  await runAutopilot(ws);
  revalidatePath("/piloto");
  revalidatePath("/hoje");
}
