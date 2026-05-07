"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Gamepad2,
  Library,
  Link2,
  RefreshCw,
  Shield,
  Shuffle,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLATFORM_BRANDS } from "@/lib/platform-brand-styles";
import { useLocale } from "@/components/locale-provider";
import { landingCopy } from "@/lib/locale-ui";

const dashboardHref = "/sign-in?callbackUrl=%2Fdashboard";
const loginHrefCta = "/login?callbackUrl=%2Fdashboard";

function HeroCoverStack({ caption }: { caption: string }) {
  const covers = [
    {
      position: "left-[4%] sm:left-[6%] top-14 sm:top-10 w-[34%] max-w-[10rem]",
      rotate: "-rotate-[14deg]",
      gradient: "from-indigo-600/90 via-slate-800 to-slate-950",
      drift: "landing-cover-drift-slow",
    },
    {
      position: "left-1/2 top-4 sm:top-2 w-[38%] max-w-[11rem] -translate-x-1/2 z-20",
      rotate: "rotate-0",
      gradient: "from-primary/80 via-blue-900/80 to-slate-950",
      drift: "landing-cover-drift",
    },
    {
      position: "right-[4%] sm:right-[6%] top-16 sm:top-12 w-[34%] max-w-[10rem]",
      rotate: "rotate-[12deg]",
      gradient: "from-emerald-700/85 via-slate-800 to-slate-950",
      drift: "landing-cover-drift-delayed",
    },
  ] as const;

  return (
    <div className="relative mx-auto aspect-[4/3] w-full max-w-[min(100%,28rem)] sm:aspect-[5/4] lg:max-w-none">
      <div
        className="pointer-events-none absolute left-1/2 top-[42%] h-40 w-[85%] max-w-md -translate-x-1/2 rounded-[50%] bg-gradient-to-r from-primary/35 via-sky-400/25 to-cyan-400/20 blur-[56px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 rounded-[2rem] border border-white/[0.04] bg-gradient-to-b from-white/[0.04] to-transparent"
        aria-hidden
      />
      {covers.map((c, i) => (
        <div
          key={i}
          className={`absolute ${c.position} ${c.rotate} z-10 drop-shadow-[0_28px_48px_rgba(0,0,0,0.55)]`}
        >
          <div
            className={`${c.drift} aspect-[3/4] w-full overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br ${c.gradient} shadow-2xl`}
          >
            <div className="flex h-full flex-col justify-end p-3 sm:p-4">
              <div className="h-1 w-8 rounded-full bg-white/25" />
              <div className="mt-2 h-2 w-3/4 rounded-full bg-black/35" />
              <div className="mt-1.5 h-2 w-1/2 rounded-full bg-black/25" />
            </div>
          </div>
        </div>
      ))}
      <div className="pointer-events-none absolute -bottom-2 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-black/50 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground backdrop-blur-md sm:text-[11px]">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        {caption}
      </div>
    </div>
  );
}

