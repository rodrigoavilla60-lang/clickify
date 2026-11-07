import Link from "next/link";
import { Card } from "@/components/ui";
import { ForgotForm } from "../password-forms";

export const metadata = { title: "Esqueci minha senha" };

export default function EsqueciSenha() {
  return (
    <Card>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-blue">Clickify / recuperação</p>
      <h1 className="mb-1 text-2xl font-bold tracking-[-0.04em]">Recuperar <span className="editorial-italic text-text-muted">acesso.</span></h1>
      <p className="mb-6 text-sm text-muted">Digite o e-mail da sua conta. Mandamos um link para você criar uma senha nova.</p>
      <ForgotForm />
      <p className="mt-6 text-center text-sm text-muted">
        Lembrou? <Link href="/login" className="text-accent underline">Voltar para entrar</Link>
      </p>
    </Card>
  );
}
