"use client";

import { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { GameCover } from "@/components/ui/game-cover";
import {
  Search,
  Grid3X3,
  List,
  Plus,
  Loader2,
  Clock,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Gamepad2,
  Tag,
  ArrowDownWideNarrow,
  LayoutGrid,
  X,
  Copy,
  Users,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, formatPlaytime } from "@/lib/utils";
import { AddGameDialog } from "@/components/library/add-game-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { ConnectPlatformBanner } from "@/components/layout/connect-platform-banner";
import { useLocale } from "@/components/locale-provider";
import { libraryUi } from "@/lib/locale-ui";
import { toast } from "sonner";
import { PLATFORM_META, libraryGameCardPlatformSwatchColor } from "@/lib/platforms";
import type { Platform } from "@prisma/client";
import {
  LIBRARY_GENRE_FILTER_OPTIONS,
  LIBRARY_THEME_FILTER_OPTIONS,
  LIBRARY_GAME_MODE_FILTER_OPTIONS,
  coerceLibraryGenreState,
} from "@/lib/library-filters";

interface LibraryGame {
  id: string;
  platform: string;
  playtimeMinutes: number;
  lastPlayedAt: string | null;
  platformGameId: string | null;
  game: {
    id: string;
    name: string;
    slug: string;
    coverUrl: string | null;
    genres: string[];
    gameModes: string[];
    avgMainStoryMinutes: number | null;
  };
}

interface LibraryResponse {
  entries: LibraryGame[];
  total: number;
  page: number;
  totalPages: number;
}

/** One row per game id — combined playtime; multiple store dots when you own the same title in more than one store. */
type LibraryRow = LibraryGame & { platforms: string[] };

function mergeLibraryEntriesByGameId(entries: LibraryGame[]): LibraryRow[] {
  const map = new Map<string, LibraryRow>();
  for (const e of entries) {
    const id = e.game.id;
    const cur = map.get(id);
    if (!cur) {
      map.set(id, { ...e, platforms: [e.platform] });
    } else {
      cur.platforms.push(e.platform);
      cur.playtimeMinutes += e.playtimeMinutes;
      if (e.lastPlayedAt && (!cur.lastPlayedAt || e.lastPlayedAt < e.lastPlayedAt)) {
        cur.lastPlayedAt = e.lastPlayedAt;
      }
      if (e.platform === "STEAM" && e.platformGameId) {
        cur.platform = "STEAM";
        cur.platformGameId = e.platformGameId;
      }
      if (!cur.game.coverUrl && e.game.coverUrl) {
        cur.game = { ...cur.game, coverUrl: e.game.coverUrl };
      }
    }
  }
  return Array.from(map.values());
}

const PLATFORMS = Object.entries(PLATFORM_META).map(([key, val]) => ({ key, label: val.label }));

const LIB_CACHE_PREFIX = "crosslib:library:";

function buildListParams(
  page: number,
  sortBy: string,
  debouncedSearch: string,
  platform: string,
  genre: string,
  theme: string,
  gameMode: string,
  duplicatesOnly: boolean
): URLSearchParams {
  const sp = new URLSearchParams({ page: String(page), sortBy });
  if (debouncedSearch) sp.set("search", debouncedSearch);
  if (platform !== "all") sp.set("platform", platform);
  if (genre !== "all") sp.set("genre", genre);
  if (theme !== "all") sp.set("theme", theme);
  if (gameMode !== "all") sp.set("gameMode", gameMode);
  if (duplicatesOnly) sp.set("duplicates", "1");
  return sp;
}

function readLibraryCache(sp: URLSearchParams): LibraryResponse | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(`${LIB_CACHE_PREFIX}${sp.toString()}`);
    if (!raw) return null;
    return JSON.parse(raw) as LibraryResponse;
  } catch {
    return null;
  }
}

function writeLibraryCache(sp: URLSearchParams, json: LibraryResponse) {
  try {
    sessionStorage.setItem(`${LIB_CACHE_PREFIX}${sp.toString()}`, JSON.stringify(json));
  } catch {
    // quota / private mode
  }
}

