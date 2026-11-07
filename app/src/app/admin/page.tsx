import { Users, WalletCards } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { one, query } from "@/lib/db";
import { PLANS, type Plan } from "@/lib/billing";
import { Card, Notice, PageHeader, Select } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { updateSubscription } from "./actions";

type CustomerRow = {
  user_id: string;
  name: string;
  email: string;
  created_at: string;
  workspace_id: string;
  workspace_name: string;
  plan: Plan;
  status: string;
  current_period_end: string | null;
  orders: number;
};

function dateLabel(value: string | null) {
  return value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(new Date(value)) : "—";
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ atualizado?: string; erro?: string }> }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const [stats, customers] = await Promise.all([
    one<{ users: number; workspaces: number; active: number }>(
      `select (select count(*) from users)::int as users,
              (select count(*) from workspaces)::int as workspaces,
              (select count(*) from subscriptions where status in ('trialing','active'))::int as active`,
    ),
    query<CustomerRow>(
      `select u.id as user_id, u.name, u.email, u.created_at,
              w.id as workspace_id, w.name as workspace_name,
              coalesce(s.plan, 'trial') as plan,
              coalesce(s.status, 'trialing') as status,
              s.current_period_end,
              (select count(*) from orders o where o.workspace_id = w.id)::int as orders
       from users u
       left join workspaces w on w.owner_id = u.id
       left join subscriptions s on s.workspace_id = w.id
       order by u.created_at desc`,
    ),
  ]);

  return (
    <div className="space-y-6 p-4 md:p-8">
      <PageHeader title="Painel administrativo" subtitle={`Operação interna · ${admin.email}`} />
      {params.atualizado && <Notice tone="success">A assinatura foi atualizada.</Notice>}
      {params.erro && <Notice tone="danger">Não foi possível atualizar esses dados.</Notice>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><Users aria-hidden className="size-5 text-accent" /><p className="mt-4 text-3xl font-black">{stats?.users ?? 0}</p><p className="text-sm text-muted">Clientes cadastrados</p></Card>
        <Card><WalletCards aria-hidden className="size-5 text-accent" /><p className="mt-4 text-3xl font-black">{stats?.workspaces ?? 0}</p><p className="text-sm text-muted">Operações criadas</p></Card>
        <Card><p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Acessos ativos</p><p className="mt-4 text-3xl font-black">{stats?.active ?? 0}</p><p className="text-sm text-muted">Teste ou assinatura ativa</p></Card>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-border px-4 py-4 md:px-6">
          <h2 className="font-bold">Clientes e acessos</h2>
          <p className="mt-1 text-sm text-muted">Altere o plano somente depois de confirmar a venda ou a liberação manual.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-surface-2 text-xs uppercase tracking-wide text-muted"><tr><th className="px-4 py-3 md:px-6">Cliente</th><th className="px-4 py-3">Operação</th><th className="px-4 py-3">Pedidos</th><th className="px-4 py-3">Válido até</th><th className="px-4 py-3">Acesso</th><th className="px-4 py-3">Ação</th></tr></thead>
            <tbody className="divide-y divide-border">
              {customers.map((customer) => (
                <tr key={customer.workspace_id || customer.user_id}>
                  <td className="px-4 py-4 md:px-6"><p className="font-semibold">{customer.name}</p><p className="text-xs text-muted">{customer.email}</p></td>
                  <td className="px-4 py-4">{customer.workspace_name || "Sem operação"}</td>
                  <td className="px-4 py-4 tabular-nums">{customer.orders}</td>
                  <td className="px-4 py-4">{dateLabel(customer.current_period_end)}</td>
                  <td className="px-4 py-4"><span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold">{customer.plan} · {customer.status}</span></td>
                  <td className="px-4 py-4">
                    {customer.workspace_id && <form action={updateSubscription} className="flex items-center gap-2">
                      <input type="hidden" name="workspace_id" value={customer.workspace_id} />
                      <Select name="plan" defaultValue={customer.plan} className="h-9 w-32 py-0 text-xs"><option value="trial">Teste</option><option value="starter">Essencial</option><option value="pro">Profissional</option><option value="agency">Agência</option></Select>
                      <Select name="status" defaultValue={customer.status} className="h-9 w-32 py-0 text-xs"><option value="trialing">Teste</option><option value="active">Ativo</option><option value="past_due">Pendente</option><option value="canceled">Cancelado</option><option value="incomplete">Incompleto</option></Select>
                      <SubmitButton variant="secondary" className="h-9 px-3 text-xs">Salvar</SubmitButton>
                    </form>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
