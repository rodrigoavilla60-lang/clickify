import "server-only";
import { one, query } from "@/lib/db";

export type Plan = "trial" | "starter" | "pro" | "agency";

export const PLANS: Array<{
  id: Plan;
  name: string;
  description: string;
  features: string[];
  recommended?: boolean;
}> = [
  { id: "trial", name: "Teste", description: "Conheça o Clickify antes de decidir.", features: ["Painel completo", "Integrações de teste", "14 dias" ] },
  { id: "starter", name: "Essencial", description: "Para uma operação começando a medir melhor.", features: ["1 operação", "Contas e vendas", "Suporte por e-mail"] },
  { id: "pro", name: "Profissional", description: "Para quem já investe e precisa de clareza diária.", features: ["Mais integrações", "Tracking e atribuição", "Relatórios completos"], recommended: true },
  { id: "agency", name: "Agência", description: "Para gerenciar múltiplas operações com segurança.", features: ["Várias operações", "Acesso da equipe", "Suporte prioritário"] },
];

export type Subscription = {
  id: string;
  workspace_id: string;
  provider: string;
  plan: Plan;
  status: "trialing" | "active" | "past_due" | "canceled" | "incomplete";
  current_period_start: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

export async function getSubscription(workspaceId: string): Promise<Subscription> {
  const existing = await one<Subscription>(
    `select id, workspace_id, provider, plan, status, current_period_start, current_period_end, cancel_at_period_end
     from subscriptions where workspace_id = $1`,
    [workspaceId],
  );
  if (existing) return existing;

  const [created] = await query<Subscription>(
    `insert into subscriptions (workspace_id, plan, status, current_period_end)
     values ($1, 'trial', 'trialing', now() + interval '14 days')
     returning id, workspace_id, provider, plan, status, current_period_start, current_period_end, cancel_at_period_end`,
    [workspaceId],
  );
  return created;
}

export function planName(plan: Plan) {
  return PLANS.find((item) => item.id === plan)?.name ?? "Teste";
}

export function subscriptionLabel(subscription: Subscription) {
  if (subscription.status === "canceled") return "Cancelada";
  if (subscription.status === "past_due") return "Pagamento pendente";
  if (subscription.status === "incomplete") return "Aguardando pagamento";
  if (subscription.plan === "trial") return "Período de teste";
  return "Ativa";
}