export function LandingHome({ signedIn }: { signedIn: boolean }) {
  const { locale } = useLocale();
  const L = landingCopy[locale];

  const featureBlocks = useMemo(
    () => [
      {
        icon: Link2,
        title: L.f1t,
        body: L.f1b,
        accent: "from-sky-500/20 to-transparent",
        iconClass: "text-sky-400",
      },
      {
        icon: Library,
        title: L.f2t,
        body: L.f2b,
        accent: "from-violet-500/20 to-transparent",
        iconClass: "text-violet-400",
      },
      {
        icon: Shuffle,
        title: L.f3t,
        body: L.f3b,
        accent: "from-fuchsia-500/20 to-transparent",
        iconClass: "text-fuchsia-400",
      },
      {
        icon: BarChart3,
        title: L.f4t,
        body: L.f4b,
        accent: "from-amber-500/20 to-transparent",
        iconClass: "text-amber-400",
      },
    ],
    [L]
  );

  const bullets = [L.bullet1, L.bullet2, L.bullet3];
  const marqueeItems = [...PLATFORM_BRANDS, ...PLATFORM_BRANDS, ...PLATFORM_BRANDS, ...PLATFORM_BRANDS];

  return (
    <div className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute -top-32 left-1/2 h-[38rem] w-[min(140%,56rem)] -translate-x-1/2 opacity-70"
        aria-hidden
        style={{
          background:
            "conic-gradient(from 210deg at 50% 50%, hsl(215 90% 45% / 0.22) 0deg, transparent 120deg, hsl(199 90% 48% / 0.12) 220deg, transparent 300deg)",
          filter: "blur(64px)",
        }}
      />
      <div
        className="pointer-events-none absolute left-1/2 top-[2%] -translate-x-1/2 select-none"
        aria-hidden
      >
        <span className="block text-center font-black uppercase leading-none tracking-[0.02em] text-white/[0.035] sm:text-[min(18vw,7.5rem)]">
          {L.playWatermark}
        </span>
      </div>

      <div className="container relative max-w-6xl px-4 pb-24 pt-6 sm:pb-32 sm:pt-10 md:pt-14">
        <section className="relative z-[1] lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-12 xl:gap-x-16">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-gradient-to-r from-primary/10 to-transparent px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-200/90 sm:text-xs">
              <Gamepad2 className="h-3.5 w-3.5 text-sky-400" />
              {L.heroBadge}
            </div>

            <h1 className="mt-7 max-w-[16ch] text-[2.35rem] font-extrabold leading-[1.05] tracking-tight text-sky-50 sm:text-5xl sm:leading-[1.03] md:text-6xl md:leading-[1]">
              {L.heroLine1}
              <span className="mt-1 block bg-gradient-to-br from-white via-sky-100 to-sky-400/90 bg-clip-text text-transparent">
                {L.heroLine2}
              </span>
              <span className="mt-2 block text-[1.65rem] font-bold text-muted-foreground sm:text-3xl md:text-4xl">
                {L.heroLine3}
              </span>
            </h1>

            <div className="mt-6 h-1 w-14 rounded-full bg-gradient-to-r from-primary to-cyan-400 shadow-[0_0_24px_hsl(215_90%_55%/0.45)]" />

            <p className="mt-6 max-w-md text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              {L.heroLead}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {signedIn ? (
                <Button
                  variant="cta"
                  size="lg"
                  className="min-w-[12.5rem] gap-2 rounded-full px-9 text-base shadow-lg"
                  asChild
                >
                  <Link href="/dashboard">
                    {L.ctaDashboard}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button
                    variant="cta"
                    size="lg"
                    className="min-w-[12.5rem] gap-2 rounded-full px-9 text-base shadow-lg"
                    asChild
                  >
                    <Link href={dashboardHref}>
                      {L.ctaBegin}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button variant="ctaSubtle" size="lg" className="rounded-full px-6" asChild>
                    <Link href="/login?callbackUrl=%2F">{L.ctaHaveAccount}</Link>
                  </Button>
                </>
              )}
            </div>

            <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted-foreground">
              {bullets.map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400/90" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-16 lg:mt-0">
            <HeroCoverStack caption={L.coverUnified} />
            <p className="mx-auto mt-10 max-w-sm text-center text-xs leading-relaxed text-muted-foreground/90 lg:text-left">
              {L.coverCaption}
            </p>
          </div>
        </section>

        <section
          className="relative z-[1] -mx-4 mt-20 border-y border-white/[0.08] bg-gradient-to-b from-black/35 via-slate-950/55 to-black/35 py-5 backdrop-blur-md sm:mx-0 sm:mt-24 sm:rounded-2xl sm:border sm:shadow-[0_24px_48px_-12px_rgba(0,0,0,0.45)]"
          aria-label={L.marqueeAria}
        >
          <p className="mb-1 px-4 text-center text-[10px] font-bold uppercase tracking-[0.32em] sm:text-[11px]">
            <span className="inline-block bg-gradient-to-r from-[#66c0f4] via-[#c084fc] to-[#ff9900] bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(102,192,244,0.25)]">
              {L.marqueeTitle}
            </span>
          </p>
          <p className="mx-auto mb-4 max-w-md px-4 text-center text-[11px] leading-relaxed text-muted-foreground/90 sm:text-xs">
            {L.marqueeSub}
          </p>
          <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)] [-webkit-mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
            <div className="landing-marquee-track items-center gap-x-5 sm:gap-x-7 md:gap-x-9">
              {marqueeItems.map((p, i) => (
                <span
                  key={`${p.id}-${i}`}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold tracking-tight ring-1 ring-black/20 sm:px-5 sm:py-2.5 sm:text-sm ${p.pillClass}`}
                >
                  {p.label}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="relative z-[1] mx-auto mt-20 max-w-4xl sm:mt-28" aria-labelledby="land-features">
          <div className="text-center">
            <h2 id="land-features" className="text-3xl font-bold tracking-tight text-sky-50 sm:text-4xl">
              {L.featuresTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">{L.featuresLead}</p>
          </div>

          <div className="relative mt-14 space-y-0 sm:mt-16">
            <div
              className="pointer-events-none absolute left-6 top-6 bottom-6 w-px bg-gradient-to-b from-transparent via-primary/35 to-transparent sm:left-8"
              aria-hidden
            />
            <ol className="relative space-y-10 sm:space-y-12">
              {featureBlocks.map(({ icon: Icon, title, body, accent, iconClass }, index) => (
                <li
                  key={title}
                  className={`relative flex flex-col gap-4 pl-14 sm:flex-row sm:gap-10 sm:pl-20 ${index % 2 === 1 ? "sm:flex-row-reverse" : ""}`}
                >
                  <div className="absolute left-3 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-primary/40 bg-background shadow-[0_0_20px_hsl(215_90%_50%/0.25)] sm:left-5 sm:top-3 sm:h-8 sm:w-8">
                    <span className="font-mono text-[10px] font-bold text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div
                    className={`flex min-w-0 flex-1 flex-col justify-center rounded-2xl border border-white/[0.08] bg-gradient-to-br ${accent} p-6 backdrop-blur-sm transition-colors hover:border-white/12 sm:p-8`}
                  >
                    <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/30">
                      <Icon className={`h-5 w-5 ${iconClass}`} strokeWidth={1.75} />
                    </div>
                    <h3 className="text-lg font-semibold tracking-tight text-sky-50 sm:text-xl">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="relative z-[1] mt-20 grid gap-4 sm:mt-28 sm:grid-cols-2 lg:grid-cols-3">
          <article className="rounded-2xl border border-white/[0.08] bg-card/35 p-6 backdrop-blur-sm sm:col-span-2 lg:col-span-1">
            <Shield className="h-9 w-9 text-primary" strokeWidth={1.5} />
            <h3 className="mt-4 font-semibold text-sky-50">{L.trust1t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{L.trust1b}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Zap className="h-3 w-3 text-primary" /> {L.trust1tag1}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <RefreshCw className="h-3 w-3 text-sky-400" /> {L.trust1tag2}
              </span>
            </div>
          </article>
          <article className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-primary/[0.08] to-transparent p-6 backdrop-blur-sm">
            <Sparkles className="h-9 w-9 text-cyan-400" strokeWidth={1.5} />
            <h3 className="mt-4 font-semibold text-sky-50">{L.trust2t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{L.trust2b}</p>
          </article>
          <article className="rounded-2xl border border-dashed border-primary/25 bg-black/20 p-6 backdrop-blur-sm sm:col-span-2 lg:col-span-1">
            <Shuffle className="h-9 w-9 text-fuchsia-400" strokeWidth={1.5} />
            <h3 className="mt-4 font-semibold text-sky-50">{L.trust3t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{L.trust3b}</p>
          </article>
        </section>

        <section className="relative z-[1] mx-auto mt-20 max-w-5xl overflow-hidden rounded-3xl border border-white/[0.1] sm:mt-28">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/25 via-slate-950/90 to-background" />
          <div
            className="pointer-events-none absolute -right-24 top-0 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -left-20 bottom-0 h-56 w-56 rounded-full bg-primary/20 blur-3xl"
            aria-hidden
          />

          <div className="relative grid gap-10 p-8 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-12 sm:p-12 md:p-14">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-sky-50 sm:text-3xl md:text-[2rem] md:leading-tight">
                {L.finalTitle}
                <span className="mt-1 block text-xl font-semibold text-muted-foreground sm:text-2xl">
                  {L.finalSubtitle}
                </span>
              </h2>
              <p className="mt-4 max-w-md text-sm text-muted-foreground sm:text-base">{L.finalLead}</p>
            </div>
            <div className="flex flex-col gap-3 sm:min-w-[11rem]">
              {signedIn ? (
                <Button variant="cta" size="lg" className="w-full gap-2 rounded-full px-8" asChild>
                  <Link href="/dashboard">
                    {L.finalOpenApp}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button variant="cta" size="lg" className="w-full gap-2 rounded-full px-8 shadow-lg" asChild>
                    <Link href={dashboardHref}>
                      {L.finalGetStarted}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full rounded-full border-white/20 bg-black/30"
                    asChild
                  >
                    <Link href={loginHrefCta}>{L.finalLogIn}</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
