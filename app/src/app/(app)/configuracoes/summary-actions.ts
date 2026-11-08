"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/auth";
import { query } from "@/lib/db";
import { rateLimit } from "@/lib/ratelimit";
import { sendSummary } from "@/lib/summary-run";

export interface SummaryState { ok?: string; error?: string }

export async function setDailySummary(form: FormData) {
  const { ws } = await requireWorkspace();
  await query("update workspaces set daily_summary = $2, updated_at = now() where id = $1", [ws.id, form.get("on") === "true"]);
  revalidatePath("/configuracoes");
}

// "Enviar um agora": o resumo de ontem, na hora, mesmo que tenha sido um dia parado.
export async function sendSummaryNow(_: SummaryState): Promise<SummaryState> {
  const { user, ws } = await requireWorkspace();
  if (!(await rateLimit(`summary-now:${ws.id}`, 3, 60 * 60e3))) return { error: "Muitos envios seguidos. Espere alguns minutos." };
  const r = await sendSummary(ws, { force: true });
  return r === "sent" ? { ok: `Enviado para ${user.email}. Confira também o spam.` }
    : { error: "Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos." };
}
