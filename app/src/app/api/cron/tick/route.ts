import { NextResponse, type NextRequest } from "next/server";
import { safeEqual, sha256 } from "@/lib/crypto";
import { tick } from "@/lib/jobs";

// Chamado a cada 10 minutos pelo cron da Hostinger (hPanel → Avançado → Cron Jobs) com o cabeçalho
// "x-tick-key". Aqui fica só o hash da chave; a chave mesma está só no comando do cron no servidor.
// Trocar a chave: gere outra, ponha o hash em TICK_KEY_SHA256 (ou aqui) e atualize o cron.
const TICK_KEY_SHA256 = "961073e450d8920a1235bdbf57ab7b79612c796143cfaec0b53a733424f772b2";

// Também aceita "Authorization: Bearer $CRON_SECRET" e o agendador interno opcional
// (src/instrumentation.ts, ligado com SCHEDULER=on). Cada rotina decide sozinha se é a hora de rodar.
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const keyHash = process.env.TICK_KEY_SHA256?.trim() || TICK_KEY_SHA256;
  const internal = (globalThis as { __clickifyTick?: string }).__clickifyTick;
  const bearer = req.headers.get("authorization") ?? "";
  const key = req.headers.get("x-tick-key") ?? "";
  const given = req.headers.get("x-clickify-tick") ?? "";
  const ok = (key && safeEqual(sha256(key), keyHash))
    || (secret && safeEqual(bearer, `Bearer ${secret}`))
    || (internal && given && safeEqual(given, internal));
  if (!ok) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  return NextResponse.json(await tick());
}
