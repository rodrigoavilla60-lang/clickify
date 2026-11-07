"use client";

import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { resendVerification, type ResendState } from "../app/(auth)/actions";

// Aviso no topo enquanto o e-mail não foi confirmado. A conta funciona normalmente.
export function VerifyBanner({ email }: { email: string }) {
  const [state, action, pending] = useActionState<ResendState>(resendVerification, {});
  return (
    <div role="region" aria-label="Confirmação de e-mail" className="mb-4 flex flex-col gap-2 rounded-md border border-border bg-surface-2 px-4 py-3 text-sm sm:flex-row sm:items-center">
      <MailCheck aria-hidden className="size-5 shrink-0 text-brand-green-hover" />
      <p className="min-w-0 flex-1">
        Confirme seu e-mail: mandamos um link para <strong className="break-all">{email}</strong>.
        {state.ok && <span role="status" className="ml-1 text-success">{state.ok}</span>}
        {state.error && <span role="alert" className="ml-1 text-danger">{state.error}</span>}
      </p>
      <form action={action}>
        <button type="submit" disabled={pending} className="text-sm font-medium underline disabled:opacity-50">
          {pending ? "Enviando..." : "Reenviar link"}
        </button>
      </form>
    </div>
  );
}
