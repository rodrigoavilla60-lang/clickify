"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/client";
import { buttonClass } from "@/components/ui";
import { sendSummaryNow, setDailySummary, type SummaryState } from "./summary-actions";

export function SummaryCard({ on }: { on: boolean }) {
  const [state, send, pending] = useActionState<SummaryState>(sendSummaryNow, {});
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold">Resumo diário por e-mail</h2>
      <p className="text-sm text-muted">
        Todo dia às 8h: vendas, gasto e lucro de ontem, a melhor e a pior campanha, o que o piloto fez e o que fazer hoje.
        Dias sem nenhum gasto nem venda não geram e-mail.
      </p>
      <p className="text-sm">Situação: <strong className={on ? "text-success" : "text-muted"}>{on ? "Ligado" : "Desligado"}</strong></p>
      <div className="flex flex-wrap items-center gap-2">
        <form action={setDailySummary}>
          <input type="hidden" name="on" value={String(!on)} />
          <SubmitButton variant="secondary">{on ? "Desligar o resumo" : "Ligar o resumo"}</SubmitButton>
        </form>
        <form action={send}>
          <button type="submit" disabled={pending} className={buttonClass("ghost", "md")}>{pending ? "Enviando..." : "Enviar um agora"}</button>
        </form>
      </div>
      {state.ok && <p role="status" className="text-sm text-success">{state.ok}</p>}
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </div>
  );
}
