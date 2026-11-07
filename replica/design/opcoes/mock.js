// Protótipo do Resumo em três direções. Dados de EXEMPLO: nada aqui vem de conta real.
// Os totais saem das linhas, nunca digitados à parte.
const RATES = { produto: 0.32, imposto: 0.06, taxas: 0.05 };
const CAMPS = [
  { n: "Kit Conforto · Escala", s: 184000, v: 96, r: 1900800 },
  { n: "Kit Conforto · Remarketing", s: 52000, v: 41, r: 811800 },
  { n: "Frete grátis · Teste A", s: 69000, v: 22, r: 435600 },
  { n: "Oferta relâmpago · Teste B", s: 61200, v: 4, r: 79200 },
];
const NO_SOURCE = { v: 9, r: 178200 };
const keep = 1 - RATES.produto - RATES.imposto - RATES.taxas;
CAMPS.forEach((c) => (c.l = Math.round(c.r * keep) - c.s));
const sum = (a, k) => a.reduce((t, x) => t + x[k], 0);
const REV = sum(CAMPS, "r") + NO_SOURCE.r;
const SPEND = sum(CAMPS, "s");
const SALES = sum(CAMPS, "v") + NO_SOURCE.v;
const PARTS = [
  { k: "Produto", a: Math.round(REV * RATES.produto), c: "--p1" },
  { k: "Anúncios", a: SPEND, c: "--p2" },
  { k: "Imposto", a: Math.round(REV * RATES.imposto), c: "--p3" },
  { k: "Taxas", a: Math.round(REV * RATES.taxas), c: "--p4" },
];
const PROFIT = REV - sum(PARTS, "a");
const DAYS = [["31/10", 198000], ["01/11", 231500], ["02/11", -42000], ["03/11", 264000], ["04/11", 289000], ["05/11", 305000]];
DAYS.push(["06/11", PROFIT - DAYS.reduce((t, d) => t + d[1], 0)]);
const FUNNEL = [["Cliques", 18420], ["Visitas", 13980], ["Checkouts", 1160], ["Vendas", SALES]];
console.assert(PROFIT === sum(CAMPS, "l") + Math.round(NO_SOURCE.r * keep), "lucro das campanhas não fecha");
console.assert(DAYS.reduce((t, d) => t + d[1], 0) === PROFIT, "lucro por dia não fecha");

