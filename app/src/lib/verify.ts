import "server-only";
import { one, query } from "./db";
import { randomToken, sha256 } from "./crypto";
import { appUrl, confirmEmail, sendEmail } from "./email";

// Confirmação de e-mail. A conta funciona desde o cadastro; até confirmar, um aviso fica no topo.
const TTL_DAYS = 7;

export async function sendVerification(user: { id: string; email: string; name: string }, devHost?: string | null): Promise<boolean> {
  const token = randomToken(32);
  await query(
    "insert into email_verifications (user_id, token_hash, expires_at) values ($1, $2, now() + make_interval(days => $3))",
    [user.id, sha256(token), TTL_DAYS],
  );
  const link = `${appUrl(devHost)}/confirmar-email?token=${token}`;
  return sendEmail({ to: user.email, ...confirmEmail(user.name, link) });
}

export type VerifyResult = "ok" | "already" | "invalid";

// Usa o link: marca o e-mail como confirmado. Funciona com ou sem sessão aberta.
export async function consumeVerification(token: string): Promise<VerifyResult> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return "invalid";
  const row = await one<{ user_id: string; used: boolean; expired: boolean }>(
    `select user_id, used_at is not null as used, expires_at < now() as expired
     from email_verifications where token_hash = $1`,
    [sha256(token)],
  );
  if (!row) return "invalid";
  const user = await one<{ verified: boolean }>("select email_verified_at is not null as verified from users where id = $1", [row.user_id]);
  if (user?.verified) return "already";
  if (row.used || row.expired) return "invalid";
  await query("update email_verifications set used_at = now() where token_hash = $1", [sha256(token)]);
  await query("update users set email_verified_at = now(), updated_at = now() where id = $1", [row.user_id]);
  return "ok";
}

export async function isVerified(userId: string): Promise<boolean> {
  const r = await one<{ verified: boolean }>("select email_verified_at is not null as verified from users where id = $1", [userId]);
  return !!r?.verified;
}
