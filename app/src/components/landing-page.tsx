"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Check, CircleDollarSign, Gauge, Menu, Sparkles, X } from "lucide-react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { useState } from "react";
import { Logo, LogoMark } from "./logo";

const metrics = [
  { label: "Faturamento", value: "R$ 32.940", delta: "+18,4%", tone: "green" },
  { label: "Gasto com anúncios", value: "R$ 7.802", delta: "Meta Ads", tone: "orange" },
  { label: "Lucro", value: "R$ 12.486", delta: "+24,1%", tone: "green" },
];

export function LandingPage() {
  const [open, setOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 100, damping: 30 });
  const orbY = useTransform(progress, [0, 1], [0, -110]);

  return (
    <main className="min-h-dvh overflow-hidden bg-bg text-text">
      <motion.div className="fixed left-0 right-0 top-0 z-50 h-1 origin-left bg-accent" style={{ scaleX: progress }} />
      <header className="relative z-40 border-b border-border bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-20 w-full max-w-[1240px] items-center justify-between px-5 md:px-8">
          <Link href="/" aria-label="Clickify, início" className="text-text"><Logo size="xl" /></Link>
          <nav className="hidden items-center gap-8 text-sm text-muted md:flex" aria-label="Navegação principal">
            <a href="#como-funciona" className="transition-colors hover:text-text">Como funciona</a>
            <a href="#painel" className="transition-colors hover:text-text">O painel</a>
            <a href="#para-quem" className="transition-colors hover:text-text">Para quem é</a>
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <Link href="/login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-muted transition-colors hover:text-text">Entrar</Link>
            <Link href="/register" className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-bold text-on-accent shadow-lg shadow-accent/20 transition-all hover:-translate-y-0.5 hover:bg-brand-green-hover">Criar conta <ArrowRight className="size-4" /></Link>
          </div>
          <button type="button" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-full p-2 text-muted hover:bg-surface-2 hover:text-text md:hidden">{open ? <X /> : <Menu />}</button>
        </div>
        {open && <div className="border-t border-border bg-surface px-5 py-5 md:hidden"><nav className="grid gap-1 text-sm"><a href="#como-funciona" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 text-muted hover:bg-surface-2 hover:text-text">Como funciona</a><a href="#painel" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 text-muted hover:bg-surface-2 hover:text-text">O painel</a><Link href="/login" className="rounded-xl px-3 py-3 text-muted hover:bg-surface-2 hover:text-text">Entrar</Link><Link href="/register" className="mt-2 inline-flex justify-center rounded-full bg-accent px-4 py-3 font-bold text-on-accent">Criar conta</Link></nav></div>}
      </header>

      <section className="relative isolate border-b border-border pb-24 pt-20 md:pb-36 md:pt-28">
        <div className="landing-grid absolute inset-0 -z-10 opacity-60" />
        <div className="landing-glow landing-glow-coral absolute -right-40 top-10 -z-10" />
        <div className="landing-glow landing-glow-green absolute -left-56 bottom-0 -z-10" />
        <div className="mx-auto grid w-full max-w-[1240px] items-center gap-14 px-5 md:grid-cols-[.92fr_1.08fr] md:px-8">
          <div>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6 }} className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[.16em] text-[#0e8e76]"><Sparkles className="size-3.5" /> clareza para decidir</motion.div>
            <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .75, delay: .08 }} className="max-w-[700px] text-[clamp(3.3rem,8vw,7.5rem)] font-black leading-[.88] tracking-[-.09em]">Veja o que está funcionando <span className="editorial-italic font-normal text-muted">de verdade.</span></motion.h1>
            <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .75, delay: .18 }} className="mt-7 max-w-xl text-lg leading-8 text-muted md:text-xl">A Clickify conecta campanhas, vendas, custos e tracking para você enxergar a operação inteira antes de decidir o próximo passo.</motion.p>
            <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .75, delay: .28 }} className="mt-9 flex flex-wrap gap-3"><Link href="/register" className="inline-flex h-13 items-center gap-2 rounded-full bg-accent px-6 font-bold text-on-accent shadow-xl shadow-accent/20 transition-all hover:-translate-y-1 hover:bg-brand-green-hover">Criar minha conta <ArrowRight className="size-4" /></Link><a href="#painel" className="inline-flex h-13 items-center rounded-full border border-border bg-surface/70 px-6 font-bold text-text transition-all hover:-translate-y-1 hover:border-border-input">Ver o painel</a></motion.div>
            <p className="mt-5 text-xs text-muted">Para operações digitais que querem trocar achismo por contexto.</p>
          </div>
          <motion.div style={{ y: orbY }} className="relative mx-auto w-full max-w-[600px]">
            <div className="absolute -inset-10 rounded-full bg-accent/10 blur-3xl" />
            <DashboardPreview />
          </motion.div>
        </div>
      </section>

      <section id="como-funciona" className="mx-auto w-full max-w-[1240px] px-5 py-24 md:px-8 md:py-36">
        <div className="grid gap-12 md:grid-cols-[.72fr_1.28fr] md:items-end"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-accent">Como funciona</p><h2 className="mt-4 text-4xl font-black leading-none tracking-[-.07em] md:text-6xl">Menos abas.<br /><span className="editorial-italic font-normal text-muted">Mais direção.</span></h2></div><p className="max-w-xl text-lg leading-8 text-muted">Você não precisa de mais números soltos. Precisa entender a relação entre investimento, venda e resultado.</p></div>
        <div className="mt-14 grid gap-4 md:grid-cols-3"><Step number="01" title="Conecte" text="Reúna suas contas de anúncio, checkouts, UTMs e tracking." icon={<CircleDollarSign />} /><Step number="02" title="Organize" text="Acompanhe campanhas, vendas, custos e fontes no mesmo contexto." icon={<BarChart3 />} /><Step number="03" title="Decida" text="Veja o que merece atenção e escolha o próximo movimento." icon={<Gauge />} /></div>
      </section>

      <section id="painel" className="border-y border-border bg-surface-2/55 py-24 md:py-32"><div className="mx-auto w-full max-w-[1240px] px-5 md:px-8"><div className="flex flex-col justify-between gap-8 md:flex-row md:items-end"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-accent">O painel</p><h2 className="mt-4 max-w-3xl text-4xl font-black leading-none tracking-[-.07em] md:text-6xl">A operação inteira em uma <span className="editorial-italic font-normal text-muted">visão.</span></h2></div><p className="max-w-sm text-muted">Faturamento, gasto, lucro, ROAS, CPA e ticket médio sem esconder o que está por trás.</p></div><div className="mt-14"><DashboardPreview large /></div></div></section>

      <section id="para-quem" className="mx-auto w-full max-w-[1240px] px-5 py-24 md:px-8 md:py-36"><div className="grid gap-12 md:grid-cols-[.8fr_1.2fr]"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-accent">Para quem é</p><h2 className="mt-4 text-4xl font-black leading-none tracking-[-.07em] md:text-6xl">Decisões melhores para quem está <span className="editorial-italic font-normal text-muted">em movimento.</span></h2></div><div className="grid gap-4 sm:grid-cols-2"><Audience title="Infoprodutores" text="Entenda quais campanhas e produtos realmente deixam resultado." /><Audience title="Ecommerce" text="Cruze vendas, mídia, custos e checkout em uma operação mais clara." /><Audience title="Gestores de tráfego" text="Leve contexto para a conversa e mostre o que a verba está fazendo." /><Audience title="Operações digitais" text="Tenha uma visão única antes de escalar, pausar ou corrigir." /></div></div></section>

      <section className="mx-auto w-full max-w-[1240px] px-5 pb-24 md:px-8 md:pb-36"><div className="relative overflow-hidden rounded-[28px] bg-accent px-7 py-14 text-on-accent md:px-16 md:py-20"><div className="absolute -right-24 -top-24 size-72 rounded-full border-[40px] border-white/10" /><div className="absolute -bottom-44 left-1/3 size-96 rounded-full border-[50px] border-white/10" /><div className="relative max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.18em] text-white/70">Próximo passo</p><h2 className="mt-4 text-5xl font-black leading-[.9] tracking-[-.08em] md:text-7xl">Pare de olhar para métricas soltas.</h2><p className="mt-6 max-w-xl text-lg leading-8 text-white/80">Comece a enxergar o que está funcionando na sua operação.</p><Link href="/register" className="mt-8 inline-flex h-13 items-center gap-2 rounded-full bg-white px-6 font-bold text-[#0e3533] transition-all hover:-translate-y-1">Criar minha conta <ArrowRight className="size-4" /></Link></div></div></section>
      <footer className="border-t border-border py-8"><div className="mx-auto flex w-full max-w-[1240px] flex-col gap-5 px-5 text-sm text-muted md:flex-row md:items-center md:justify-between md:px-8"><Link href="/" className="text-text"><Logo size="md" /></Link><span>Clickify — números claros para decisões melhores.</span><Link href="/login" className="hover:text-text">Entrar</Link></div></footer>
    </main>
  );
}

