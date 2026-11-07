import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { tick } from "@/lib/jobs";

// Chamado pelo agendador interno (src/instrumentation.ts) a cada 10 minutos, ou de fora com
// "Authorization: Bearer $CRON_SECRET". Cada rotina decide sozinha se já está na hora de rodar.
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const internal = (globalThis as { __clickifyTick?: string }).__clickifyTick;
  const bearer = req.headers.get("authorization") ?? "";
  const given = req.headers.get("x-clickify-tick") ?? "";
  const ok = (secret && safeEqual(bearer, `Bearer ${secret}`)) || (internal && given && safeEqual(given, internal));
  if (!ok) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  return NextResponse.json(await tick());
}
