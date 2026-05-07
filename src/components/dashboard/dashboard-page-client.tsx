"use client";

import Link from "next/link";
import {
  Plus,
  BarChart3,
  Library,
  Shuffle,
  Link2,
  Gamepad2,
  Clock,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConnectedAccountsGrid, type DashboardAccount } from "@/components/dashboard/connected-accounts-grid";
import { ConnectPlatformBanner } from "@/components/layout/connect-platform-banner";
import { useLocale } from "@/components/locale-provider";
import { dashboardCopy } from "@/lib/locale-ui";

export function DashboardPageClient({
  displayName,
  accountRows,
  platformCount,
  totalGames,
  totalHours,
  avgPerGameMins,
}: {
  displayName: string;
  accountRows: DashboardAccount[];
  platformCount: number;
  totalGames: number;
  totalHours: number;
  avgPerGameMins: number;
}) {
  const { locale } = useLocale();
  const d = dashboardCopy[locale];

  const statItems = [
    { label: d.statPlatforms, value: platformCount, sub: d.statPlatformsSub, href: "/connect", icon: Link2 },
    {
      label: d.statGames,
      value: totalGames.toLocaleString(locale === "tr" ? "tr-TR" : "en-US"),
      sub: d.statGamesSub,
      href: "/library",
      icon: Gamepad2,
    },
    {
      label: d.statPlaytime,
      value: totalHours > 0 ? `${totalHours}h` : "—",
      sub: d.statPlaytimeSub,
      href: "/stats",
      icon: Clock,
    },
    {
      label: d.statAvg,
      value: totalGames > 0 ? `${avgPerGameMins}m` : "—",
      sub: d.statAvgSub,
      href: "/stats",
      icon: Sparkles,
    },
  ] as const;

  const quickLinks = [
    { href: "/library", title: d.quickLibrary, desc: d.quickLibraryDesc, icon: Library },
    { href: "/recommend", title: d.quickGotd, desc: d.quickGotdDesc, icon: Shuffle },
    { href: "/stats", title: d.quickStats, desc: d.quickStatsDesc, icon: BarChart3 },
  ] as const;

  return (
    <div className="container max-w-6xl space-y-10 py-8 sm:space-y-12 sm:py-10">
      {platformCount === 0 ? <ConnectPlatformBanner variant="dashboard" /> : null}

      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-primary/[0.12] via-card/40 to-card p-6 shadow-2xl shadow-black/30 sm:p-8 md:p-10">
        <div className="pointer-events-none absolute -right-24 -top-32 h-72 w-72 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,hsl(215,90%,58%,0.12),transparent)]" />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 max-w-2xl space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-medium tracking-wide text-primary/90 sm:text-base">{d.welcomePrefix}</p>
              <h1 className="bg-gradient-to-br from-foreground via-foreground to-foreground/75 bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-4xl md:text-[2.65rem] md:leading-[1.12]">
                {displayName}
              </h1>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">{d.welcomeLead}</p>
          </div>
          <div className="shrink-0">
            <Link href="/connect">
              <Button variant="cta" className="gap-2">
                <Plus className="h-4 w-4" strokeWidth={2.2} />
                {d.connectPlatform}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {statItems.map(({ label, value, sub, href, icon: Icon }) => (
          <Link key={label} href={href} className="group block outline-none">
            <Card className="h-full border-border/50 bg-gradient-to-b from-card/90 to-card/30 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md hover:shadow-primary/5">
              <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border/50 bg-primary/5 text-primary">
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
                    {label}
                  </p>
                  <p className="mt-0.5 text-2xl font-bold tabular-nums leading-none tracking-tight sm:text-3xl group-hover:text-primary/95">
                    {value}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground/80">{sub}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div>
        <div className="mb-5 sm:mb-6">
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{d.quickAccess}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{d.quickAccessLead}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {quickLinks.map(({ href, title, desc, icon: Icon }) => (
            <Link key={href} href={href} className="group block">
              <Card className="h-full border-border/50 bg-gradient-to-b from-card/80 to-card/25 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lg hover:shadow-primary/5">
                <CardContent className="flex items-start justify-between gap-3 p-5 sm:p-6">
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/50 bg-primary/8 text-primary">
                      <Icon className="h-5 w-5" strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold tracking-tight group-hover:text-primary/95">{title}</p>
                      <p className="text-sm text-muted-foreground leading-snug">{desc}</p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground/40 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary/70" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-5 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{d.connectedTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{d.connectedLead}</p>
          </div>
          <Link href="/connect">
            <Button variant="ctaSubtle" className="shrink-0 gap-2">
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
              {d.addPlatform}
            </Button>
          </Link>
        </div>

        {accountRows.length === 0 ? (
          <Card className="border-dashed border-primary/20 bg-primary/[0.04]">
            <CardContent className="py-14 text-center sm:py-16">
              <p className="mb-2 text-muted-foreground">{d.emptyPlatforms}</p>
              <p className="mb-6 text-sm text-muted-foreground/80">{d.emptyPlatformsLead}</p>
              <Link href="/connect">
                <Button variant="cta" className="gap-2">
                  <Plus className="h-4 w-4" strokeWidth={2.2} />
                  {d.connectFirst}
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <ConnectedAccountsGrid accounts={accountRows} />
        )}
      </div>
    </div>
  );
}