export function LibraryClient({
  showConnectBanner = false,
  connectedPlatforms,
}: {
  showConnectBanner?: boolean;
  connectedPlatforms: Platform[];
}) {
  const { locale } = useLocale();
  const L = libraryUi[locale];
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPage = Math.max(1, Number(searchParams.get("page") ?? "1"));
  const initialSearch = searchParams.get("search") ?? "";
  const initialPlatform = searchParams.get("platform") ?? "all";
  const genreQ = searchParams.get("genre");
  const initialGenre = coerceLibraryGenreState(genreQ ?? "all");
  const initialTheme = searchParams.get("theme") ?? "all";
  const initialGameMode = searchParams.get("gameMode") ?? "all";
  const initialSortBy = searchParams.get("sortBy") ?? "name";
  const duplicatesFromUrl = searchParams.get("duplicates") === "1";
  const searchInitialized = useRef(false);

  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [platform, setPlatform] = useState(initialPlatform);
  const [genre, setGenre] = useState(initialGenre);
  const [theme, setTheme] = useState(initialTheme);
  const [gameMode, setGameMode] = useState(initialGameMode);
  const [sortBy, setSortBy] = useState(initialSortBy);
  const [page, setPage] = useState(initialPage);
  const [pageJumpDraft, setPageJumpDraft] = useState("");

  const [data, setData] = useState<LibraryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const dataRef = useRef<LibraryResponse | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const coverRefreshTimersRef = useRef<number[]>([]);
  const libraryFetchGenRef = useRef(0);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  /** On mount, restore last list for this filter URL (back from a game) so the grid appears before the network. */
  useLayoutEffect(() => {
    const sp = buildListParams(
      page,
      sortBy,
      debouncedSearch,
      duplicatesFromUrl ? "all" : platform,
      genre,
      theme,
      gameMode,
      duplicatesFromUrl
    );
    const c = readLibraryCache(sp);
    if (c) {
      setData(c);
      dataRef.current = c;
      setLoading(false);
    }
  }, []);

  const genreFromUrl = searchParams.get("genre");
  const themeFromUrl = searchParams.get("theme");
  const gameModeFromUrl = searchParams.get("gameMode");
  useEffect(() => {
    setGenre(coerceLibraryGenreState(genreFromUrl ?? "all"));
    setTheme(themeFromUrl && themeFromUrl !== "" ? themeFromUrl : "all");
    setGameMode(gameModeFromUrl && gameModeFromUrl !== "" ? gameModeFromUrl : "all");
  }, [genreFromUrl, themeFromUrl, gameModeFromUrl]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      if (searchInitialized.current) {
        setPage(1);
      } else {
        searchInitialized.current = true;
      }
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (duplicatesFromUrl) setPlatform("all");
  }, [duplicatesFromUrl]);

  useEffect(() => {
    const sp = new URLSearchParams();
    if (page > 1) sp.set("page", String(page));
    if (debouncedSearch) sp.set("search", debouncedSearch);
    if (platform !== "all" && !duplicatesFromUrl) sp.set("platform", platform);
    if (genre !== "all") sp.set("genre", genre);
    if (theme !== "all") sp.set("theme", theme);
    if (gameMode !== "all") sp.set("gameMode", gameMode);
    if (sortBy !== "name") sp.set("sortBy", sortBy);
    if (duplicatesFromUrl) sp.set("duplicates", "1");
    const qs = sp.toString();
    router.replace(qs ? `/library?${qs}` : "/library", { scroll: false });
  }, [page, debouncedSearch, platform, genre, theme, gameMode, sortBy, duplicatesFromUrl, router]);

  const fetchLibrary = useCallback(async () => {
    coverRefreshTimersRef.current.forEach((id) => window.clearTimeout(id));
    coverRefreshTimersRef.current = [];

    const platQ = duplicatesFromUrl ? "all" : platform;
    const sp = buildListParams(page, sortBy, debouncedSearch, platQ, genre, theme, gameMode, duplicatesFromUrl);
    const queryString = sp.toString();
    libraryFetchGenRef.current += 1;
    const gen = libraryFetchGenRef.current;

    const hadData = dataRef.current != null;
    if (!hadData) setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/library?${queryString}`);
      const json = (await res.json()) as LibraryResponse & { error?: string };
      if (!res.ok) {
        if (!hadData) {
          setData(null);
          setLoadError(true);
        }
        toast.error(json.error ?? L.loadErr);
        return;
      }
      if (typeof json.total !== "number" || !Array.isArray(json.entries)) {
        if (!hadData) {
          setData(null);
          setLoadError(true);
        }
        toast.error(L.invalidResponse);
        return;
      }
      setData(json);
      writeLibraryCache(sp, json);

      const merged = mergeLibraryEntriesByGameId(json.entries);
      if (json.entries.length > 0 && merged.some((e) => !e.game.coverUrl)) {
        for (const delayMs of [2300, 6000]) {
          const tid = window.setTimeout(() => {
            if (gen !== libraryFetchGenRef.current) return;
            void (async () => {
              try {
                const res2 = await fetch(`/api/library?${queryString}`);
                const json2 = (await res2.json()) as LibraryResponse & { error?: string };
                if (!res2.ok || typeof json2.total !== "number" || !Array.isArray(json2.entries)) return;
                if (gen !== libraryFetchGenRef.current) return;
                setData(json2);
                writeLibraryCache(new URLSearchParams(queryString), json2);
              } catch {
                /* silent follow-up after IGDB background enrich */
              }
            })();
          }, delayMs);
          coverRefreshTimersRef.current.push(tid);
        }
      }
    } catch {
      if (!hadData) {
        setData(null);
        setLoadError(true);
      }
      toast.error(L.networkErr);
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, debouncedSearch, platform, genre, theme, gameMode, duplicatesFromUrl]);

  useEffect(() => {
    void fetchLibrary();
  }, [fetchLibrary]);

  useEffect(() => {
    return () => {
      coverRefreshTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    setPageJumpDraft("");
  }, [page]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }, [page]);

  const platformLabel =
    platform === "all"
      ? L.allPlatforms
      : (PLATFORM_META[platform as Platform]?.label ?? platform);
  const genreLabel = genre === "all" ? L.allGenres : genre;
  const themeLabel =
    theme === "all"
      ? ""
      : (LIBRARY_THEME_FILTER_OPTIONS.find((t) => t.value === theme)?.label ?? theme);
  const modeLabel =
    gameMode === "all"
      ? ""
      : (LIBRARY_GAME_MODE_FILTER_OPTIONS.find((m) => m.value === gameMode)?.label ?? gameMode);
  const sortLabel =
    sortBy === "playtime" ? L.mostPlayed : sortBy === "lastPlayed" ? L.recentlyPlayed : L.sortOptionNameAz;
  const viewLabel = duplicatesFromUrl ? L.multiStore : platformLabel;
  const facetSuffix =
    [themeLabel && `${L.themePrefix}: ${themeLabel}`, modeLabel && `${L.modePrefix}: ${modeLabel}`]
      .filter(Boolean)
      .join(" · ");
  const heroDescription =
    loadError && data == null
      ? L.loadFailedLine
      : showConnectBanner && loading && data == null
        ? L.emptyLibraryHint
        : loading && data == null
          ? L.loadingLibrary
          : data != null
            ? `${data.total.toLocaleString(locale === "tr" ? "tr-TR" : "en-US")} ${
                data.total === 1 ? L.gameLabelOne : L.gameLabelMany
              } · ${viewLabel} · ${genreLabel}${facetSuffix ? ` · ${facetSuffix}` : ""} · ${sortLabel}${
                data.totalPages > 1 ? L.pageOf(page, data.totalPages) : ""
              }`
            : showConnectBanner
              ? L.emptyLibraryHint
              : L.loadingLibrary;

  const activeFilterCount = [
    debouncedSearch.trim() ? 1 : 0,
    platform !== "all" ? 1 : 0,
    genre !== "all" ? 1 : 0,
    theme !== "all" ? 1 : 0,
    gameMode !== "all" ? 1 : 0,
    sortBy !== "name" ? 1 : 0,
    duplicatesFromUrl ? 1 : 0,
  ].reduce((a, b) => a + b, 0);
  const hasActiveFilters = activeFilterCount > 0;

  const resetFilters = useCallback(() => {
    setSearch("");
    setDebouncedSearch("");
    setPlatform("all");
    setGenre("all");
    setTheme("all");
    setGameMode("all");
    setSortBy("name");
    setPage(1);
    router.replace("/library", { scroll: false });
  }, [router]);

  const applyPageJump = useCallback(() => {
    if (!data) return;
    const raw = pageJumpDraft.trim();
    if (raw === "") return;
    const n = parseInt(raw, 10);
    if (Number.isNaN(n)) {
      setPageJumpDraft("");
      return;
    }
    const top = data.totalPages;
    const next = Math.min(Math.max(1, n), top);
    if (next === page) {
      setPageJumpDraft("");
    } else {
      setPage(next);
    }
    // Most jumps: `page` updates → useEffect clears the field. Same-page: cleared above.
  }, [data, page, pageJumpDraft]);

  const onPageJumpKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyPageJump();
    }
  };

  const displayEntries = useMemo(
    () => (data ? mergeLibraryEntriesByGameId(data.entries) : []),
    [data]
  );

  const selectTriggerClass =
    "h-10 w-full rounded-xl border border-border/45 bg-background/40 text-sm font-medium shadow-sm backdrop-blur-sm transition-all hover:border-border/80 hover:bg-background/60 focus:ring-2 focus:ring-primary/20 data-[state=open]:border-primary/40 data-[state=open]:ring-2 data-[state=open]:ring-primary/15";

  return (
    <div className="space-y-8 sm:space-y-10">
      {showConnectBanner ? (
        <ConnectPlatformBanner variant="library" />
      ) : null}
      {/* Hero — matches dashboard overview band */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-primary/[0.12] via-card/40 to-card p-6 shadow-2xl shadow-black/30 sm:p-8 md:p-10">
        <div className="pointer-events-none absolute -right-24 -top-32 h-72 w-72 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,hsl(215,90%,58%,0.12),transparent)]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 max-w-2xl space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary/80">{L.collectionEyebrow}</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-[2.4rem] md:leading-tight">{L.pageTitle}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{heroDescription}</p>
          </div>
          <div className="shrink-0">
            <Button variant="cta" onClick={() => setAddOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              {L.addGames}
            </Button>
          </div>
        </div>
      </section>

      {/* Search & filters — toolbar layout */}
      <Card className="overflow-hidden border-border/45 bg-gradient-to-b from-card/95 to-card/40 shadow-xl shadow-black/25">
        <div className="flex flex-col gap-3 border-b border-border/40 bg-card/30 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/50 bg-primary/10 text-primary shadow-inner shadow-primary/5">
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight sm:text-base">{L.findFilterTitle}</h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                {L.findFilterLead}{" "}
                <span className="font-semibold text-foreground/95">{L.resetFiltersBold}</span> {L.findFilterTail}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2">
            {hasActiveFilters && (
              <Badge
                variant="secondary"
                className="h-7 border border-primary/30 bg-primary/15 px-2.5 text-[11px] font-semibold tabular-nums text-primary"
              >
                {L.activeFilters(activeFilterCount)}
              </Badge>
            )}
          </div>
        </div>

        <CardContent className="space-y-5 p-4 sm:space-y-6 sm:p-6">
          {/* Primary search — full width, elevated */}
          <div className="group relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary/80"
              strokeWidth={2}
            />
            <Input
              placeholder={L.searchPh}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-12 rounded-xl border-border/50 bg-background/50 pl-11 pr-10 text-[15px] shadow-[inset_0_1px_2px_hsl(0,0%,0%,0.15)] backdrop-blur-md transition-all placeholder:text-muted-foreground/70 focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/20"
            />
            {search.length > 0 && (
              <button
                type="button"
                onClick={() => { setSearch(""); setDebouncedSearch(""); }}
                className="absolute right-2 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
                aria-label={L.clearSearch}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="h-px w-full bg-gradient-to-r from-transparent via-border/60 to-transparent" aria-hidden />

          <div className="grid gap-3 sm:max-w-md sm:grid-cols-1">
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Copy className="h-3 w-3 text-primary/70" />
                {L.showLabel}
              </label>
              <Select
                value={duplicatesFromUrl ? "duplicates" : "all"}
                onValueChange={(v) => {
                  const toDup = v === "duplicates";
                  if (toDup) {
                    setPlatform("all");
                  }
                  setPage(1);
                  const plat = toDup ? "all" : platform;
                  const sp = buildListParams(1, sortBy, debouncedSearch, plat, genre, theme, gameMode, toDup);
                  const qs = sp.toString();
                  router.replace(qs ? `/library?${qs}` : "/library", { scroll: false });
                }}
              >
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{L.allGames}</SelectItem>
                  <SelectItem value="duplicates">{L.duplicatesOnly}</SelectItem>
                </SelectContent>
              </Select>
              {duplicatesFromUrl && (
                <p className="text-[10px] text-muted-foreground/90 sm:text-xs">{L.duplicatesPlatformOffHint}</p>
              )}
            </div>
          </div>

          {/* Filter row — labeled controls */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6 xl:items-end xl:gap-3">
            <div className="space-y-2 sm:col-span-1 xl:col-span-1">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Gamepad2 className="h-3 w-3 text-primary/70" />
                {L.filterLabelPlatform}
              </label>
              <Select value={platform} onValueChange={(v) => { setPlatform(v); setPage(1); }}>
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue placeholder={L.allPlatforms} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{L.allPlatforms}</SelectItem>
                  {PLATFORMS.map((p) => (
                    <SelectItem key={p.key} value={p.key}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-1 xl:col-span-1">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Tag className="h-3 w-3 text-primary/70" />
                {L.filterLabelGenre}
              </label>
              <Select value={genre} onValueChange={(v) => { setGenre(v); setPage(1); }}>
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue placeholder={L.allGenres} />
                </SelectTrigger>
                <SelectContent className="max-h-[min(60vh,320px)]">
                  <SelectItem value="all">{L.allGenres}</SelectItem>
                  {LIBRARY_GENRE_FILTER_OPTIONS.map((g) => (
                    <SelectItem key={g.value} value={g.value}>
                      {g.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-1 xl:col-span-1">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3 w-3 text-violet-400/80" />
                {L.filterLabelTheme}
              </label>
              <Select value={theme} onValueChange={(v) => { setTheme(v); setPage(1); }}>
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue placeholder={L.allThemes} />
                </SelectTrigger>
                <SelectContent className="max-h-[min(60vh,320px)]">
                  <SelectItem value="all">{L.allThemes}</SelectItem>
                  {LIBRARY_THEME_FILTER_OPTIONS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-1 xl:col-span-1">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Users className="h-3 w-3 text-sky-400/80" />
                {L.filterLabelPlayers}
              </label>
              <Select value={gameMode} onValueChange={(v) => { setGameMode(v); setPage(1); }}>
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue placeholder={L.playersAny} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{L.playersAny}</SelectItem>
                  {LIBRARY_GAME_MODE_FILTER_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-1 xl:col-span-1">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <ArrowDownWideNarrow className="h-3 w-3 text-primary/70" />
                {L.filterLabelSort}
              </label>
              <Select value={sortBy} onValueChange={(v) => { setSortBy(v); setPage(1); }}>
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name">{L.sortOptionNameAz}</SelectItem>
                  <SelectItem value="playtime">{L.mostPlayed}</SelectItem>
                  <SelectItem value="lastPlayed">{L.recentlyPlayed}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-1 xl:col-span-1">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <LayoutGrid className="h-3 w-3 text-primary/70" />
                {L.filterLabelLayout}
              </label>
              <div className="flex h-10 rounded-xl border border-border/45 bg-background/30 p-0.5 shadow-inner">
                <Button
                  type="button"
                  variant={view === "grid" ? "secondary" : "ghost"}
                  size="icon"
                  onClick={() => setView("grid")}
                  className={cn(
                    "h-9 min-w-0 flex-1 rounded-lg shadow-none",
                    view === "grid" && "bg-primary/15 text-foreground"
                  )}
                  title={L.gridView}
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant={view === "list" ? "secondary" : "ghost"}
                  size="icon"
                  onClick={() => setView("list")}
                  className={cn(
                    "h-9 min-w-0 flex-1 rounded-lg shadow-none",
                    view === "list" && "bg-primary/15 text-foreground"
                  )}
                  title={L.listView}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {hasActiveFilters && (
            <div
              className={cn(
                "flex flex-col gap-3 rounded-xl border-2 border-primary/40 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent px-4 py-3.5 shadow-md shadow-primary/10",
                "sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              )}
            >
              <div className="flex min-w-0 items-start gap-3 sm:items-center">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-background/50 text-primary shadow-sm">
                  <SlidersHorizontal className="h-5 w-5" strokeWidth={2} />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {L.filtersSummary(activeFilterCount)}
                  </p>
                  <p className="text-xs leading-snug text-muted-foreground">{L.resetFiltersExplanation}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="default"
                onClick={resetFilters}
                className="h-11 shrink-0 gap-2 border-2 border-primary/50 bg-background px-5 text-sm font-semibold shadow-sm hover:bg-primary/25 hover:border-primary"
              >
                <RotateCcw className="h-4 w-4" />
                {L.resetAllFiltersButton}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Content */}
      {loading && data == null && showConnectBanner ? (
        <Card className="border-dashed border-primary/20 bg-primary/[0.04]">
          <CardContent className="flex min-h-[36vh] flex-col items-center justify-center gap-3 py-14 text-center sm:py-16">
            <Gamepad2 className="h-12 w-12 text-primary/50" strokeWidth={1.25} />
            <p className="max-w-md text-base font-medium text-foreground">{L.libraryEmptyTitle}</p>
            <p className="max-w-md text-sm text-muted-foreground">
              {L.emptySyncBefore}{" "}
              <span className="font-medium text-foreground/90">{L.addGames}</span> {L.emptySyncAfter}
            </p>
            <Button asChild variant="cta" className="mt-2 gap-2 rounded-full">
              <Link href="/connect">{L.connectPlatformShort}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : loading && data == null ? (
        <div className="flex min-h-[42vh] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/50 bg-card/20">
          <Loader2 className="h-8 w-8 animate-spin text-primary/60" />
          <p className="text-sm text-muted-foreground">{L.loadingLibrary}</p>
        </div>
      ) : loadError && data == null ? (
        <Card className="border-destructive/25 bg-destructive/[0.06]">
          <CardContent className="flex min-h-[36vh] flex-col items-center justify-center gap-4 py-14 text-center">
            <p className="text-muted-foreground">{L.loadWrong}</p>
            <Button type="button" variant="cta" onClick={() => void fetchLibrary()}>
              {L.tryAgain}
            </Button>
          </CardContent>
        </Card>
      ) : data != null && data.total === 0 && !hasActiveFilters ? (
        <Card className="border-dashed border-primary/20 bg-primary/[0.04]">
          <CardContent className="py-14 text-center sm:py-16">
            <p className="mb-2 font-medium text-foreground">{L.libraryEmptyTitle}</p>
            <p className="mb-6 text-sm text-muted-foreground">{L.emptyZeroDesc}</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button asChild variant="cta" className="gap-2 rounded-full">
                <Link href="/connect">{L.connectPlatformShort}</Link>
              </Button>
              <Button variant="outline" onClick={() => setAddOpen(true)} className="gap-2 rounded-full border-white/20">
                <Plus className="h-4 w-4" strokeWidth={2.2} />
                {L.addGames}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : data?.entries.length === 0 ? (
        <Card className="border-dashed border-primary/20 bg-primary/[0.04]">
          <CardContent className="py-14 text-center sm:py-16">
            <p className="mb-2 text-muted-foreground">{L.noFilterResultsTitle}</p>
            <p className="mb-6 text-sm text-muted-foreground/80">{L.noFilterResultsHint}</p>
            <Button variant="cta" onClick={() => setAddOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              {L.addGames}
            </Button>
          </CardContent>
        </Card>
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
          {displayEntries.map((entry) => (
            <Link
              key={entry.game.id}
              href={`/library/${entry.game.id}`}
              className="block h-full min-w-0"
            >
              <div
                className={cn(
                  "group flex h-full min-h-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-border/50",
                  "bg-gradient-to-b from-card/90 to-card/30 shadow-md shadow-black/20",
                  "transition-all duration-200",
                  "hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10"
                )}
              >
                <div className="relative aspect-[3/4] shrink-0 bg-muted/80">
                  <GameCover
                    src={entry.game.coverUrl}
                    alt={entry.game.name}
                    steamAppId={entry.platform === "STEAM" ? entry.platformGameId : null}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
                    className="transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute right-1.5 top-1.5 flex max-w-[calc(100%-0.5rem)] flex-wrap justify-end gap-0.5">
                    {([...new Set(entry.platforms)] as Platform[]).map((p) => {
                      const meta = PLATFORM_META[p];
                      return (
                        <div
                          key={p}
                          className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40 shadow-sm"
                          style={{ backgroundColor: libraryGameCardPlatformSwatchColor(p) }}
                          title={meta?.label}
                        />
                      );
                    })}
                  </div>
                </div>
                <div className="flex min-h-0 min-w-0 flex-1 flex-col border-t border-border/40 p-2.5">
                  <p className="line-clamp-2 text-xs font-medium leading-snug [overflow-wrap:anywhere] sm:text-[13px]">
                    {entry.game.name}
                  </p>
                  <div className="min-h-0 flex-1" aria-hidden />
                  <p className="shrink-0 text-[10px] text-muted-foreground sm:text-xs">{formatPlaytime(entry.playtimeMinutes)}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="space-y-2 sm:space-y-3">
          {displayEntries.map((entry) => {
            return (
              <Link key={entry.game.id} href={`/library/${entry.game.id}`} className="block">
                <div
                  className={cn(
                    "group flex cursor-pointer items-center gap-3 rounded-2xl border border-border/50 p-3 sm:gap-4 sm:p-4",
                    "bg-gradient-to-r from-card/80 to-card/30 transition-all duration-200",
                    "hover:-translate-y-px hover:border-primary/25 hover:shadow-md hover:shadow-primary/5"
                  )}
                >
                  <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-lg border border-border/40 bg-muted/80 sm:h-16 sm:w-12">
                    <GameCover
                      src={entry.game.coverUrl}
                      alt={entry.game.name}
                      steamAppId={entry.platform === "STEAM" ? entry.platformGameId : null}
                      sizes="48px"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium sm:text-base">{entry.game.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {([...new Set(entry.platforms)] as Platform[]).map((p) => {
                        const platformMeta = PLATFORM_META[p];
                        return (
                          <span
                            key={p}
                            className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-white sm:text-xs"
                            style={{ backgroundColor: libraryGameCardPlatformSwatchColor(p) }}
                          >
                            {platformMeta?.label}
                          </span>
                        );
                      })}
                      {entry.game.genres.slice(0, 2).map((g) => (
                        <Badge key={g} variant="secondary" className="px-1.5 py-0 text-[10px] sm:text-xs">
                          {g}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground sm:text-sm">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      {formatPlaytime(entry.playtimeMinutes)}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination: modern toolbar — nav + counter + jump */}
      {data && data.totalPages > 1 && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-center gap-2",
            "rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-card/30 px-2 py-2.5",
            "shadow-[0_1px_0_0_hsla(0,0%,100%,0.04)_inset,0_8px_32px_-16px_rgba(0,0,0,0.55)]",
            "backdrop-blur-sm sm:gap-2.5 sm:px-3 sm:py-3"
          )}
        >
          <div
            className="inline-flex items-stretch overflow-hidden rounded-xl border border-border/35 bg-gradient-to-b from-white/[0.02] to-transparent p-0.5 shadow-sm"
            role="toolbar"
            aria-label={L.pageNav}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={page === 1}
              title={L.firstPage}
              onClick={() => setPage(1)}
              className={cn(
                "h-8 gap-1 rounded-l-lg rounded-r-none border-0 border-r border-border/25 px-2.5 text-[11px] font-medium text-foreground/85",
                "hover:bg-primary/10 hover:text-primary",
                "disabled:opacity-30"
              )}
            >
              <ChevronsLeft className="h-3.5 w-3.5 opacity-80" />
              <span className="hidden min-[400px]:inline">{L.paginationFirst}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={page === 1}
              title={L.prevPage}
              onClick={() => setPage((p) => p - 1)}
              className={cn(
                "h-8 gap-1 rounded-none border-0 border-r border-border/25 px-2.5 text-[11px] font-medium text-foreground/85",
                "hover:bg-primary/10 hover:text-primary",
                "disabled:opacity-30"
              )}
            >
              <ChevronLeft className="h-3.5 w-3.5 opacity-80" />
              <span className="hidden min-[400px]:inline">{L.paginationPrev}</span>
            </Button>
            <div
              className="flex h-8 min-w-[3.5rem] shrink-0 select-none items-center justify-center border-x border-border/25 bg-primary/[0.1] px-2 text-xs font-semibold tabular-nums text-foreground/95"
              aria-live="polite"
              aria-atomic
            >
              {page}
              <span className="mx-0.5 font-normal text-muted-foreground/80">/</span>
              {data.totalPages}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={page >= data.totalPages}
              title={L.nextPage}
              onClick={() => setPage((p) => p + 1)}
              className={cn(
                "h-8 gap-1 rounded-none border-0 border-r border-border/25 px-2.5 text-[11px] font-medium text-foreground/85",
                "hover:bg-primary/10 hover:text-primary",
                "disabled:opacity-30"
              )}
            >
              <span className="hidden min-[400px]:inline">{L.paginationNext}</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-80" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={page >= data.totalPages}
              title={L.lastPage}
              onClick={() => setPage(data.totalPages)}
              className={cn(
                "h-8 gap-1 rounded-l-none rounded-r-lg border-0 px-2.5 text-[11px] font-medium text-foreground/85",
                "hover:bg-primary/10 hover:text-primary",
                "disabled:opacity-30"
              )}
            >
              <span className="hidden min-[400px]:inline">{L.paginationLast}</span>
              <ChevronsRight className="h-3.5 w-3.5 opacity-80" />
            </Button>
          </div>

          <div
            className={cn(
              "flex h-8 shrink-0 items-stretch overflow-hidden rounded-xl border border-primary/30",
              "bg-gradient-to-r from-primary/[0.08] to-cyan-500/[0.06]",
              "p-0.5 pl-1 shadow-sm shadow-primary/5",
              "focus-within:border-primary/45 focus-within:ring-2 focus-within:ring-primary/20"
            )}
            role="group"
            aria-label={L.jumpToPage}
          >
            <Input
              id="library-page-jump"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="off"
              value={pageJumpDraft}
              onChange={(e) => setPageJumpDraft(e.target.value.replace(/\D/g, ""))}
              onKeyDown={onPageJumpKeyDown}
              onBlur={applyPageJump}
              aria-label={L.pageNumber}
              className="h-7 w-9 min-w-0 border-0 bg-transparent px-0.5 text-center text-xs font-semibold tabular-nums text-foreground placeholder:text-muted-foreground/40 focus-visible:ring-0 focus-visible:ring-offset-0"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 rounded-lg bg-primary/15 px-2.5 text-[10px] font-semibold uppercase tracking-wide text-primary hover:bg-primary/25 hover:text-primary"
              onClick={applyPageJump}
            >
              {L.paginationGo}
            </Button>
          </div>
        </div>
      )}

      <AddGameDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdded={fetchLibrary}
        connectedPlatforms={connectedPlatforms}
      />
    </div>
  );
}
