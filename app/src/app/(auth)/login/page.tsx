import Link from "next/link";
import { Card } from "@/components/ui";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <Card>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-blue">Clickify / acesso</p>
      <h1 className="mb-1 text-2xl font-bold tracking-[-0.04em]">Entrar <span className="editorial-italic text-text-muted">e avançar.</span></h1>
      <p className="mb-6 text-sm text-muted">Seus números de hoje estão te esperando.</p>
      <AuthForm mode="login" />
      <p className="mt-6 text-center text-sm text-muted">
        Ainda não tem conta? <Link href="/register" className="text-accent underline">Criar agora</Link>
      </p>
    </Card>
  );
}