const brl = (c) => (c < 0 ? "−" : "") + "R$ " + (Math.abs(c) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n = (v) => v.toLocaleString("pt-BR");
const pct = (v, d = 1) => (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";
const worst = [...CAMPS].sort((a, b) => a.l - b.l)[0];

const ICON = {
  Hoje: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  Resumo: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-8"/>',
  Campanhas: '<path d="M3 11l18-6v14L3 13z"/><path d="M8 14v5h3v-4"/>',
  Vendas: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
  Custos: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 12h6M9 16h3"/>',
  Conexões: '<path d="M9 7V3M15 7V3M7 7h10v5a5 5 0 0 1-10 0zM12 17v4"/>',
};
const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const MARK = `<svg class="mark" viewBox="0 0 460 380" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-width="34"><path stroke="#a4e7d6" d="M60 58C170 58 190 92 240 142S320 193 385 193"/><path stroke="#a4e7d6" d="M60 322C170 322 190 288 240 238S320 193 385 193"/><path stroke="#1ab796" d="M60 190H385"/></g><circle fill="#a4e7d6" cx="60" cy="58" r="52"/><circle fill="#a4e7d6" cx="60" cy="322" r="52"/><circle fill="#1ab796" cx="60" cy="190" r="52"/><circle fill="#1ab796" cx="385" cy="190" r="62"/></svg>`;
const NAV = Object.keys(ICON);

const nav = (labels) => `<nav aria-label="Principal">${NAV.map((k) => `<a href="#" class="${k === "Resumo" ? "on" : ""}" ${k === "Resumo" ? 'aria-current="page"' : ""} aria-label="${k}">${icon(k)}${labels ? `<span>${k}</span>` : ""}</a>`).join("")}</nav>`;
const title = () => `<header class="title"><div><h1>Resumo</h1>
  <p class="finding"><b>${worst.n}</b> gastou ${brl(worst.s)} e teve prejuízo de ${brl(-worst.l)} nos últimos 7 dias.</p></div>
  <div class="acts"><button class="ghost" type="button">Últimos 7 dias</button><button class="primary" type="button">Ver decisões de hoje</button></div></header>`;

const lead = () => `<section class="card lead" aria-labelledby="t-lucro">
  <div class="headline"><div><h2 id="t-lucro">Lucro</h2><p class="big">${brl(PROFIT)}</p>
  <p class="sub">${pct(PROFIT / REV)} do faturamento, depois de produto, anúncios, imposto e taxas</p></div>
  <dl class="kpis"><div><dt>Faturamento</dt><dd>${brl(REV)}</dd></div><div><dt>Gasto</dt><dd>${brl(SPEND)}</dd></div>
  <div><dt>ROAS</dt><dd>${(REV / SPEND).toLocaleString("pt-BR", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}</dd></div><div><dt>Vendas</dt><dd>${n(SALES)}</dd></div></dl></div>
  <h3>De cada R$ 100 faturados</h3>
  <div class="split" role="img" aria-label="Divisão do faturamento">${[...PARTS.map((p) => [p.a, `var(${p.c})`]), [PROFIT, "var(--hue)"]].map(([a, c]) => `<span style="flex:${a};background:${c}"></span>`).join("")}</div>
  <ul class="legend">${PARTS.map((p) => `<li><i style="background:var(${p.c})"></i>${p.k}<b>${brl(Math.round((p.a / REV) * 10000))}</b></li>`).join("")}<li class="keep"><i style="background:var(--hue)"></i>Fica com você<b>${brl(10000 - PARTS.reduce((t, p) => t + Math.round((p.a / REV) * 10000), 0))}</b></li></ul>
</section>`;

// Circuito: as trilhas vão se fundindo de etapa em etapa, com pulsos correndo por elas.
function circuit() {
  const W = 620, H = 104, top = 4, lanes = [9, 7, 4, 2], colW = W / 4, d = 8;
  const y = (i, j) => { const k = lanes[i], gap = 11.5, h = (k - 1) * gap; return top + (H - top * 2 - h) / 2 + j * gap; };
  const paths = [];
  for (let t = 0; t < lanes[0]; t++) {
    let lane = t, p = `M0 ${y(0, lane)}`;
    for (let i = 1; i < 4; i++) {
      const next = Math.min(lanes[i] - 1, Math.floor(((lane + 0.5) * lanes[i]) / lanes[i - 1]));
      const x = colW * i, y0 = y(i - 1, lane), y1 = y(i, next), dx = Math.max(d, Math.abs(y1 - y0));
      p += ` H${x - dx / 2} L${x + dx / 2} ${y1}`;
      lane = next;
    }
    paths.push(p + ` H${W}`);
  }
  const grid = [1, 2, 3].map((i) => `<line class="grade" x1="${colW * i}" x2="${colW * i}" y1="0" y2="${H}"/>`).join("");
  const traces = paths.map((p, i) => `<path id="tr${i}" class="trace" d="${p}"/>`).join("");
  const pulses = [0, 2, 4, 6, 8].map((i, k) => `<circle class="pulse" r="3.2"><animateMotion dur="${3.4 + k * 0.5}s" begin="${-k * 0.9}s" repeatCount="indefinite"><mpath href="#tr${i}"/></animateMotion></circle>`).join("");
  const head = FUNNEL.map(([k, v], i) => `<div><span>${k}</span><b>${n(v)}</b><em>${i ? pct(v / FUNNEL[i - 1][1]) + " da etapa anterior" : "ponto de partida"}</em></div>`).join("");
  return `<section class="card circuit" aria-labelledby="t-cam"><div class="row"><h2 id="t-cam">Do clique à venda</h2><span class="note">${pct(SALES / FUNNEL[0][1], 2)} dos cliques viraram venda</span></div>
  <div class="stages">${head}</div>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Circuito do funil">${grid}${traces}${pulses}</svg></section>`;
}

const camps = () => `<section class="card camps" aria-labelledby="t-c"><div class="row"><h2 id="t-c">Campanhas</h2><a href="#">Ver todas</a></div>
<table><thead><tr><th>Campanha</th><th class="r">Gasto</th><th class="r">Vendas</th><th class="r">Lucro</th><th><span class="sr">Ação</span></th></tr></thead><tbody>
${[...CAMPS].sort((a, b) => b.l - a.l).map((c) => `<tr class="${c.l < 0 ? "bad" : ""}"><th scope="row">${c.n}<small>${brl(c.s)} · ${n(c.v)} ${c.v === 1 ? "venda" : "vendas"}</small></th><td class="r">${brl(c.s)}</td><td class="r">${n(c.v)}</td><td class="r money">${brl(c.l)}</td><td class="r act">${c.l < 0 ? '<button class="pause" type="button">Pausar</button>' : ""}</td></tr>`).join("")}
</tbody></table></section>`;

function days() {
  const W = 460, H = 170, l = 56, b = 22, t = 6, top = 400000, bot = -100000;
  const Y = (v) => t + ((top - v) / (top - bot)) * (H - t - b);
  const ticks = [400000, 200000, 0].map((v) => `<line class="${v ? "gl" : "base"}" x1="${l}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tick" x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v ? "R$ " + v / 100000 + " mil" : "R$ 0"}</text>`).join("");
  const bw = (W - l) / DAYS.length;
  const bars = DAYS.map(([d, v], i) => { const x = l + i * bw + bw * 0.2, w = bw * 0.6, y0 = Math.min(Y(v), Y(0)), h = Math.abs(Y(v) - Y(0));
    return `<rect class="${v < 0 ? "neg" : "pos"}" x="${x}" y="${y0}" width="${w}" height="${h}"><title>${d}: ${brl(v)}</title></rect><text class="tick" x="${x + w / 2}" y="${H - 5}" text-anchor="middle">${d}</text>`; }).join("");
  const bad = DAYS.findIndex((d) => d[1] < 0);
  return `<section class="card days" aria-labelledby="t-d"><div class="row"><h2 id="t-d">Lucro por dia</h2><span class="note">${DAYS[bad][0]}: ${brl(DAYS[bad][1])}, dia em que o Teste B entrou</span></div>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lucro por dia nos últimos 7 dias">${ticks}${bars}</svg></section>`;
}

const body = () => `${title()}<div class="grid">${lead()}${circuit()}${camps()}${days()}</div><p class="sample">Protótipo com dados de exemplo.</p>`;
function render(kind) {
  const root = document.getElementById("app");
  const product = `<a class="brand" href="#" aria-label="Clickify">${MARK}<span>Clickify</span></a>`;
  if (kind === "razao") root.innerHTML = `<aside>${product}<p class="ws">Minha operação</p>${nav(true)}</aside><main>${body()}</main>`;
  if (kind === "folha") root.innerHTML = `<aside>${product}<p class="ws">Minha operação</p>${nav(true)}</aside><div class="top"><div class="tabs"><a class="on" href="#">Visão geral</a><a href="#">Produtos</a><a href="#">Fontes</a><a href="#">Rastreio</a></div><span class="fresh">Atualizado às 21:40</span></div><main>${body()}</main>`;
  if (kind === "sala") root.innerHTML = `<aside>${product}${nav(false)}</aside><main>${body()}</main>`;
}
