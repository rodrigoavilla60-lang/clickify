"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { buttonClass, FieldError, Input, Label, Select } from "@/components/ui";
import { COUNTRIES, keywordUrl, NICHES, type Media } from "@/lib/spy";
import { addCompetitor, addRef, type SpyState } from "./actions";

// Envia sem deixar o React limpar o formulário: com erro, o que a pessoa digitou fica;
// com sucesso, limpa.
function useKeepForm(action: (data: FormData) => void, ok: string | undefined) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (ok) ref.current?.reset(); }, [ok]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
  return { ref, onSubmit };
}

// Busca e nichos: montam o link da Biblioteca do Meta aqui mesmo e abrem numa aba nova.
export function SpySearch() {
  const [term, setTerm] = useState("");
  const [country, setCountry] = useState("BR");
  const [media, setMedia] = useState<Media>("all");
  const url = term.trim() ? keywordUrl(term, { country, media }) : null;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_160px_auto] md:items-end">
        <div>
          <Label htmlFor="spy-term">Produto, nicho ou concorrente</Label>
          <Input id="spy-term" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Ex.: secar barriga"
            onKeyDown={(e) => { if (e.key === "Enter" && url) window.open(url, "_blank", "noopener,noreferrer"); }} />
        </div>
        <div>
          <Label htmlFor="spy-country">País</Label>
          <Select id="spy-country" value={country} onChange={(e) => setCountry(e.target.value)}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="spy-media">Formato</Label>
          <Select id="spy-media" value={media} onChange={(e) => setMedia(e.target.value as Media)}>
            <option value="all">Todos</option>
            <option value="video">Só vídeo</option>
            <option value="image">Só imagem</option>
          </Select>
        </div>
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md")}>
            <Search aria-hidden className="size-4" /> Ver anúncios ativos
          </a>
        ) : (
          <button type="button" disabled className={buttonClass("primary", "md")}><Search aria-hidden className="size-4" /> Ver anúncios ativos</button>
        )}
      </div>

      <div>
        <p className="text-sm font-semibold">Nichos prontos</p>
        <p className="mb-3 text-xs text-muted">Um clique abre os anúncios ativos com esse termo, no país e formato escolhidos acima.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {NICHES.map((n) => (
            <div key={n.name} className="rounded-md border border-border p-3">
              <p className="mb-2 text-sm font-medium">{n.name}</p>
              <ul className="flex flex-wrap gap-1.5" aria-label={`Termos de ${n.name}`}>
                {n.terms.map((t) => (
                  <li key={t}>
                    <a href={keywordUrl(t, { country, media })} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm bg-surface-2 px-2 py-1 text-xs hover:text-accent">
                      {t} <ExternalLink aria-hidden className="size-3" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CompetitorForm() {
  const [state, action, pending] = useActionState<SpyState, FormData>(addCompetitor, {});
  const form = useKeepForm(action, state.ok);
  return (
    <form ref={form.ref} onSubmit={form.onSubmit} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end" noValidate>
      <div>
        <Label htmlFor="comp-name">Nome</Label>
        <Input id="comp-name" name="name" maxLength={80} placeholder="Ex.: Marca X" />
      </div>
      <div>
        <Label htmlFor="comp-page">Página do Facebook (opcional)</Label>
        <Input id="comp-page" name="page" placeholder="ID da página ou link da Biblioteca" aria-describedby="comp-page-help" />
      </div>
      <button type="submit" disabled={pending} className={buttonClass("primary", "md")}>Salvar concorrente</button>
      <p id="comp-page-help" className="text-xs text-muted md:col-span-3">
        Na Biblioteca do Meta, abra a página do concorrente e copie o link (ele tem &quot;view_all_page_id&quot;). Sem isso, o Clickify busca pelo nome.
      </p>
      <div className="md:col-span-3">
        <FieldError id="comp-err">{state.error}</FieldError>
        {state.ok && <p role="status" className="text-sm text-success">{state.ok}</p>}
      </div>
    </form>
  );
}

export function RefForm({ niches }: { niches: string[] }) {
  const [state, action, pending] = useActionState<SpyState, FormData>(addRef, {});
  const form = useKeepForm(action, state.ok);
  return (
    <form ref={form.ref} onSubmit={form.onSubmit} className="grid gap-3 md:grid-cols-2" noValidate>
      <div className="md:col-span-2">
        <Label htmlFor="ref-url">Link do anúncio na Biblioteca</Label>
        <Input id="ref-url" name="url" placeholder="https://www.facebook.com/ads/library/?id=..." aria-describedby="ref-url-help" />
        <p id="ref-url-help" className="mt-1 text-xs text-muted">No anúncio, clique em &quot;Ver detalhes do anúncio&quot; e copie o link, ou copie só o número do ID da biblioteca.</p>
      </div>
      <div>
        <Label htmlFor="ref-title">Nome para lembrar</Label>
        <Input id="ref-title" name="title" maxLength={120} placeholder="Ex.: Marca X, VSL do chá" />
      </div>
      <div>
        <Label htmlFor="ref-niche">Nicho</Label>
        <Input id="ref-niche" name="niche" maxLength={60} list="ref-niches" placeholder="Ex.: Emagrecimento" />
        <datalist id="ref-niches">{niches.map((n) => <option key={n} value={n} />)}</datalist>
      </div>
      <div>
        <Label htmlFor="ref-format">Formato do anúncio</Label>
        <Select id="ref-format" name="format" defaultValue="">
          <option value="">Não sei</option>
          <option value="video">Vídeo</option>
          <option value="image">Imagem</option>
          <option value="carousel">Carrossel</option>
        </Select>
      </div>
      <div>
        <Label htmlFor="ref-started">No ar desde</Label>
        <Input id="ref-started" name="started_on" type="date" aria-describedby="ref-started-help" />
        <p id="ref-started-help" className="mt-1 text-xs text-muted">A biblioteca mostra &quot;Veiculação iniciada em...&quot;. Quanto mais tempo no ar, mais provável que dê lucro.</p>
      </div>
      <div className="md:col-span-2">
        <Label htmlFor="ref-notes">Anotações</Label>
        <textarea id="ref-notes" name="notes" maxLength={1000} rows={3}
          className="w-full rounded-md border border-border-input bg-surface px-3 py-2 text-sm"
          placeholder="O que chamou atenção: gancho, oferta, ângulo, chamada..." />
      </div>
      <div className="md:col-span-2">
        <FieldError id="ref-err">{state.error}</FieldError>
        {state.ok && <p role="status" className="mb-2 text-sm text-success">{state.ok}</p>}
        <button type="submit" disabled={pending} className={buttonClass("primary", "md")}>Guardar anúncio</button>
      </div>
    </form>
  );
}
