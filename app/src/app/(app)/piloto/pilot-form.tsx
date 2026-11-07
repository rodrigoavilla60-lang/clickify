"use client";

import { startTransition, useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { buttonClass, FieldError, Input, Label } from "@/components/ui";
import { savePilot, type PilotState } from "./actions";

type Mode = "off" | "dry_run" | "live";

const OPTIONS: { value: Mode; label: string; text: string }[] = [
  { value: "off", label: "Desligado", text: "Nada acontece sozinho. As sugestões continuam na tela Hoje." },
  { value: "dry_run", label: "Ensaio", text: "Analisa a cada 3 horas e registra o que faria, sem mexer no Meta. Bom para conferir antes de ligar." },
  { value: "live", label: "Ligado", text: "Pausa e escala sozinho, a cada 3 horas entre 8h e 22h, dentro dos limites abaixo." },
];

export function PilotForm({ s }: {
  s: { mode: Mode; rulePauseNoSale: boolean; rulePauseLoss: boolean; ruleScale: boolean; maxBudget: string; maxActions: number };
}) {
  const [state, action, pending] = useActionState<PilotState, FormData>(savePilot, {});
  const [mode, setMode] = useState<Mode>(s.mode);
  return (
    // Sem `action={...}` no form: o React limparia os campos a cada envio, e um erro (ex.: faltou
    // marcar o "entendi") faria a pessoa perder o que escolheu.
    <form className="space-y-6" noValidate onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => action(data));
    }}>
      <fieldset>
        <legend className="text-sm font-semibold">Como o piloto funciona</legend>
        <div className="mt-2 grid gap-2 md:grid-cols-3">
          {OPTIONS.map((o) => (
            <label key={o.value} className={`flex cursor-pointer gap-3 rounded-md border p-3 text-sm ${mode === o.value ? "border-brand-petrol bg-surface-2" : "border-border"}`}>
              <input type="radio" name="mode" value={o.value} checked={mode === o.value} onChange={() => setMode(o.value)} className="mt-1" />
              <span><span className="font-semibold">{o.label}</span><span className="mt-0.5 block text-muted">{o.text}</span></span>
            </label>
          ))}
        </div>
        {mode === "live" && s.mode !== "live" && (
          <label className="mt-3 flex gap-2 rounded-md border border-border bg-surface-2 p-3 text-sm">
            <input type="checkbox" name="confirm_live" className="mt-0.5" />
            <span>Entendi que o Clickify vai <strong>pausar anúncios e mudar orçamentos no Meta sozinho</strong>, seguindo as regras e
              limites abaixo, e que cada ação fica no histórico com o botão de desfazer.</span>
          </label>
        )}
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">Regras</legend>
        <div className="mt-2 space-y-2 text-sm">
          <label className="flex gap-2"><input type="checkbox" name="rule_pause_no_sale" defaultChecked={s.rulePauseNoSale} className="mt-0.5" />
            <span><strong>Pausar anúncio que gastou sem vender</strong>: passou do lucro que uma venda costuma deixar (nunca menos de R$ 50) nos últimos 3 dias.</span></label>
          <label className="flex gap-2"><input type="checkbox" name="rule_pause_loss" defaultChecked={s.rulePauseLoss} className="mt-0.5" />
            <span><strong>Pausar anúncio que vende com prejuízo</strong>, já descontados impostos, taxas e custo dos produtos.</span></label>
          <label className="flex gap-2"><input type="checkbox" name="rule_scale" defaultChecked={s.ruleScale} className="mt-0.5" />
            <span><strong>Escalar o que dá lucro</strong>: sobe o orçamento em 20% com 2 vendas ou mais e margem de 20% ou mais. No máximo uma vez a cada 3 dias.</span></label>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">Limites de segurança</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="max_budget">Teto de orçamento por dia (R$)</Label>
            <Input id="max_budget" name="max_budget" inputMode="decimal" defaultValue={s.maxBudget} aria-describedby="max_budget_help" />
            <p id="max_budget_help" className="mt-1 text-xs text-muted">O piloto nunca sobe uma campanha ou conjunto acima disso.</p>
          </div>
          <div>
            <Label htmlFor="max_actions">Máximo de ações por dia</Label>
            <Input id="max_actions" name="max_actions" type="number" min={1} max={50} defaultValue={s.maxActions} />
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">
          O piloto também para sozinho se as vendas pararem de chegar do checkout, se muitas vendas chegarem sem origem ou se
          não conseguir atualizar os dados do Meta: com rastreio quebrado, ele pausaria o que está vendendo.
        </p>
      </fieldset>

      <FieldError id="pilot-err">{state.error}</FieldError>
      {state.ok && <p role="status" className="text-sm text-success">{state.ok}</p>}
      <button type="submit" disabled={pending} aria-busy={pending} className={buttonClass("primary", "md")}>
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Salvar
      </button>
    </form>
  );
}
