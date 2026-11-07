"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import type { Plan } from "@/lib/billing";

const PLANS = new Set<Plan>(["trial", "starter", "pro", "agency"]);
const STATUSES = new Set(["trialing", "active", "past_due", "canceled", "incomplete"]);

export async function updateSubscription(form: FormData) {
  await requireAdmin();
  const workspaceId = String(form.get("workspace_id") ?? "");
  const plan = String(form.get("plan") ?? "") as Plan;
  const status = String(form.get("status") ?? "");
  if (!workspaceId || !PLANS.has(plan) || !STATUSES.has(status)) redirect("/admin?erro=valores");
  await query(
    `update subscriptions set plan = $2, status = $3, updated_at = now()
     where workspace_id = $1`,
    [workspaceId, plan, status],
  );
  revalidatePath("/admin");
  redirect("/admin?atualizado=1");
}
