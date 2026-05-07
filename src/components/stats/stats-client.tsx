"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  Clock,
  Copy,
  BarChart3,
  Layers,
  Sparkles,
  RefreshCw,
  Library,
  ListOrdered,
  TrendingUp,
  Percent,
  PieChart as PieChartIconLucide,
  Timer,
  Table2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConnectPlatformBanner } from "@/components/layout/connect-platform-banner";
import { useLocale } from "@/components/locale-provider";
import { statsUi } from "@/lib/locale-ui";
import { formatPlaytime, parseResponseJson } from "@/lib/utils";
import { PLATFORM_META } from "@/lib/platforms";
import type { Platform } from "@prisma/client";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
} from "recharts";

/** No hover overlay — Recharts default cursor band darkens the chart */
const TOOLTIP_COMMON = {
  cursor: false as const,
  wrapperStyle: { outline: "none" as const },
  contentStyle: {
    background: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "10px",
    fontSize: 12,
  },
};

interface StatsData {
  totalGamesInLibrary: number;
  libraryRowCount: number;
  totalGamesPlaytimeScope: number;
  totalPlaytimeMinutes: number;
  neverPlayed: number;
  gamesPlayedInScope: number;
  gamesOnMultipleStores: number;
  avgPlaytimeMinutesAmongPlayed: number | null;
  avgPlaytimeMinutesPerScopedGame: number | null;
  genreBreakdown: { genre: string; count: number }[];
  genreTable: { rank: number; genre: string; count: number; pctLibrary: number }[];
  platformInventoryTable: { platform: string; label: string; rows: number; pctRows: number }[];
  playtimeByScopedPlatform: {
    platform: string;
    label: string;
    minutes: number;
    pctOfScopedPlaytime: number;
  }[];
  gameModeBreakdown: { mode: string; count: number }[];
  platformBreakdown: { platform: string; count: number }[];
  monthlyActivitySeries: { monthKey: string; monthLabel: string; gamesActive: number }[];
  topPlayed: {
    playtimeMinutes: number;
    platform: string;
    game: { id: string; name: string; coverUrl: string | null; slug: string };
  }[];
  statsPlaytimePlatforms: string[];
  statsPlaytimePlatformsCustomized?: boolean;
  /** Connected vs disconnected-but-remembered banner chips (ordered). */
  libraryBannerChips: { platform: string; connected: boolean }[];
}

