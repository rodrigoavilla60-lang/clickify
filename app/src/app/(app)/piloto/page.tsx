import Link from "next/link";
import { Bot, Play } from "lucide-react";
import { requireWorkspace } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { getAutopilot, listActions, type ActionRow } from "@/lib/autopilot-run";
import { money } from "@/lib/format";
import { ButtonLink, Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { DecisionButton, SubmitButton } from "@/components/client";
import { PilotForm } from "./pilot-form";
import { runPilotNow, saveSkips, undoPilotAction } from "./actions";

export const metadata = { title: "Piloto automático" };

const LEVEL = { campaign: "campanha", adset: "conjunto", ad: "anúncio" } as const;
const MODE_LABEL = { off: "Desligado", dry_run: "Ensaio", live: "Ligado" } as const;
const DRY_RUN_DAYS = 3;

function when(d: Date, tz: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: tz, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
}

export default async function Piloto() {
  const { ws } = await requireWorkspace();
  const setup = await one<{ accounts: number; hooks: number }>(
    `select (select count(*) from ad_accounts where workspace_id = $1 and enabled)::int as accounts,
            (select count(*) from webhooks where workspace_id = $1)::int as hooks`,
    [ws.id],
  );
  if (!setup?.accounts || !setup.hooks) {
    return (
      <>
        <PageHeader title="Piloto automático" subtitle="O Clickify pausa e escala os seus anúncios sozinho, com limites." />
        <Card>
          <EmptyState icon={<Bot className="size-8" />} title="Primeiro, ligue os dados" action={<ButtonLink href="/onboarding">Terminar a configuração</ButtonLink>}>
            O piloto decide pelo lucro real: precisa ver o gasto (conta de anúncio ligada) e as vendas (checkout ligado).
          </EmptyState>
        </Card>
      </>
    );
  }

  const s = await getAutopilot(ws.id);
  const actions = await listActions(ws.id);
  const campaigns = await query<{ external_id: string; name: string; status: string; autopilot_skip: boolean }>(
    `select external_id, name, status, autopilot_skip from ad_objects
     where workspace_id = $1 and level = 'campaign' and status in ('ACTIVE','PAUSED') order by status, name`,
    [ws.id],
  );

  // Balanço do ensaio: o que o piloto teria feito desde que o ensaio começou.
  const dry = s.mode === "dry_run" && s.dryRunStartedAt
    ? await one<{ pauses: number; spent: string; scales: number }>(
      `select count(*) filter (where kind = 'pause')::int as pauses,
              coalesce(sum(impact_cents) filter (where kind = 'pause'), 0) as spent,
              count(*) filter (where kind = 'scale')::int as scales
       from autopilot_actions where workspace_id = $1 and mode = 'dry_run' and result = 'simulated' and created_at >= $2`,
      [ws.id, s.dryRunStartedAt],
    )
    : null;
  const dryDays = s.dryRunStartedAt ? Math.floor((Date.now() - new Date(s.dryRunStartedAt).getTime()) / 864e5) : 0;

  return (
    <>
      <PageHeader title="Piloto automático" subtitle="O Clickify pausa o que queima dinheiro e escala o que dá lucro, sozinho e com limites."
        actions={s.mode !== "off" ? (
          <form action={runPilotNow}><SubmitButton variant="secondary"><Play aria-hidden className="size-4" /> Rodar agora</SubmitButton></form>
        ) : undefined} />

      <p className="mb-4 text-sm text-muted">
        Situação: <strong className={s.mode === "live" ? "text-success" : "text-text"}>{MODE_LABEL[s.mode]}</strong>
        {s.lastRunAt && <> · última rodada em {when(new Date(s.lastRunAt), ws.timezone)}: {s.lastRunNote}</>}
        {s.mode !== "off" && !s.lastRunAt && <> · a primeira rodada acontece em até 10 minutos (das 8h às 22h)</>}
      </p>

      {s.lastRunNote?.startsWith("Parado") && <Notice tone="warning">{s.lastRunNote.replace(/\.$/, "")}. Assim que isso se resolver, o piloto volta a agir sozinho.</Notice>}

      {dry && (
        <Notice tone={dryDays >= DRY_RUN_DAYS ? "success" : "info"}>
          {dry.pauses + dry.scales === 0
            ? <>Ensaio rodando há {dryDays === 0 ? "menos de um dia" : `${dryDays} ${dryDays === 1 ? "dia" : "dias"}`}. Até agora o piloto não teria feito nada.</>
            : <>Ensaio há {dryDays === 0 ? "menos de um dia" : `${dryDays} ${dryDays === 1 ? "dia" : "dias"}`}: o piloto teria pausado {dry.pauses} {dry.pauses === 1 ? "anúncio" : "anúncios"}
              {dry.pauses > 0 && <> que gastaram {money(Number(dry.spent))} sem dar lucro</>} e escalado {dry.scales} {dry.scales === 1 ? "campanha ou conjunto" : "campanhas ou conjuntos"}.</>}
          {dryDays >= DRY_RUN_DAYS
            ? " Se o histórico abaixo faz sentido, dá para ligar de verdade."
            : ` Confira o histórico abaixo; recomendamos ${DRY_RUN_DAYS} dias de ensaio antes de ligar.`}
        </Notice>
      )}

      <Card className="mb-6">
        <PilotForm s={{
          mode: s.mode, rulePauseNoSale: s.rulePauseNoSale, rulePauseLoss: s.rulePauseLoss, ruleScale: s.ruleScale,
          maxBudget: (s.maxBudgetCents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }),
          maxActions: s.maxActionsPerDay,
        }} />
      </Card>

      <Card className="mb-6">
        <h2 className="text-sm font-semibold">Não mexer</h2>
        <p className="mt-1 text-sm text-muted">Campanhas marcadas ficam fora do piloto, com tudo o que está dentro delas.</p>
        {campaigns.length === 0 ? <p className="mt-3 text-sm text-muted">Nenhuma campanha encontrada ainda.</p> : (
          <form action={saveSkips} className="mt-3">
            <ul className="grid gap-1 text-sm md:grid-cols-2">
              {campaigns.map((c) => (
                <li key={c.external_id}>
                  <label className="flex gap-2">
                    <input type="checkbox" name="skip" value={c.external_id} defaultChecked={c.autopilot_skip} className="mt-0.5" />
                    <span className="min-w-0 break-words"><span className="sensitive">{c.name}</span>{c.status === "PAUSED" && <span className="text-muted"> (pausada)</span>}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-3"><SubmitButton variant="secondary">Salvar lista</SubmitButton></div>
          </form>
        )}
      </Card>

      <Card>
        <h2 className="text-sm font-semibold">Histórico</h2>
        {actions.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nada ainda. Cada ação do piloto (ou do ensaio) aparece aqui, com o motivo.</p>
        ) : (
          <ol aria-label="Histórico do piloto" className="mt-3 divide-y divide-border">
            {actions.map((a) => <ActionItem key={a.id} a={a} tz={ws.timezone} />)}
          </ol>
        )}
      </Card>

      <p className="mt-6 text-sm text-muted">
        As regras são as mesmas da tela <Link href="/hoje" className="underline">Hoje</Link>: o piloto só faz o que ela sugeriria.
      </p>
    </>
  );
}

function ActionItem({ a, tz }: { a: ActionRow; tz: string }) {
  const what = a.kind === "pause"
    ? `Pausar ${LEVEL[a.level]}`
    : `Escalar ${LEVEL[a.level]}: ${money(Number(a.budget_before_cents))} → ${money(Number(a.budget_after_cents))}/dia`;
  const tag = {
    simulated: { label: "Ensaio", cls: "text-muted" },
    done: { label: "Feito", cls: "text-success" },
    failed: { label: "Erro", cls: "text-danger" },
    undone: { label: "Desfeito", cls: "text-muted" },
  }[a.result];
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className={`mr-2 inline-block rounded-sm bg-surface-2 px-2 py-0.5 text-xs font-medium ${tag.cls}`}>{tag.label}</span>
          <strong>{what}</strong>: <span className="sensitive break-words">{a.name}</span>
        </p>
        <p className="mt-0.5 text-sm text-muted">{when(new Date(a.created_at), tz)} · {a.reason}{a.error && <> · {a.error}</>}</p>
      </div>
      {a.result === "done" && (
        <div className="shrink-0">
          <DecisionButton id={a.id} label="Desfazer" question={a.kind === "pause" ? `Reativar "${a.name}" no Meta?` : `Voltar o orçamento de "${a.name}" para ${money(Number(a.budget_before_cents))} por dia?`}
            detail="O piloto não vai repetir essa ação nos próximos 7 dias."
            action={undoPilotAction.bind(null, a.id)} />
        </div>
      )}
    </li>
  );
}
