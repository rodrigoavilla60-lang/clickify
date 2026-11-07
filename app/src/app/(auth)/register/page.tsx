import Link from "next/link";
import { Card } from "@/components/ui";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Criar conta" };

export default function RegisterPage() {
  return (
    <Card>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-blue">Clickify / começo</p>
      <h1 className="mb-1 text-2xl font-bold tracking-[-0.04em]">Criar conta <span className="editorial-italic text-text-muted">e começar.</span></h1>
      <p className="mb-6 text-sm text-muted">Em três passos você vê qual anúncio paga a conta.</p>
      <AuthForm mode="register" />
      <p className="mt-6 text-center text-sm text-muted">
        Já tem conta? <Link href="/login" className="text-accent underline">Entrar</Link>
      </p>
    </Card>
  );
}
