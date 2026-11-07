import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_AUTOPILOT, inWindow, plan, type AutopilotSettings, type PastAction, type PlanInput } from "../src/lib/autopilot.ts";
import type { Decision } from "../src/lib/decisions.ts";

const now = new Date("2026-11-07T15:00:00Z");
const dayStart = new Date("2026-11-07T03:00:00Z");

const pause = (id: string, cause: "no_sale" | "loss" = "no_sale"): Decision => ({
  kind: "pause", id, name: `Anúncio ${id}`, level: "ad", title: "Pausar anúncio", reason: "Gastou demais.", impact: 10000, cause,
});
const scale = (id: string, budget: number, newBudget: number): Decision => ({
  kind: "scale", id, name: `Campanha ${id}`, level: "campaign", title: "Escalar campanha", reason: "Dá lucro.", impact: 5000,
  budget, newBudget, cause: "profit",
});

const input = (o: Omit<Partial<PlanInput>, "settings"> & { settings?: Partial<AutopilotSettings> } = {}): PlanInput => ({
  decisions: [], past: [], skipped: new Set(), blocked: null, now, dayStart, ...o,
  settings: { ...DEFAULT_AUTOPILOT, mode: "live", ...o.settings },
});

test("desligado não faz nada", () => {
  const p = plan(input({ decisions: [pause("a")], settings: { mode: "off" } }));
  assert.equal(p.run.length, 0);
});

test("rastreio ou sincronização com problema bloqueia tudo", () => {
  const p = plan(input({ decisions: [pause("a"), scale("c", 10000, 12000)], blocked: "Vendas não estão chegando" }));
  assert.equal(p.run.length, 0);
  assert.equal(p.blocked, "Vendas não estão chegando");
});

test("respeita cada regra desligada", () => {
  const d = [pause("a", "no_sale"), pause("b", "loss"), scale("c", 10000, 12000)];
  assert.deepEqual(plan(input({ decisions: d, settings: { rulePauseNoSale: false } })).run.map((r) => r.decision.id), ["b", "c"]);
  assert.deepEqual(plan(input({ decisions: d, settings: { rulePauseLoss: false } })).run.map((r) => r.decision.id), ["a", "c"]);
  assert.deepEqual(plan(input({ decisions: d, settings: { ruleScale: false } })).run.map((r) => r.decision.id), ["a", "b"]);
});

test("não mexe em campanha marcada", () => {
  const p = plan(input({ decisions: [pause("a"), pause("b")], skipped: new Set(["a"]) }));
  assert.deepEqual(p.run.map((r) => r.decision.id), ["b"]);
  assert.match(p.held[0].why, /não mexer/);
});

test("teto de orçamento: corta a subida e não passa dele", () => {
  const capped = plan(input({ decisions: [scale("c", 28000, 33600)], settings: { maxBudgetCents: 30000 } }));
  assert.equal(capped.run[0].newBudget, 30000);
  assert.match(capped.run[0].reason, /Limitado ao teto de R\$\s300,00\/dia/);
  const atCap = plan(input({ decisions: [scale("c", 30000, 36000)], settings: { maxBudgetCents: 30000 } }));
  assert.equal(atCap.run.length, 0);
  assert.match(atCap.held[0].why, /teto/);
});

test("limite de ações por dia conta o que já foi feito hoje", () => {
  const past: PastAction[] = [
    { externalId: "x", kind: "pause", mode: "live", createdAt: new Date("2026-11-07T12:00:00Z"), counted: true },
    { externalId: "y", kind: "pause", mode: "live", createdAt: new Date("2026-11-06T12:00:00Z"), counted: true }, // ontem
    { externalId: "z", kind: "pause", mode: "live", createdAt: new Date("2026-11-07T13:00:00Z"), counted: false }, // falhou
  ];
  const p = plan(input({ decisions: [pause("a"), pause("b"), pause("c")], past, settings: { maxActionsPerDay: 2 } }));
  assert.deepEqual(p.run.map((r) => r.decision.id), ["a"]);
  assert.match(p.held[0].why, /Limite de 2 ações por dia/);
});

test("não escala a mesma campanha de novo em menos de 3 dias", () => {
  const past: PastAction[] = [{ externalId: "c", kind: "scale", mode: "live", createdAt: new Date("2026-11-05T15:00:00Z"), counted: true }];
  assert.equal(plan(input({ decisions: [scale("c", 12000, 14400)], past })).run.length, 0);
  const old: PastAction[] = [{ externalId: "c", kind: "scale", mode: "live", createdAt: new Date("2026-11-04T14:00:00Z"), counted: true }];
  assert.equal(plan(input({ decisions: [scale("c", 12000, 14400)], past: old })).run.length, 1);
});

test("ensaio não repete a mesma pausa a cada rodada e não conta ações reais", () => {
  const past: PastAction[] = [
    { externalId: "a", kind: "pause", mode: "dry_run", createdAt: new Date("2026-11-07T09:00:00Z"), counted: true },
    { externalId: "b", kind: "pause", mode: "live", createdAt: new Date("2026-11-07T09:00:00Z"), counted: true },
  ];
  const p = plan(input({ decisions: [pause("a"), pause("b")], past, settings: { mode: "dry_run", maxActionsPerDay: 1 } }));
  assert.deepEqual(p.run.map((r) => r.decision.id), []); // "a" já registrado; o limite de 1 já foi usado no ensaio
  const p2 = plan(input({ decisions: [pause("b")], past, settings: { mode: "dry_run", maxActionsPerDay: 5 } }));
  assert.deepEqual(p2.run.map((r) => r.decision.id), ["b"]);
});

test("não repete o que você desfez", () => {
  const past: PastAction[] = [{ externalId: "a", kind: "pause", mode: "live", createdAt: new Date("2026-11-03T15:00:00Z"), counted: false, undone: true }];
  const p = plan(input({ decisions: [pause("a")], past }));
  assert.equal(p.run.length, 0);
  assert.match(p.held[0].why, /desfez/);
  const old: PastAction[] = [{ ...past[0], createdAt: new Date("2026-10-30T15:00:00Z") }];
  assert.equal(plan(input({ decisions: [pause("a")], past: old })).run.length, 1);
});

test("age só entre 8h e 22h", () => {
  assert.equal(inWindow(7), false);
  assert.equal(inWindow(8), true);
  assert.equal(inWindow(21), true);
  assert.equal(inWindow(22), false);
});
