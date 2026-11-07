import { Check, CreditCard, ShieldCheck } from "lucide-react";
import { requireWorkspace } from "@/lib/auth";
import { getSubscription, PLANS, planName, subscriptionLabel } from "@/lib/billing";
import { ButtonLink, Card, Notice, PageHeader } from "@/components/ui";

function dateLabel(value: string | null) {
  if (!value) return "A definir";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(new Date(value));
}

export default async function AssinaturaPage() {
  const { ws } = await requireWorkspace();
  const subscription = await getSubscription(ws.id);
  const trial = subscription.plan === "trial";

  return (
    <div>
      <PageHeader
        title="Assinatura"
        subtitle="Escolha o acesso que combina com a fase da sua operação."
        actions={<ButtonLink href="/configuracoes" variant="secondary">Configurações</ButtonLink>}
      />

      <Notice tone="info">
        <strong>Cobrança segura em preparação.</strong> O Clickify já separa o acesso por operação, mas o checkout ainda precisa ser conectado ao provedor de pagamento da sua empresa. Nenhuma cobrança será feita nesta tela.
      </Notice>

      <Card className="mb-6 bg-brand-green text-white">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-white/70">Seu acesso atual</p>
            <h2 className="mt-2 text-2xl font-black">{planName(subscription.plan)}</h2>
            <p className="mt-1 text-sm text-white/80">{subscriptionLabel(subscription)}</p>
          </div>
          <div className="rounded-md bg-white/10 px-4 py-3 text-sm">
            <p className="text-white/70">Próxima data</p>
            <p className="mt-1 font-semibold">{dateLabel(subscription.current_period_end)}</p>
          </div>
        </div>
        {trial && <p className="mt-5 border-t border-white/20 pt-4 text-sm text-white/85">Você está no teste inicial. Escolha um plano quando o checkout estiver conectado.</p>}
      </Card>

      <div className="grid gap-4 lg:grid-cols-4">
        {PLANS.filter((plan) => plan.id !== "trial").map((plan) => (
          <Card key={plan.id} className={plan.recommended ? "border-accent ring-2 ring-accent/15" : ""}>
            {plan.recommended && <span className="inline-flex rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.14em] text-on-accent">Mais escolhido</span>}
            <h2 className="mt-3 text-xl font-black">{plan.name}</h2>
            <p className="mt-2 min-h-12 text-sm text-muted">{plan.description}</p>
            <p className="mt-5 text-sm font-semibold text-accent">Preço definido no checkout</p>
            <ul className="mt-5 space-y-3 text-sm text-muted">
              {plan.features.map((feature) => <li key={feature} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />{feature}</li>)}
            </ul>
            <ButtonLink href="#proximos-passos" variant={plan.recommended ? "primary" : "secondary"} className="mt-6 w-full">Quero este plano</ButtonLink>
          </Card>
        ))}
      </div>

      <Card id="proximos-passos" className="mt-6">
        <div className="flex items-start gap-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
          <div>
            <h2 className="font-bold">Próximos passos para vender o Clickify</h2>
            <p className="mt-1 text-sm text-muted">Conecte o banco de produção, escolha entre Stripe, Mercado Pago ou Asaas e configure o webhook de assinatura. Depois disso, esta área poderá liberar e bloquear automaticamente o acesso conforme o pagamento.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/configuracoes" variant="secondary"><CreditCard aria-hidden className="size-4" /> Ver configurações</ButtonLink>
              <ButtonLink href="/onboarding" variant="ghost">Revisar primeiros passos</ButtonLink>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