function formatModeLabel(mode: string) {
  return mode
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

type GenreSort = { key: "games" | "pct"; dir: "asc" | "desc" };
type PlatformSort = { key: "platform" | "rows" | "pct"; dir: "asc" | "desc" };

export function StatsClient({ showConnectBanner = false }: { showConnectBanner?: boolean } = {}) {
  const { locale } = useLocale();
  const S = statsUi[locale];
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [genreSort, setGenreSort] = useState<GenreSort>({ key: "games", dir: "desc" });
  const [platformSort, setPlatformSort] = useState<PlatformSort>({ key: "rows", dir: "desc" });

  const sortedGenreRows = useMemo(() => {
    if (!data?.genreTable?.length) return [];
    const rows = [...data.genreTable];
    const mul = genreSort.dir === "desc" ? -1 : 1;
    rows.sort((a, b) => {
      const va = genreSort.key === "games" ? a.count : a.pctLibrary;
      const vb = genreSort.key === "games" ? b.count : b.pctLibrary;
      return mul * (va - vb);
    });
    return rows.map((row, i) => ({ ...row, rank: i + 1 }));
  }, [data?.genreTable, genreSort]);

  function toggleGenreSort(key: "games" | "pct") {
    setGenreSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }
    );
  }

  const sortedPlatformRows = useMemo(() => {
    if (!data?.platformInventoryTable?.length) return [];
    const rows = [...data.platformInventoryTable];
    const cmp = platformSort.dir === "desc" ? -1 : 1;
    rows.sort((a, b) => {
      if (platformSort.key === "rows") return cmp * (a.rows - b.rows);
      if (platformSort.key === "pct") return cmp * (a.pctRows - b.pctRows);
      return cmp * a.label.localeCompare(b.label);
    });
    return rows;
  }, [data?.platformInventoryTable, platformSort]);

  function togglePlatformSort(key: "platform" | "rows" | "pct") {
    setPlatformSort((prev) => {
      if (prev.key !== key) {
        return { key, dir: key === "platform" ? "asc" : "desc" };
      }
      return { key, dir: prev.dir === "desc" ? "asc" : "desc" };
    });
  }

  const load = useCallback(async () => {
    setLoadError(null);
    const statsRes = await fetch("/api/stats");
    const statsPayload = await parseResponseJson<StatsData & { error?: string }>(statsRes);
    if (!statsPayload) {
      setLoadError("Statistics unavailable — empty or invalid response");
      setLoading(false);
      return;
    }
    if (!statsRes.ok || statsPayload.error) {
      setLoadError(statsPayload.error ?? `Statistics failed (${statsRes.status})`);
      setLoading(false);
      return;
    }

    setData(statsPayload);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (showConnectBanner) {
      setLoading(false);
      setLoadError(null);
      setData(null);
      return;
    }
    void load();
  }, [load, showConnectBanner]);

  const platformData = useMemo(() => {
    if (!data) return [];
    return data.platformBreakdown
      .map((p) => ({
        name: PLATFORM_META[p.platform as Platform]?.label ?? p.platform,
        value: p.count,
        color: PLATFORM_META[p.platform as Platform]?.color ?? "#888",
      }))
      .sort((a, b) => b.value - a.value);
  }, [data]);

  const scopeSummary = useMemo(() => {
    if (!data) return "";
    return data.statsPlaytimePlatforms
      .map((p) => PLATFORM_META[p as Platform]?.label ?? p)
      .join(" · ");
  }, [data]);

  const maxModeCount = useMemo(() => {
    if (!data?.gameModeBreakdown.length) return 1;
    return Math.max(...data.gameModeBreakdown.map((x) => x.count), 1);
  }, [data]);

  if (showConnectBanner) {
    return (
      <div className="space-y-6">
        <ConnectPlatformBanner variant="stats" />
        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-border/55 bg-card/25 px-6 py-12 text-center">
          <BarChart3 className="mb-4 h-10 w-10 text-muted-foreground/45" strokeWidth={1.25} />
          <p className="max-w-md text-base font-medium text-foreground">{S.noStatsTitle}</p>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{S.noStatsLead}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center py-16">
        <p className="text-sm text-muted-foreground">{S.loading}</p>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="max-w-md text-sm text-muted-foreground">
          {loadError ?? S.loadFailedFallback}
        </p>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          onClick={() => {
            setLoading(true);
            void load();
          }}
        >
          <RefreshCw className="h-4 w-4" />
          {S.retry}
        </Button>
      </div>
    );
  }

  const pctPlayedScoped =
    data.totalGamesPlaytimeScope > 0
      ? Math.round((data.gamesPlayedInScope / data.totalGamesPlaytimeScope) * 100)
      : null;

  const overviewTiles: {
    label: string;
    sub?: string;
    value: string;
    icon: LucideIcon;
    accent?: string;
  }[] = [
    {
      label: "Games owned",
      sub: "Unique games (all stores)",
      value: data.totalGamesInLibrary.toLocaleString(),
      icon: Library,
      accent: "from-violet-500/15 to-transparent",
    },
    {
      label: "Store listings",
      sub: "Library rows — one per storefront copy; duplicate buys across platforms each add a row",
      value: data.libraryRowCount.toLocaleString(),
      icon: ListOrdered,
      accent: "from-cyan-500/12 to-transparent",
    },
    {
      label: "Total playtime",
      sub: `Scoped: ${scopeSummary}`,
      value: formatPlaytime(data.totalPlaytimeMinutes),
      icon: Clock,
      accent: "from-sky-500/15 to-transparent",
    },
    {
      label: "Unplayed",
      sub: "0h on scoped stores",
      value: `${data.neverPlayed.toLocaleString()} games`,
      icon: Timer,
      accent: "from-amber-500/12 to-transparent",
    },
    {
      label: "Duplicate buys",
      sub: "Titles owned on more than one storefront",
      value: data.gamesOnMultipleStores.toLocaleString(),
      icon: Copy,
      accent: "from-emerald-500/12 to-transparent",
    },
    {
      label: "Played",
      sub: "% of scoped games with playtime",
      value: pctPlayedScoped != null ? `${pctPlayedScoped}%` : "—",
      icon: Percent,
      accent: "from-fuchsia-500/12 to-transparent",
    },
    {
      label: "Avg / played game",
      sub: "Scoped stores only",
      value:
        data.avgPlaytimeMinutesAmongPlayed != null
          ? formatPlaytime(data.avgPlaytimeMinutesAmongPlayed)
          : "—",
      icon: TrendingUp,
      accent: "from-orange-500/10 to-transparent",
    },
    {
      label: "Avg / scoped game",
      sub: "Including unplayed",
      value:
        data.avgPlaytimeMinutesPerScopedGame != null
          ? formatPlaytime(data.avgPlaytimeMinutesPerScopedGame)
          : "—",
      icon: Sparkles,
      accent: "from-rose-500/10 to-transparent",
    },
  ];

  return (
    <div className="space-y-10">
      {showConnectBanner ? (
        <ConnectPlatformBanner variant="stats" />
      ) : null}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-slate-900/90 via-slate-950/80 to-slate-950 p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] md:p-6">
        <div className="pointer-events-none absolute -right-24 top-0 h-48 w-48 rounded-full bg-sky-500/10 blur-3xl" aria-hidden />
        <div className="relative max-w-2xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-sky-400/90">
            <Layers className="h-3.5 w-3.5" />
            {S.connectedEyebrow}
          </div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground md:text-xl">
            {S.hoursScopeTitle}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {S.hoursScopeLead}
          </p>
        </div>

        <div
          className="relative mt-5 flex flex-wrap gap-2 select-none"
          aria-label={S.chipsAria}
        >
          {data.libraryBannerChips.length === 0 ? (
            <p className="text-xs text-muted-foreground">{S.noLinkedYet}</p>
          ) : (
            data.libraryBannerChips.map(({ platform: p, connected }) => {
              const meta = PLATFORM_META[p as Platform];
              return (
                <span
                  key={p}
                  title={
                    connected ? undefined : S.disconnectedHint
                  }
                  className={[
                    "inline-flex cursor-default items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-[0_0_0_1px_rgba(255,255,255,0.04)]",
                    connected
                      ? "border-white/[0.12] bg-white/[0.06] text-foreground"
                      : "border-white/[0.06] bg-black/35 text-muted-foreground",
                  ].join(" ")}
                >
                  <span
                    className={["h-2 w-2 shrink-0 rounded-full ring-2 ring-black/40", connected ? "" : "opacity-45"].join(
                      " "
                    )}
                    style={
                      connected
                        ? {
                            backgroundColor: meta.color,
                            boxShadow: `0 0 12px 4px color-mix(in srgb, ${meta.color} 55%, transparent)`,
                          }
                        : { backgroundColor: meta.color }
                    }
                  />
                  {meta.label}
                </span>
              );
            })
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 xl:gap-4">
        {overviewTiles.map(({ label, sub, value, icon: Icon, accent }) => (
          <Card
            key={label}
            className={[
              "neon-card overflow-hidden border-white/[0.07] bg-gradient-to-br",
              accent ?? "from-white/[0.04] to-transparent",
            ].join(" ")}
          >
            <CardContent className="flex flex-col gap-2 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/30 ring-1 ring-white/10">
                  <Icon className="h-5 w-5 text-sky-400/90" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-bold tabular-nums leading-tight md:text-2xl">{value}</p>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
                  {sub ? <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground/85">{sub}</p> : null}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="neon-card border-white/[0.07] lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <BarChart3 className="h-4 w-4 text-violet-400" />
              {S.topGenres}
            </CardTitle>
            <CardDescription>{S.fullLibrary}</CardDescription>
          </CardHeader>
          <CardContent>
            {data.genreBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={data.genreBreakdown.slice(0, 10)}
                  layout="vertical"
                  margin={{ left: 8 }}
                  style={{ background: "transparent" }}
                >
                  <defs>
                    <linearGradient id="genreGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="hsl(263 70% 58%)" stopOpacity={0.85} />
                      <stop offset="100%" stopColor="hsl(199 90% 58%)" stopOpacity={0.65} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.6} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis
                    dataKey="genre"
                    type="category"
                    width={128}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <Tooltip {...TOOLTIP_COMMON} />
                  <Bar
                    dataKey="count"
                    fill="url(#genreGrad)"
                    radius={[0, 6, 6, 0]}
                    activeBar={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">{S.noGenreData}</p>
            )}
          </CardContent>
        </Card>

        <Card className="neon-card border-white/[0.07] lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <PieChartIconLucide className="h-4 w-4 text-emerald-400" />
              Games by platform
            </CardTitle>
            <CardDescription>{S.listingsPerStore}</CardDescription>
          </CardHeader>
          <CardContent>
            {platformData.length > 0 ? (
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <ResponsiveContainer width={200} height={200}>
                  <PieChart style={{ background: "transparent" }}>
                    <Pie
                      data={platformData}
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={86}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {platformData.map((entry, i) => (
                        <Cell key={`cell-${i}`} fill={entry.color} stroke="hsl(var(--background))" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      cursor={false}
                      wrapperStyle={{ outline: "none" }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length || !data) return null;
                        const pt = payload[0];
                        const raw = pt.payload as { name?: string; value?: number } | undefined;
                        const label = String(raw?.name ?? pt.name ?? "");
                        const value = Number(raw?.value ?? pt.value ?? 0);
                        const pctLib =
                          data.libraryRowCount > 0
                            ? ((value / data.libraryRowCount) * 100).toFixed(1)
                            : "0";
                        return (
                          <div className="rounded-lg border border-white/12 bg-card px-3 py-2 text-xs shadow-xl ring-1 ring-white/[0.06]">
                            <p className="font-semibold text-foreground">{label}</p>
                            <p className="mt-1 tabular-nums leading-snug text-muted-foreground">
                              {value.toLocaleString()} listings · {pctLib}% of all listings
                            </p>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="w-full space-y-2 sm:flex-1">
                  {platformData.map((p) => {
                    const pctLegend =
                      data.libraryRowCount > 0
                        ? ((p.value / data.libraryRowCount) * 100).toFixed(1)
                        : "0";
                    return (
                      <div key={p.name} className="flex items-center gap-2 rounded-lg px-1 py-0.5">
                        <div className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{p.name}</span>
                        <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                          {pctLegend}%
                        </span>
                        <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
                          {p.value}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">{S.noPlatformData}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="neon-card border-white/[0.07]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Table2 className="h-4 w-4 text-violet-400" />
              Genre leaderboard
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">{S.genreCol}</th>
                  <th className="py-2 pr-2 text-right">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-foreground"
                      onClick={() => toggleGenreSort("games")}
                    >
                      Games
                      {genreSort.key === "games" ? (
                        <span aria-hidden>{genreSort.dir === "desc" ? "↓" : "↑"}</span>
                      ) : null}
                    </button>
                  </th>
                  <th className="py-2 text-right">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-foreground"
                      onClick={() => toggleGenreSort("pct")}
                    >
                      % library
                      {genreSort.key === "pct" ? (
                        <span aria-hidden>{genreSort.dir === "desc" ? "↓" : "↑"}</span>
                      ) : null}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedGenreRows.map((row) => (
                  <tr key={row.genre} className="border-b border-white/[0.05] hover:bg-white/[0.03]">
                    <td className="py-2 pr-2 font-mono text-xs text-muted-foreground">{row.rank}</td>
                    <td className="py-2 pr-2 font-medium">{row.genre}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{row.count}</td>
                    <td className="py-2 text-right tabular-nums text-muted-foreground">{row.pctLibrary}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="neon-card border-white/[0.07]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Table2 className="h-4 w-4 text-emerald-400" />
              Store listings breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-2">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-foreground"
                      onClick={() => togglePlatformSort("platform")}
                    >
                      Platform
                      {platformSort.key === "platform" ? (
                        <span aria-hidden>{platformSort.dir === "desc" ? "↓" : "↑"}</span>
                      ) : null}
                    </button>
                  </th>
                  <th className="py-2 pr-2 text-right">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-foreground"
                      onClick={() => togglePlatformSort("rows")}
                    >
                      Listings
                      {platformSort.key === "rows" ? (
                        <span aria-hidden>{platformSort.dir === "desc" ? "↓" : "↑"}</span>
                      ) : null}
                    </button>
                  </th>
                  <th className="py-2 text-right">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-foreground"
                      onClick={() => togglePlatformSort("pct")}
                    >
                      % of all
                      {platformSort.key === "pct" ? (
                        <span aria-hidden>{platformSort.dir === "desc" ? "↓" : "↑"}</span>
                      ) : null}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedPlatformRows.map((row) => (
                  <tr key={row.platform} className="border-b border-white/[0.05] hover:bg-white/[0.03]">
                    <td className="py-2 pr-2">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: PLATFORM_META[row.platform as Platform]?.color ?? "#888",
                          }}
                        />
                        {row.label}
                      </span>
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums">{row.rows}</td>
                    <td className="py-2 text-right tabular-nums text-muted-foreground">{row.pctRows}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <Card className="neon-card border-white/[0.07]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">Game modes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {data.gameModeBreakdown.map(({ mode, count }) => (
              <div key={mode} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-foreground">{formatModeLabel(mode)}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">{count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500/80 to-sky-500/75 transition-[width]"
                    style={{ width: `${Math.max(4, (count / maxModeCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="neon-card relative overflow-hidden border-white/[0.07]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-sky-500/8 to-transparent" aria-hidden />
        <CardHeader className="relative pb-2">
          <CardTitle className="text-base font-semibold">Monthly activity</CardTitle>
        </CardHeader>
        <CardContent className="relative">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart
              data={data.monthlyActivitySeries}
              margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              style={{ background: "transparent" }}
            >
              <defs>
                <linearGradient id="monthAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(199 75% 52%)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="hsl(199 75% 52%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="hsl(var(--border))" opacity={0.45} vertical={false} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                tickLine={false}
                axisLine={{ stroke: "hsl(var(--border))" }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                allowDecimals={false}
                width={36}
                tickLine={false}
              />
              <Tooltip
                {...TOOLTIP_COMMON}
                formatter={(value: unknown) => {
                  const n = typeof value === "number" ? value : Number(value);
                  return [`${Number.isFinite(n) ? n : 0} games`, "Active"];
                }}
              />
              <Area
                type="monotone"
                dataKey="gamesActive"
                name="Games"
                stroke="hsl(199 72% 56%)"
                strokeWidth={2.5}
                fill="url(#monthAreaFill)"
                dot={{ r: 3, fill: "hsl(199 72% 56%)", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {data.topPlayed.length > 0 && (
        <Card className="neon-card border-white/[0.07]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Most played</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-black/15">
              {data.topPlayed.map((entry, i) => {
                const platformMeta = PLATFORM_META[entry.platform as Platform];
                return (
                  <Link key={`${entry.game.id}-${entry.platform}`} href={`/library/${entry.game.id}`}>
                    <div className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-white/[0.04] md:px-4 md:py-3">
                      <span className="w-7 text-center font-mono text-xs text-muted-foreground">{i + 1}</span>
                      <div className="relative h-11 w-8 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-white/10">
                        {entry.game.coverUrl && (
                          <Image
                            src={entry.game.coverUrl}
                            alt={entry.game.name}
                            fill
                            className="object-cover"
                            sizes="32px"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{entry.game.name}</p>
                        <p className="text-xs text-muted-foreground">{platformMeta?.label}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-sm tabular-nums text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 opacity-70" />
                        {formatPlaytime(entry.playtimeMinutes)}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
