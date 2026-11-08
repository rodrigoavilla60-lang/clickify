import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSummary, hasActivity, type SummaryData } from "../src/lib/summary.ts";

const base: SummaryData = {
  firstName: "Maria", wsName: "Minha operação", dayLabel: "sexta, 07/11",
  revenue: 300000, spend: 120000, profit: 82000, sales: 14, avgProfit: 50000,
  best: { name: "[CBO] Escala", profit: 90000 }, worst: { name: "[ABO] Teste", profit: -14000 },
  pending: { pauses: 2, scales: 1 }, pilot: { mode: "off", pauses: 0, pausedSpend: 0, scales: 0 },
  alert: null, appUrl: "https://clickify.acaoeduca.com",
};

test("assunto e números do dia com lucro", () => {
  const e = buildSummary(base);
  assert.match(e.subject, /^Ontem: lucro de R\$\s820,00 · Clickify$/);
  assert.match(e.text, /R\$\s3\.000,00 em vendas \(14 vendas\), R\$\s1\.200,00 em anúncios: lucro de R\$\s820,00\./);
  assert.match(e.text, /R\$\s320,00 melhor que a média dos 7 dias anteriores \(lucro de R\$\s500,00 por dia\)\./);
  assert.match(e.text, /Melhor campanha: \[CBO\] Escala, com R\$\s900,00 de lucro/);
  assert.match(e.text, /Campanha que mais perdeu: \[ABO\] Teste, com R\$\s140,00 de prejuízo/);
  assert.match(e.text, /Hoje: 2 anúncios para pausar e 1 campanha para escalar\./);
  assert.match(e.text, /Ver o que fazer hoje: https:\/\/clickify\.acaoeduca\.com\/hoje/);
  assert.match(e.text, /Para parar de receber este resumo: https:\/\/clickify\.acaoeduca\.com\/configuracoes/);
});

test("prejuízo e piloto ligado", () => {
  const e = buildSummary({ ...base, profit: -5000, avgProfit: null, pilot: { mode: "live", pauses: 2, pausedSpend: 14000, scales: 1 } });
  assert.match(e.subject, /prejuízo de R\$\s50,00/);
  assert.match(e.text, /O piloto automático pausou 2 anúncios que gastaram R\$\s140,00 sem dar lucro e subiu o orçamento de 1 campanha ou conjunto\./);
  assert.doesNotMatch(e.text, /média dos 7 dias/);
  const e2 = buildSummary({ ...base, profit: -67723, avgProfit: -66185 });
  assert.match(e2.text, /R\$\s15,38 pior que a média dos 7 dias anteriores \(prejuízo de R\$\s661,85 por dia\)\./);
});

test("dia parado e alerta de rastreio", () => {
  const e = buildSummary({ ...base, revenue: 0, spend: 0, sales: 0, profit: 0, best: null, worst: null,
    pending: { pauses: 0, scales: 0 }, alert: "Vendas chegando sem origem." });
  assert.equal(e.subject, "Ontem foi um dia parado · Clickify");
  assert.match(e.text, /⚠ Vendas chegando sem origem\./);
  assert.match(e.text, /Nenhum gasto com anúncios e nenhuma venda ontem/);
  assert.equal(hasActivity({ revenue: 0, spend: 0, sales: 0 }), false);
});

test("nomes de campanha vão escapados no HTML", () => {
  const e = buildSummary({ ...base, best: { name: "<script>x</script>", profit: 1000 } });
  assert.doesNotMatch(e.html, /<script>/);
  assert.match(e.html, /&#60;script&#62;/);
});
