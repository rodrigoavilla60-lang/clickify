// Piloto automático: escolhe, entre as decisões da tela Hoje, o que pode ser feito sozinho agora.
// Função pura (sem banco nem Meta), testada em tests/autopilot.test.ts. As travas moram aqui:
// regras ligadas, "não mexer", teto de orçamento, limite por dia, intervalo entre escaladas e
// parada total quando o rastreio ou a sincronização não são confiáveis.

import type { Decision } from "./decisions.ts";

export type AutopilotMode = "off" | "dry_run" | "live";

export interface AutopilotSettings {
  mode: AutopilotMode;
  rulePauseNoSale: boolean;
  rulePauseLoss: boolean;
  ruleScale: boolean;
  maxBudgetCents: number; // o piloto nunca sobe um orçamento acima disto
  maxActionsPerDay: number;
}

export const DEFAULT_AUTOPILOT: AutopilotSettings = {
  mode: "off", rulePauseNoSale: true, rulePauseLoss: true, ruleScale: true, maxBudgetCents: 30000, maxActionsPerDay: 5,
};

// Ações já registradas (reais ou de ensaio), para contar o limite do dia e respeitar intervalos.
export interface PastAction {
  externalId: string;
  kind: "pause" | "scale";
  mode: "dry_run" | "live";
  createdAt: Date;
  counted: boolean; // feita ou simulada (falhas e desfeitas não contam para o limite)
  undone?: boolean; // você desfez: o piloto não repete a mesma ação por UNDO_RESPECT_DAYS
}

export interface PlanInput {
  decisions: Decision[]; // só "pause" e "scale"; já ordenadas por prioridade
  settings: AutopilotSettings;
  past: PastAction[];
  skipped: Set<string>; // external_id de tudo que está numa campanha marcada "não mexer"
  blocked: string | null; // motivo para não agir em nada (rastreio, sincronização)
  now: Date;
  dayStart: Date; // início do dia no fuso da operação
}

export interface Planned {
  decision: Decision;
  newBudget?: number; // já com o teto aplicado
  reason: string;
}

export interface Plan {
  run: Planned[];
  held: { decision: Decision; why: string }[];
  blocked: string | null;
}

export const SCALE_COOLDOWN_DAYS = 3;
export const UNDO_RESPECT_DAYS = 7;
const DAY = 864e5;

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function plan(input: PlanInput): Plan {
  const { decisions, settings: s, past, skipped, blocked, now, dayStart } = input;
  const out: Plan = { run: [], held: [], blocked: null };
  if (s.mode === "off") return out;
  if (blocked) return { ...out, blocked };

  const mode = s.mode === "live" ? "live" : "dry_run";
  const mine = past.filter((p) => p.mode === mode && p.counted);
  let slots = Math.max(0, s.maxActionsPerDay - mine.filter((p) => p.createdAt >= dayStart).length);

  for (const d of decisions) {
    const hold = (why: string) => out.held.push({ decision: d, why });
    if (d.kind !== "pause" && d.kind !== "scale") continue;
    if (d.kind === "pause" && d.cause === "no_sale" && !s.rulePauseNoSale) { hold("Regra desligada"); continue; }
    if (d.kind === "pause" && d.cause === "loss" && !s.rulePauseLoss) { hold("Regra desligada"); continue; }
    if (d.kind === "scale" && !s.ruleScale) { hold("Regra desligada"); continue; }
    if (skipped.has(d.id)) { hold("Campanha marcada como \"não mexer\""); continue; }
    if (past.some((p) => p.undone && p.kind === d.kind && p.externalId === d.id && now.getTime() - p.createdAt.getTime() < UNDO_RESPECT_DAYS * DAY)) {
      hold("Você desfez essa ação há pouco; o piloto não repete"); continue;
    }

    let newBudget: number | undefined;
    let reason = d.reason;
    if (d.kind === "scale") {
      const current = d.budget ?? 0;
      if (!d.newBudget || current >= s.maxBudgetCents) { hold(`Orçamento já está no teto de ${brl(s.maxBudgetCents)}/dia`); continue; }
      const recent = mine.some((p) => p.kind === "scale" && p.externalId === d.id && now.getTime() - p.createdAt.getTime() < SCALE_COOLDOWN_DAYS * DAY);
      if (recent) { hold(`Já foi escalado nos últimos ${SCALE_COOLDOWN_DAYS} dias`); continue; }
      newBudget = Math.min(d.newBudget, s.maxBudgetCents);
      if (newBudget <= current) { hold(`Orçamento já está no teto de ${brl(s.maxBudgetCents)}/dia`); continue; }
      if (newBudget < d.newBudget) reason = `${d.reason} Limitado ao teto de ${brl(s.maxBudgetCents)}/dia.`;
    } else if (mode === "dry_run") {
      // No ensaio nada é pausado de verdade: sem isto, o mesmo anúncio "seria pausado" a cada rodada.
      const recent = mine.some((p) => p.kind === "pause" && p.externalId === d.id && now.getTime() - p.createdAt.getTime() < DAY);
      if (recent) { hold("Já registrado no ensaio nas últimas 24 horas"); continue; }
    }

    if (slots === 0) { hold(`Limite de ${s.maxActionsPerDay} ações por dia atingido`); continue; }
    slots--;
    out.run.push({ decision: d, newBudget, reason });
  }
  return out;
}

// Janela em que o piloto age: de 8h a 22h no fuso da operação.
export function inWindow(hour: number): boolean {
  return hour >= 8 && hour < 22;
}

export const RUN_EVERY_MS = 3 * 60 * 60e3;
