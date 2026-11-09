import { ExternalLink, Trash2 } from "lucide-react";
import { requireWorkspace } from "@/lib/auth";
import { query } from "@/lib/db";
import { todayIn } from "@/lib/period";
import { daysRunning, keywordUrl, NICHES, pageUrl } from "@/lib/spy";
import { buttonClass, Card, PageHeader } from "@/components/ui";
import { CompetitorForm, RefForm, SpySearch } from "./forms";
import { removeCompetitor, removeRef } from "./actions";

export const metadata = { title: "Espiar anúncios" };

const FORMAT = { video: "Vídeo", image: "Imagem", carousel: "Carrossel" } as const;

export default async function Espiar({ searchParams }: { searchParams: Promise<{ nicho?: string }> }) {
  const { ws } = await requireWorkspace();
  const sp = await searchParams;
  const competitors = await query<{ id: string; name: string; page_id: string | null; query: string | null }>(
    "select id, name, page_id, query from spy_competitors where workspace_id = $1 order by name", [ws.id],
  );
  const refs = await query<{ id: string; url: string; title: string; niche: string | null; format: keyof typeof FORMAT | null; started_on: string | null; notes: string | null }>(
    `select id, url, title, niche, format, to_char(started_on, 'YYYY-MM-DD') as started_on, notes from spy_refs
     where workspace_id = $1 and ($2::text is null or niche = $2)
     order by started_on asc nulls last, created_at desc`,
    [ws.id, sp.nicho || null],
  );
  const usedNiches = (await query<{ niche: string }>(
    "select distinct niche from spy_refs where workspace_id = $1 and niche is not null order by niche", [ws.id],
  )).map((r) => r.niche);
  const today = todayIn(ws.timezone);

  return (
    <>
      <PageHeader title="Espiar anúncios" subtitle="Veja o que está rodando no seu nicho, acompanhe concorrentes e guarde os anúncios que valem estudar." />
      <p className="mb-4 text-sm text-muted">
        As buscas abrem a Biblioteca de Anúncios do Meta, a página pública e oficial, já filtrada, numa aba nova. Dica: anúncio ativo há muito tempo costuma ser anúncio que dá lucro.
      </p>

      <Card className="mb-6"><SpySearch /></Card>

      <Card className="mb-6">
        <h2 className="text-sm font-semibold">Concorrentes</h2>
        <p className="mb-3 text-sm text-muted">Salve quem você quer acompanhar. Um clique abre todos os anúncios ativos deles.</p>
        {competitors.length > 0 && (
          <ul aria-label="Concorrentes salvos" className="mb-4 divide-y divide-border rounded-md border border-border">
            {competitors.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium"><span className="sensitive">{c.name}</span></span>
                <span className="text-xs text-muted">{c.page_id ? "página do Facebook" : "busca pelo nome"}</span>
                <a href={c.page_id ? pageUrl(c.page_id) : keywordUrl(c.query ?? c.name)} target="_blank" rel="noopener noreferrer"
                  className={buttonClass("secondary", "sm")}>Ver anúncios <ExternalLink aria-hidden className="size-3.5" /></a>
                <form action={removeCompetitor}>
                  <input type="hidden" name="id" value={c.id} />
                  <button type="submit" aria-label={`Remover ${c.name}`} className="rounded-sm p-1.5 text-muted hover:text-danger"><Trash2 aria-hidden className="size-4" /></button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <CompetitorForm />
      </Card>

      <Card>
        <h2 className="text-sm font-semibold">Referências</h2>
        <p className="mb-3 text-sm text-muted">Anúncios que você guardou para estudar. Os que estão há mais tempo no ar aparecem primeiro.</p>
        {usedNiches.length > 0 && (
          <nav aria-label="Filtrar por nicho" className="mb-3 flex flex-wrap gap-1.5 text-xs">
            <a href="/espiar" className={`rounded-sm px-2 py-1 ${!sp.nicho ? "bg-brand-petrol text-white" : "bg-surface-2"}`}>Todos</a>
            {usedNiches.map((n) => (
              <a key={n} href={`/espiar?nicho=${encodeURIComponent(n)}`} className={`rounded-sm px-2 py-1 ${sp.nicho === n ? "bg-brand-petrol text-white" : "bg-surface-2"}`}>{n}</a>
            ))}
          </nav>
        )}
        {refs.length === 0 ? (
          <p className="mb-4 text-sm text-muted">{sp.nicho ? "Nenhuma referência nesse nicho." : "Nenhuma referência guardada ainda."}</p>
        ) : (
          <ul aria-label="Referências guardadas" className="mb-6 grid gap-3 md:grid-cols-2">
            {refs.map((r) => {
              const days = daysRunning(r.started_on, today);
              return (
                <li key={r.id} className="rounded-md border border-border p-3">
                  <div className="flex items-start gap-2">
                    <p className="min-w-0 flex-1 break-words text-sm font-semibold"><span className="sensitive">{r.title}</span></p>
                    {days !== null && (
                      <span className={`shrink-0 rounded-sm px-2 py-0.5 text-xs font-medium ${days >= 30 ? "bg-brand-coral-soft text-warning" : "bg-surface-2 text-muted"}`}>
                        {days === 0 ? "no ar desde hoje" : `${days} ${days === 1 ? "dia" : "dias"} no ar`}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">{[r.niche, r.format && FORMAT[r.format]].filter(Boolean).join(" · ") || "Sem nicho"}</p>
                  {r.notes && <p className="mt-2 whitespace-pre-line text-sm">{r.notes}</p>}
                  <div className="mt-3 flex items-center gap-2">
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>Abrir anúncio <ExternalLink aria-hidden className="size-3.5" /></a>
                    <form action={removeRef}>
                      <input type="hidden" name="id" value={r.id} />
                      <button type="submit" aria-label={`Apagar ${r.title}`} className="rounded-sm p-1.5 text-muted hover:text-danger"><Trash2 aria-hidden className="size-4" /></button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <h3 className="mb-2 text-sm font-semibold">Guardar um anúncio</h3>
        <RefForm niches={[...new Set([...usedNiches, ...NICHES.map((n) => n.name)])]} />
      </Card>
    </>
  );
}
