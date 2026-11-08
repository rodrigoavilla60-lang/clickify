// Resumo diário por e-mail: transforma os números de ontem num e-mail curto. Função pura (sem
// banco), testada em tests/summary.test.ts. Quem busca os dados é ./summary-run.

export interface SummaryData {
  firstName: string;
  wsName: string;
  dayLabel: string; // "sexta, 07/11"
  revenue: number; // centavos
  spend: number;
  profit: number; // já com impostos, taxas e custo de produto (sem despesas fixas)
  sales: number;
  avgProfit: number | null; // média por dia dos 7 dias anteriores, para comparar
  best: { name: string; profit: number } | null;
  worst: { name: string; profit: number } | null;
  pending: { pauses: number; scales: number };
  pilot: { mode: "off" | "dry_run" | "live"; pauses: number; pausedSpend: number; scales: number };
  alert: string | null; // problema de rastreio que pede atenção antes de tudo
  appUrl: string;
}

export interface SummaryEmail { subject: string; text: string; html: string }

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function hasActivity(d: Pick<SummaryData, "revenue" | "spend" | "sales">): boolean {
  return d.spend > 0 || d.sales > 0 || d.revenue > 0;
}

export function buildSummary(d: SummaryData): SummaryEmail {
  const result = d.profit >= 0 ? `lucro de ${brl(d.profit)}` : `prejuízo de ${brl(-d.profit)}`;
  const subject = hasActivity(d) ? `Ontem: ${result} · Clickify` : "Ontem foi um dia parado · Clickify";

  // Cada item vira uma linha no texto e um parágrafo no HTML.
  const lines: { text: string; html: string }[] = [];
  const add = (text: string, html = esc(text)) => lines.push({ text, html });

  if (d.alert) add(`⚠ ${d.alert}`, `<strong style="color:#b4500c">⚠ ${esc(d.alert)}</strong>`);

  if (hasActivity(d)) {
    add(
      `${brl(d.revenue)} em vendas (${plural(d.sales, "venda", "vendas")}), ${brl(d.spend)} em anúncios: ${result}.`,
      `${brl(d.revenue)} em vendas (${plural(d.sales, "venda", "vendas")}), ${brl(d.spend)} em anúncios: <strong style="color:${d.profit >= 0 ? "#0b7d66" : "#c32f47"}">${result}</strong>.`,
    );
    if (d.avgProfit !== null) {
      const diff = d.profit - d.avgProfit;
      const avg = d.avgProfit >= 0 ? `lucro de ${brl(d.avgProfit)}` : `prejuízo de ${brl(-d.avgProfit)}`;
      if (Math.abs(diff) >= 100)
        add(`${brl(Math.abs(diff))} ${diff > 0 ? "melhor" : "pior"} que a média dos 7 dias anteriores (${avg} por dia).`);
    }
    if (d.best && d.best.profit > 0) add(`Melhor campanha: ${d.best.name}, com ${brl(d.best.profit)} de lucro.`);
    if (d.worst && d.worst.profit < 0) add(`Campanha que mais perdeu: ${d.worst.name}, com ${brl(-d.worst.profit)} de prejuízo.`);
  } else {
    add("Nenhum gasto com anúncios e nenhuma venda ontem.");
  }

  if (d.pilot.mode === "live" && d.pilot.pauses + d.pilot.scales > 0) {
    const parts = [];
    if (d.pilot.pauses) parts.push(`pausou ${plural(d.pilot.pauses, "anúncio", "anúncios")} que gastaram ${brl(d.pilot.pausedSpend)} sem dar lucro`);
    if (d.pilot.scales) parts.push(`subiu o orçamento de ${plural(d.pilot.scales, "campanha ou conjunto", "campanhas ou conjuntos")}`);
    add(`O piloto automático ${parts.join(" e ")}.`);
  } else if (d.pilot.mode === "dry_run" && d.pilot.pauses + d.pilot.scales > 0) {
    add(`No ensaio, o piloto teria pausado ${plural(d.pilot.pauses, "anúncio", "anúncios")} e escalado ${plural(d.pilot.scales, "campanha ou conjunto", "campanhas ou conjuntos")}.`);
  }

  const todo = d.pending.pauses + d.pending.scales;
  if (todo > 0) {
    const parts = [];
    if (d.pending.pauses) parts.push(`${plural(d.pending.pauses, "anúncio", "anúncios")} para pausar`);
    if (d.pending.scales) parts.push(`${plural(d.pending.scales, "campanha", "campanhas")} para escalar`);
    add(`Hoje: ${parts.join(" e ")}.`);
  }

  const cta = todo > 0 || d.alert ? "Ver o que fazer hoje" : "Abrir o Clickify";
  const link = `${d.appUrl}/hoje`;
  const settings = `${d.appUrl}/configuracoes`;
  const text = [
    `Oi, ${d.firstName}! Resumo de ${d.dayLabel} em ${d.wsName}:`,
    "",
    ...lines.map((l) => `- ${l.text}`),
    "",
    `${cta}: ${link}`,
    "",
    `Lucro já descontando impostos, taxas e custo dos produtos (sem despesas fixas).`,
    `Para parar de receber este resumo: ${settings}`,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0e3533;max-width:520px">
<p>Oi, ${esc(d.firstName)}! Resumo de <strong>${esc(d.dayLabel)}</strong> em ${esc(d.wsName)}:</p>
${lines.map((l) => `<p style="margin:8px 0">${l.html}</p>`).join("\n")}
<p style="margin-top:20px"><a href="${esc(link)}" style="display:inline-block;background:#0e3533;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:6px">${cta}</a></p>
<p style="color:#4f7a75;font-size:12px;margin-top:24px">Lucro já descontando impostos, taxas e custo dos produtos (sem despesas fixas).
<a href="${esc(settings)}" style="color:#4f7a75">Parar de receber este resumo</a>.</p>
</div>`;
  return { subject, text, html };
}
