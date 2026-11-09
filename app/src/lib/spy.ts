// Espiar anúncios: monta links para a Biblioteca de Anúncios do Meta (página pública e oficial).
// O Clickify não copia a biblioteca: abre a busca já filtrada no navegador de quem usa.
// Função pura, testada em tests/spy.test.ts.

export const LIBRARY = "https://www.facebook.com/ads/library/";

export const COUNTRIES = [
  { code: "BR", label: "Brasil" },
  { code: "US", label: "Estados Unidos" },
  { code: "PT", label: "Portugal" },
  { code: "ES", label: "Espanha" },
  { code: "MX", label: "México" },
  { code: "AR", label: "Argentina" },
  { code: "CO", label: "Colômbia" },
  { code: "GB", label: "Reino Unido" },
  { code: "ALL", label: "Todos os países" },
] as const;

export type Media = "all" | "video" | "image";

export interface SearchOptions {
  country?: string;
  media?: Media;
  activeOnly?: boolean;
}

function base(o: SearchOptions): URLSearchParams {
  const q = new URLSearchParams();
  q.set("active_status", o.activeOnly === false ? "all" : "active");
  q.set("ad_type", "all");
  q.set("country", COUNTRIES.some((c) => c.code === o.country) ? o.country! : "BR");
  q.set("media_type", o.media ?? "all");
  return q;
}

// Busca por palavra-chave (o texto aparece no anúncio).
export function keywordUrl(term: string, o: SearchOptions = {}): string {
  const q = base(o);
  q.set("q", term.trim());
  q.set("search_type", "keyword_unordered");
  return `${LIBRARY}?${q}`;
}

// Todos os anúncios de uma página do Facebook.
export function pageUrl(pageId: string, o: SearchOptions = {}): string {
  const q = base(o);
  q.set("search_type", "page");
  q.set("view_all_page_id", pageId);
  return `${LIBRARY}?${q}`;
}

// Aceita o ID da página ("123456789") ou um link da biblioteca com view_all_page_id.
export function parsePageId(input: string): string | null {
  const s = input.trim();
  if (/^\d{5,20}$/.test(s)) return s;
  const m = s.match(/[?&]view_all_page_id=(\d{5,20})/);
  return m ? m[1] : null;
}

// Link de um anúncio específico da biblioteca ("?id=123"). Só aceita endereços do próprio Meta.
export function normalizeAdUrl(input: string): string | null {
  const s = input.trim();
  if (/^\d{8,25}$/.test(s)) return `${LIBRARY}?id=${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
  if (u.protocol !== "https:" || !["facebook.com", "fb.com"].includes(host)) return null;
  const id = u.searchParams.get("id");
  return id && /^\d{8,25}$/.test(id) ? `${LIBRARY}?id=${id}` : null;
}

// Dias no ar a partir da data de início ("2026-09-10"). Quanto mais tempo, mais provável que dê lucro.
export function daysRunning(startedOn: string | null, today: string): number | null {
  if (!startedOn) return null;
  const d = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${startedOn}T12:00:00Z`)) / 864e5);
  return Number.isFinite(d) && d >= 0 ? d : null;
}

// Termos prontos por nicho, em português: um clique abre a busca.
export const NICHES: { name: string; terms: string[] }[] = [
  { name: "Emagrecimento", terms: ["emagrecer", "secar barriga", "queima de gordura", "chá emagrecedor"] },
  { name: "Renda extra", terms: ["renda extra", "trabalhar em casa", "ganhar dinheiro online", "primeira venda"] },
  { name: "Relacionamento", terms: ["reconquistar", "relacionamento", "atrair homem", "casamento"] },
  { name: "Beleza e pele", terms: ["skincare", "manchas no rosto", "rugas", "cabelo crescer"] },
  { name: "Saúde masculina", terms: ["disfunção", "testosterona", "próstata", "calvície"] },
  { name: "Finanças", terms: ["sair das dívidas", "investir", "nome limpo", "aposentadoria"] },
  { name: "Pets", terms: ["adestramento", "cachorro", "gato", "ração natural"] },
  { name: "Maternidade", terms: ["bebê dormir", "amamentação", "gestante", "introdução alimentar"] },
  { name: "Concursos e estudo", terms: ["concurso público", "enem", "aprender inglês", "curso online"] },
  { name: "Casa e cozinha", terms: ["receitas", "confeitaria", "marmita fit", "organização da casa"] },
  { name: "Espiritualidade", terms: ["oração", "manifestação", "lei da atração", "signos"] },
  { name: "Moda", terms: ["moda feminina", "lingerie", "sutiã", "plus size"] },
];
