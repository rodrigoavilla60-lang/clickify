"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { normalizeAdUrl, parsePageId } from "@/lib/spy";

export interface SpyState { ok?: string; error?: string }

const MAX_ITEMS = 300;
const text = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

export async function addCompetitor(_: SpyState, form: FormData): Promise<SpyState> {
  const { ws } = await requireWorkspace();
  const name = text(form.get("name"), 80);
  const page = text(form.get("page"), 300);
  if (name.length < 2) return { error: "Dê um nome ao concorrente." };
  const pageId = page ? parsePageId(page) : null;
  if (page && !pageId) return { error: "Cole o ID da página ou o link da Biblioteca com \"view_all_page_id\". Ou deixe em branco para buscar pelo nome." };
  const count = await one<{ n: number }>("select count(*)::int as n from spy_competitors where workspace_id = $1", [ws.id]);
  if ((count?.n ?? 0) >= MAX_ITEMS) return { error: "Limite de concorrentes atingido. Apague alguns antes." };
  await query("insert into spy_competitors (workspace_id, name, page_id, query) values ($1, $2, $3, $4)",
    [ws.id, name, pageId, pageId ? null : name]);
  revalidatePath("/espiar");
  return { ok: `${name} salvo.` };
}

export async function removeCompetitor(form: FormData) {
  const { ws } = await requireWorkspace();
  await query("delete from spy_competitors where id = $1 and workspace_id = $2", [String(form.get("id")), ws.id]);
  revalidatePath("/espiar");
}

export async function addRef(_: SpyState, form: FormData): Promise<SpyState> {
  const { ws } = await requireWorkspace();
  const url = normalizeAdUrl(text(form.get("url"), 500));
  if (!url) return { error: "Cole o link do anúncio na Biblioteca do Meta (com \"?id=\") ou só o número do anúncio." };
  const title = text(form.get("title"), 120);
  if (title.length < 2) return { error: "Dê um nome para lembrar do anúncio (marca ou oferta)." };
  const format = String(form.get("format") ?? "");
  const started = String(form.get("started_on") ?? "");
  if (started && !/^\d{4}-\d{2}-\d{2}$/.test(started)) return { error: "Data de início inválida." };
  const count = await one<{ n: number }>("select count(*)::int as n from spy_refs where workspace_id = $1", [ws.id]);
  if ((count?.n ?? 0) >= MAX_ITEMS) return { error: "Limite de referências atingido. Apague algumas antes." };
  await query(
    "insert into spy_refs (workspace_id, url, title, niche, format, started_on, notes) values ($1,$2,$3,$4,$5,$6,$7)",
    [ws.id, url, title, text(form.get("niche"), 60) || null, ["video", "image", "carousel"].includes(format) ? format : null,
      started || null, text(form.get("notes"), 1000) || null],
  );
  revalidatePath("/espiar");
  return { ok: "Anúncio guardado nas referências." };
}

export async function removeRef(form: FormData) {
  const { ws } = await requireWorkspace();
  await query("delete from spy_refs where id = $1 and workspace_id = $2", [String(form.get("id")), ws.id]);
  revalidatePath("/espiar");
}