function Step({ number, title, text, icon }: { number: string; title: string; text: string; icon: React.ReactNode }) {
  return <motion.article whileHover={{ y: -6 }} transition={{ duration: .2 }} className="surface-glow rounded-[22px] border border-border bg-surface p-6"><div className="flex items-center justify-between"><span className="text-xs font-bold tracking-[.15em] text-accent">{number}</span><span className="grid size-10 place-items-center rounded-full bg-surface-2 text-accent">{icon}</span></div><h3 className="mt-14 text-2xl font-bold tracking-[-.05em]">{title}</h3><p className="mt-3 leading-7 text-muted">{text}</p></motion.article>;
}

function Audience({ title, text }: { title: string; text: string }) {
  return <motion.article whileHover={{ y: -5 }} className="rounded-[22px] border border-border bg-surface p-6 transition-colors hover:border-accent/60"><span className="mb-10 block size-2 rounded-full bg-accent shadow-[0_0_0_5px_rgba(26,183,150,.14)]" /><h3 className="text-xl font-bold tracking-[-.04em]">{title}</h3><p className="mt-3 text-sm leading-6 text-muted">{text}</p></motion.article>;
}

function DashboardPreview({ large = false }: { large?: boolean }) {
  return <motion.div initial={{ opacity: 0, scale: .96, y: 22 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: .8, delay: .15, ease: [.2, .8, .2, 1] }} className={`relative overflow-hidden rounded-[22px] border border-border bg-[#f8f9fc] p-3 text-[#0e3533] shadow-2xl shadow-[#0e3533]/20 ${large ? "p-4 md:p-6" : "rotate-[1.5deg]"}`}>
    <div className="flex items-center justify-between border-b border-[#d9e9e4] px-2 pb-3"><div className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-lg bg-[#1ab796] text-white"><LogoMark className="size-5" /></span><span className="text-sm font-bold">Minha operação</span></div><span className="rounded-full bg-[#eef8f5] px-3 py-1 text-[10px] font-semibold text-[#64817a]">Hoje ▾</span></div>
    <div className="grid gap-3 p-2 pt-4 sm:grid-cols-3">{metrics.map((m) => <div key={m.label} className="rounded-xl border border-[#d9e9e4] bg-white p-3"><div className="text-[10px] font-semibold text-[#64817a]">{m.label}</div><div className="mt-3 text-xl font-black tracking-[-.06em]">{m.value}</div><div className={`mt-2 text-[10px] font-bold ${m.tone === "orange" ? "text-[#fa7319]" : m.tone === "green" ? "text-[#159b7f]" : "text-[#1ab796]"}`}>{m.delta}</div></div>)}</div>
    <div className="grid gap-3 p-2 sm:grid-cols-[1.35fr_.65fr]"><div className="rounded-xl border border-[#d9e9e4] bg-white p-4"><div className="flex items-center justify-between"><span className="text-xs font-bold">Faturamento x gasto</span><span className="text-[10px] text-[#64817a]">últimos 7 dias</span></div><div className="mt-7 flex h-36 items-end gap-2">{[34, 58, 46, 72, 61, 86, 78, 94, 82, 100, 90, 108].map((h, i) => <div key={i} className="flex h-full flex-1 items-end gap-0.5"><motion.span initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ duration: .55, delay: .3 + i * .035 }} className="w-1/2 rounded-t bg-[#1ab796]" /><motion.span initial={{ height: 0 }} animate={{ height: `${Math.max(18, h * .38)}%` }} transition={{ duration: .55, delay: .35 + i * .035 }} className="w-1/2 rounded-t bg-[#fa7319]" /></div>)}</div></div><div className="rounded-xl border border-[#d9e9e4] bg-white p-4"><span className="text-xs font-bold">Vendas por fonte</span><div className="mt-6 space-y-4">{[["Meta Ads", "68%", "#1ab796"], ["Orgânico", "21%", "#0e3533"], ["Outros", "11%", "#fa7319"]].map(([label, value, color]) => <div key={label}><div className="flex justify-between text-[10px] font-semibold"><span>{label}</span><span className="text-[#64817a]">{value}</span></div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#edf5f2]"><span className="block h-full rounded-full" style={{ width: value, background: color }} /></div></div>)}</div></div></div>
  </motion.div>;
}
