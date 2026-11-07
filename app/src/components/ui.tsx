import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold text-sm whitespace-nowrap transition-all disabled:opacity-50 disabled:pointer-events-none";
  const sizes = { sm: "h-9 px-3.5", md: "h-11 px-5" };
  const variants = {
    primary: "bg-accent text-on-accent shadow-sm hover:bg-brand-green-hover hover:-translate-y-0.5 hover:shadow-lg",
    secondary: "bg-surface-2 text-text border border-border hover:border-border-input hover:-translate-y-0.5",
    ghost: "text-muted hover:text-text hover:bg-surface-2",
    danger: "bg-surface-2 text-danger border border-border hover:border-danger",
  };
  return `${base} ${sizes[size]} ${variants[variant]} ${extra}`;
}

export function Button({
  variant, size, className = "", ...rest
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...rest} />;
}

export function ButtonLink({
  variant, size, className = "", ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}

export function Card({ className = "", ...rest }: ComponentProps<"section">) {
  return <section className={`surface-glow rounded-lg border border-border bg-surface p-4 md:p-6 ${className}`} {...rest} />;
}

// "ⓘ" com a explicação da métrica. Só CSS: abre no mouse e no foco do teclado, e o texto fica
// ligado ao botão (aria-describedby) para leitor de tela.
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  // Só do nome da métrica: um contador daria um id no servidor e outro no navegador.
  const id = `dica-${label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <span className="group relative inline-flex shrink-0">
      <button type="button" aria-label={`O que é ${label}?`} aria-describedby={id}
        className="flex size-6 items-center justify-center rounded-full text-muted hover:text-text focus-visible:text-text">
        <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="6.5" /><path d="M8 7.2v3.8M8 5v.01" strokeLinecap="round" />
        </svg>
      </button>
      <span id={id} role="tooltip"
        className="invisible absolute right-0 top-7 z-20 w-64 rounded-md border border-border bg-surface-2 p-3 text-left text-xs font-normal leading-relaxed text-text opacity-0 shadow-pop transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        {children}
      </span>
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-accent">Clickify / operação</p>
        <h1 className="text-2xl font-black tracking-[-.06em] md:text-[36px] md:leading-[40px]">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Label({ className = "", ...rest }: ComponentProps<"label">) {
  return <label className={`mb-1 block text-xs font-medium text-muted ${className}`} {...rest} />;
}

const field =
  "h-11 w-full rounded-md border border-border-input bg-surface-2 px-3.5 text-sm text-text placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-danger";

export function Input({ className = "", ...rest }: ComponentProps<"input">) {
  return <input className={`${field} ${className}`} {...rest} />;
}

export function Select({ className = "", ...rest }: ComponentProps<"select">) {
  return <select className={`${field} ${className}`} {...rest} />;
}

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1 text-xs text-danger">
      {children}
    </p>
  );
}

const BADGE: Record<string, { label: string; cls: string }> = {
  approved: { label: "Aprovada", cls: "text-success" },
  pending: { label: "Pendente", cls: "text-warning" },
  refused: { label: "Recusada", cls: "text-muted" },
  refunded: { label: "Reembolsada", cls: "text-muted" },
  chargeback: { label: "Chargeback", cls: "text-danger" },
  ACTIVE: { label: "Ativo", cls: "text-success" },
  PAUSED: { label: "Pausado", cls: "text-muted" },
};

export function StatusBadge({ status }: { status: string }) {
  const b = BADGE[status] ?? { label: status, cls: "text-muted" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-sm bg-surface-2 px-2 py-0.5 text-xs font-medium ${b.cls}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {b.label}
    </span>
  );
}

export function EmptyState({ icon, title, children, action }: {
  icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning" | "danger" | "success"; children: ReactNode }) {
  const cls = { info: "text-text", warning: "text-warning", danger: "text-danger", success: "text-success" }[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`mb-4 rounded-md border border-border bg-surface-2 px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}
