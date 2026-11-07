import { ButtonLink, Card } from "@/components/ui";
import { consumeVerification } from "@/lib/verify";

export const metadata = { title: "Confirmar e-mail", referrer: "no-referrer" };

export default async function ConfirmarEmail({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const r = await consumeVerification((await searchParams).token ?? "");
  return (
    <Card>
      {r === "invalid" ? (
        <>
          <h1 className="mb-1 text-lg font-semibold">Link inválido ou vencido</h1>
          <p className="mb-6 text-sm text-muted">
            Cada link de confirmação vale por 7 dias e uma vez só. Entre na sua conta: o aviso no topo da tela deixa pedir um link novo.
          </p>
          <ButtonLink href="/login" className="w-full">Entrar</ButtonLink>
        </>
      ) : (
        <>
          <h1 className="mb-1 text-lg font-semibold">{r === "ok" ? "E-mail confirmado" : "Seu e-mail já estava confirmado"}</h1>
          <p className="mb-6 text-sm text-muted">Tudo certo com a sua conta no Clickify.</p>
          <ButtonLink href="/hoje" className="w-full">Ir para o Clickify</ButtonLink>
        </>
      )}
    </Card>
  );
}
