import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { META_OFF_MESSAGE, meta } from "@/lib/meta";
import { publicOrigin } from "@/lib/email";

export async function GET(req: NextRequest) {
  const origin = publicOrigin(req.url);
  if (!(await currentUser())) return NextResponse.redirect(new URL("/login", origin));
  if (meta().mode === "off") return NextResponse.redirect(new URL(`/contas?erro=${encodeURIComponent(META_OFF_MESSAGE)}`, origin));
  const state = randomToken(16);
  (await cookies()).set("meta_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
  const redirectUri = new URL("/api/meta/callback", origin).toString();
  return NextResponse.redirect(meta().authUrl(state, redirectUri));
}
