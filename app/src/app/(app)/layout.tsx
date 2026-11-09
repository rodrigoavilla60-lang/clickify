import { BarChart3, Bot, Cable, Telescope, Calculator, CircleCheck, CreditCard, Megaphone, Receipt, Store, Sun } from "lucide-react";
import { requireWorkspace } from "@/lib/auth";
import { one } from "@/lib/db";
import { NavLink } from "@/components/client";
import { TopBar } from "@/components/top-bar";
import { VerifyBanner } from "@/components/verify-banner";
import { isVerified } from "@/lib/verify";

// Menu curto: o dia a dia em cima, o que se configura uma vez embaixo. Checkouts, contas de
// anúncio e UTMs ficam juntos em "Conexões", com abas dentro da tela.
const NAV = [
  { href: "/hoje", label: "Hoje", icon: Sun },
  { href: "/piloto", label: "Piloto automático", icon: Bot },
  { href: "/dashboard", label: "Resumo", icon: BarChart3 },
  { href: "/campanhas", label: "Campanhas", icon: Megaphone },
  { href: "/espiar", label: "Espiar anúncios", icon: Telescope },
  { href: "/vendas", label: "Vendas", icon: Receipt },
  { href: "/custos", label: "Custos", icon: Calculator },
  { href: "/integracoes", label: "Conexões", icon: Cable, also: ["/contas", "/utms", "/pixel", "/tracking"] },
  { href: "/assinatura", label: "Assinatura", icon: CreditCard },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, ws } = await requireWorkspace();
  // "Primeiros passos" só aparece enquanto falta ligar conta de anúncio ou checkout.
  const setup = await one<{ accounts: number; hooks: number }>(
    `select (select count(*) from ad_accounts where workspace_id = $1 and enabled)::int as accounts,
            (select count(*) from webhooks where workspace_id = $1)::int as hooks`,
    [ws.id],
  );
  const incomplete = !setup?.accounts || !setup?.hooks;
  const verified = await isVerified(user.id);
  return (
    <div className="min-h-dvh bg-frame md:flex">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent">
        Pular para o conteúdo
      </a>
      <aside className="md:sticky md:top-0 md:h-dvh md:w-56 md:shrink-0">
        <details className="group md:contents" open>
          <summary className="flex h-14 cursor-pointer list-none items-center justify-between px-4 md:pointer-events-none">
            {/* A logo fica no centro da barra de cima; aqui, a operação em que você está. */}
            <span className="flex min-w-0 items-center gap-3">
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md bg-bg text-brand-green-hover">
                <Store className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold leading-tight" title={ws.name}>{ws.name}</span>
                <span className="block text-xs leading-tight text-muted">Operação</span>
              </span>
            </span>
            <span className="text-xs text-muted md:hidden">Menu</span>
          </summary>
          <div className="flex flex-col gap-1 px-3 pb-4 pt-2 md:h-[calc(100dvh-56px)]">
            <nav aria-label="Principal" className="flex flex-col gap-1">
              {incomplete && (
                <NavLink href="/onboarding"><CircleCheck aria-hidden className="size-4" /> Primeiros passos</NavLink>
              )}
              {NAV.map(({ href, label, icon: Icon, also }) => (
                <NavLink key={href} href={href} also={also}>
                  <Icon aria-hidden className="size-4" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </details>
      </aside>
      <div className="min-w-0 flex-1 md:flex md:min-h-dvh md:flex-col">
        <TopBar user={user} ws={ws} />
        {/* A folha: o trabalho fica no branco, a 8px da borda da janela. */}
        <main id="conteudo" className="min-w-0 flex-1 bg-bg px-4 py-5 md:mb-2 md:mr-2 md:rounded-2xl md:border md:border-border md:px-7 md:py-6">
          <div className="mx-auto w-full max-w-[1320px]">
            {!verified && <VerifyBanner email={user.email} />}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
