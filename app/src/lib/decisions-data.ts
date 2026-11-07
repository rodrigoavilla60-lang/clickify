import "server-only";
import { one } from "./db";
import type { Workspace } from "./auth";
import { resolvePeriod, shiftDate, todayIn } from "./period";
import { derive, levelRows, totals, trackingRows, type Row } from "./metrics";
import { computeTracking } from "./tracking";
import { decide, DEFAULT_RULES, trackingAlert, type Candidate, type Decision } from "./decisions";
import { percent } from "./format";

// As decisões da tela Hoje, montadas a partir do banco. A tela e o piloto automático usam a mesma
// conta, então o piloto nunca faz algo que a tela Hoje não sugeriria.
export interface TodayDecisions {
  ready: boolean; // conta de anúncio e checkout ligados
  from: string;
  to: string;
  perSale: number | null; // lucro médio de uma venda antes dos anúncios (30 dias)
  pauses: Decision[];
  scales: Decision[];
  alert: Decision | null; // gasto sem nenhum pedido chegando
  trackingDrop: Decision | null; // vendas chegando sem origem
}

export async function todayDecisions(ws: Workspace): Promise<TodayDecisions> {
  const to = todayIn(ws.timezone);
  const from = shiftDate(to, -(DEFAULT_RULES.days - 1));
  const empty: TodayDecisions = { ready: false, from, to, perSale: null, pauses: [], scales: [], alert: null, trackingDrop: null };

  const setup = await one<{ accounts: number; hooks: number; orders: number }>(
    `select (select count(*) from ad_accounts where workspace_id = $1 and enabled)::int as accounts,
            (select count(*) from webhooks where workspace_id = $1)::int as hooks,
            (select count(*) from orders where workspace_id = $1
               and (ordered_at at time zone $2)::date between $3 and $4)::int as orders`,
    [ws.id, ws.timezone, from, to],
  );
  if (!setup?.accounts || !setup.hooks) return empty;

  // Lucro médio de uma venda antes dos anúncios (30 dias): base do limite de "gastou sem vender".
  const month = resolvePeriod("30d", ws.timezone);
  const t30 = await totals(ws, month.from, month.to);
  const perSale = t30.sales > 0 ? Math.max(0, derive(ws, t30.revenue, 0, t30.sales, t30.productCost).profit / t30.sales) : null;

  const toCandidate = (level: Candidate["level"]) => (r: Row): Candidate => ({
    id: r.externalId, name: r.name, level, active: r.status === "ACTIVE", budget: r.budget,
    spend: r.spend, revenue: r.revenue, sales: r.sales,
    profit: derive(ws, r.revenue, r.spend, r.sales, r.productCost).profit,
  });
  const [campaigns, adsets, ads] = await Promise.all(
    (["campaign", "adset", "ad"] as const).map((l) => levelRows(ws, l, from, to).then((rows) => rows.map(toCandidate(l)))),
  );
  // Pausar olha anúncio por anúncio (o problema costuma ser um criativo). Escalar olha onde está o
  // orçamento: campanha (orçamento da campanha) ou conjunto. Assim a mesma coisa não aparece duas vezes.
  const pauses = decide(ads, perSale).filter((d) => d.kind === "pause");
  const scales = decide([...campaigns, ...adsets].filter((c) => c.budget !== null), perSale).filter((d) => d.kind === "scale");
  const alert = trackingAlert(ads.reduce((s, a) => s + a.spend, 0), setup.orders);
  // Rastreio caindo (últimos 7 dias): antes de mexer em anúncio, vale consertar a origem das vendas,
  // senão o Clickify sugere pausar o que está vendendo.
  const week = resolvePeriod("7d", ws.timezone);
  const tr = computeTracking(await trackingRows(ws, week.from, week.to));
  const trackingDrop: Decision | null = tr.level === "warn" || tr.level === "bad" ? {
    kind: "check", id: "rastreio", name: "Rastreio", level: "campaign", title: "Conferir o rastreio",
    reason: `Só ${percent(tr.rate)} das ${tr.total} vendas dos últimos 7 dias chegaram com origem. ${tr.tip ?? ""}`.trim(),
    impact: tr.none,
  } : null;
  return { ready: true, from, to, perSale, pauses, scales, alert, trackingDrop };
}
