import Link from "next/link";
import { CircleCheck, RefreshCw, TrendingDown, TrendingUp, TriangleAlert } from "lucide-react";
import { requireWorkspace } from "@/lib/auth";
import { one } from "@/lib/db";
import { syncIfStale } from "@/lib/sync";
import { derive, totals } from "@/lib/metrics";
import { DEFAULT_RULES, noSaleThreshold, type Decision } from "@/lib/decisions";
import { todayDecisions } from "@/lib/decisions-data";
import { money } from "@/lib/format";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { DecisionButton, SubmitButton } from "@/components/client";
import { setObjectBudget, setObjectStatus, syncNow } from "../actions";

export const metadata = { title: "Hoje" };

const brDate = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

export default async function Hoje() {
  const { ws } = await requireWorkspace();
  await syncIfStale(ws.id);
  const { ready, from, to, perSale, pauses, scales, alert, trackingDrop } = await todayDecisions(ws);
  if (!ready) {
    return (
      <>
        <PageHeader title="Hoje" subtitle="O que fazer com os seus anúncios agora." />
        <Card>
          <EmptyState title="Ainda não dá para sugerir nada" action={<ButtonLink href="/onboarding">Terminar a configuração</ButtonLink>}>
            Para dizer o que escalar ou pausar, o Clickify precisa ver o gasto (conta de anúncio ligada) e as vendas (checkout ligado).
          </EmptyState>
        </Card>
      </>
    );
  }
  // Gasto sem nenhum pedido chegando: o problema é o rastreio, então só esse aviso aparece.
  // Fora isso, pausas e escaladas ficam em listas separadas: muitas pausas nunca escondem uma escalada.
  const checks: Decision[] = alert ? [alert] : trackingDrop ? [trackingDrop] : [];
  const toPause = alert ? [] : pauses;
  const toScale = alert ? [] : scales;
  const nothing = checks.length + toPause.length + toScale.length === 0;
  const pilot = await one<{ mode: string }>("select mode from autopilot_settings where workspace_id = $1", [ws.id]);

  const t = await totals(ws, from, to);
  const d = derive(ws, t.revenue, t.spend, t.sales, t.productCost);
  const limit = noSaleThreshold(perSale);

  return (
    <>
      <PageHeader title="Hoje" subtitle={`O que fazer agora, olhando de ${brDate(from)} a ${brDate(to)}.`}
        actions={<form action={syncNow}><SubmitButton variant="secondary"><RefreshCw aria-hidden className="size-4" /> Atualizar</SubmitButton></form>} />

      <p className="mb-4 text-sm text-muted">
        Nos últimos {DEFAULT_RULES.days} dias: {money(t.spend)} em anúncios, {money(t.revenue)} em vendas e{" "}
        <strong className={d.profit >= 0 ? "text-success" : "text-danger"}>{d.profit >= 0 ? "lucro" : "prejuízo"} de {money(Math.abs(d.profit))}</strong>{" "}
        (sem despesas fixas). <Link href="/dashboard?p=7d" className="underline">Ver o resumo completo</Link>
      </p>

      {nothing ? (
        <Card>
          <EmptyState icon={<CircleCheck className="size-8 text-success" />} title="Nada urgente agora">
            Nenhum anúncio passou de {money(limit)} sem vender, e nada tem lucro e vendas suficientes para escalar com segurança.
            Volte mais tarde: a lista se atualiza sozinha.
          </EmptyState>
        </Card>
      ) : (
        <div className="grid gap-6">
          {checks.length > 0 && <DecisionList title="Atenção" decisions={checks} />}
          {toPause.length > 0 && <DecisionList title="Para pausar" hint="gastando sem trazer lucro" decisions={toPause} />}
          {toScale.length > 0 && <DecisionList title="Para escalar" hint="dando lucro com margem" decisions={toScale} />}
        </div>
      )}

      <details className="mt-6 text-sm text-muted">
        <summary className="cursor-pointer">Como o Clickify escolhe essas sugestões?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><strong>Pausar</strong>: anúncio ativo que gastou mais de {money(limit)} sem venda nos últimos {DEFAULT_RULES.days} dias
            (o lucro médio que uma venda deixou nos últimos 30 dias, antes dos anúncios; nunca menos de {money(DEFAULT_RULES.minSpendNoSale)}), ou que vendeu mas deu prejuízo.</li>
          <li><strong>Escalar</strong>: campanha ou conjunto com orçamento próprio, pelo menos {DEFAULT_RULES.scaleMinSales} vendas e
            lucro de {Math.round(DEFAULT_RULES.scaleMinMargin * 100)}% ou mais do faturamento. A sugestão é subir {Math.round(DEFAULT_RULES.scaleStep * 100)}%, um passo que não reinicia o aprendizado do Meta.</li>
          <li>O lucro já desconta impostos, taxas e custo dos produtos que você cadastrou em <Link href="/custos" className="underline">Custos</Link>.</li>
          <li>{pilot?.mode === "live"
            ? <>O <Link href="/piloto" className="underline">piloto automático</Link> está ligado e faz parte disso sozinho, dentro dos limites que você definiu.</>
            : <>Nada muda sozinho: cada ação pede a sua confirmação. Para o Clickify cuidar disso por você, use o <Link href="/piloto" className="underline">piloto automático</Link>.</>}</li>
        </ul>
      </details>
    </>
  );
}

function DecisionList({ title, hint, decisions }: { title: string; hint?: string; decisions: Decision[] }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold">
        {title} <span className="font-normal text-muted">({decisions.length}{hint ? `, ${hint}` : ""})</span>
      </h2>
      <ol aria-label={title} className="grid gap-3">
        {decisions.map((x) => <DecisionCard key={`${x.kind}-${x.id}`} d={x} />)}
      </ol>
    </section>
  );
}

function DecisionCard({ d }: { d: Decision }) {
  const Icon = d.kind === "pause" ? TrendingDown : d.kind === "scale" ? TrendingUp : TriangleAlert;
  const tone = d.kind === "scale" ? "text-success" : d.kind === "pause" ? "text-danger" : "text-warning";
  return (
    <li>
      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Icon aria-hidden className={`size-6 shrink-0 ${tone}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            <span className={tone}>{d.title}</span>
            {d.kind !== "check" && <>: <span className="sensitive break-words">{d.name}</span></>}
          </p>
          <p className="mt-0.5 text-sm text-muted">{d.reason}</p>
        </div>
        <div className="shrink-0">
          {d.kind === "pause" && (
            <DecisionButton id={d.id} danger label="Pausar" question={`Pausar "${d.name}" no Meta?`}
              detail="Ele para de veicular e de gastar até você ativar de novo em Campanhas."
              action={setObjectStatus.bind(null, d.id, "PAUSED")} />
          )}
          {d.kind === "scale" && d.newBudget && (
            <DecisionButton id={d.id} label={`Subir para ${money(d.newBudget)}/dia`} question={`Subir o orçamento de "${d.name}" para ${money(d.newBudget)} por dia?`}
              detail="O novo orçamento vale a partir de agora no Meta. Dá para mudar de novo em Campanhas."
              action={setObjectBudget.bind(null, d.id, d.newBudget)} />
          )}
          {d.kind === "check" && <ButtonLink href="/integracoes" variant="secondary" size="sm">Ver integrações</ButtonLink>}
        </div>
      </Card>
    </li>
  );
}
