import { notFound, redirect } from "next/navigation";
import { db } from "@/server/db";
import { getAuthUserId } from "@/server/session";
import {
  mergeThisStubIfCanonicalExistsByName,
  mergeUnlinkedStubsByNameToCanonicalIgdb,
} from "@/lib/game-merge";
import { GameCover } from "@/components/ui/game-cover";
import { ImageLightbox } from "@/components/library/image-lightbox";
import { BackToLibraryButton } from "@/components/library/back-to-library-button";
import { GameLibraryOwnershipPanel } from "@/components/library/game-library-ownership-panel";
import { formatPlaytime, formatRelativeDate, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, Star, Calendar, Monitor, Gamepad2, ImageIcon, BookOpen, Tag, Sparkles } from "lucide-react";

interface Props {
  params: Promise<{ gameId: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { gameId } = await params;
  const game = await db.game.findUnique({ where: { id: gameId }, select: { name: true } });
  return { title: game?.name ?? "Game" };
}

async function fetchSteamRequirements(appid: string): Promise<{ minimum?: string; recommended?: string } | null> {
  try {
    const res = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appid}&filters=pc_requirements`,
      { next: { revalidate: 86400 } } // cache 24h
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, { success: boolean; data?: { pc_requirements?: { minimum?: string; recommended?: string } } }>;
    const appData = data[appid];
    if (!appData?.success) return null;
    return appData.data?.pc_requirements ?? null;
  } catch {
    return null;
  }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
}

export default async function GameDetailPage({ params }: Props) {
  const { gameId: urlGameId } = await params;
  const userId = await getAuthUserId();
  if (!userId) redirect(`/login?callbackUrl=${encodeURIComponent(`/library/${urlGameId}`)}`);

  let game = await db.game.findUnique({ where: { id: urlGameId } });

  if (!game) notFound();

  // Epic-only stub while Steam is already merged to IGDB: join into that row before IGDB runs.
  const relinkedId = await mergeThisStubIfCanonicalExistsByName(userId, {
    id: game.id,
    name: game.name,
    igdbId: game.igdbId,
  });
  if (relinkedId) {
    const g = await db.game.findUnique({ where: { id: relinkedId } });
    if (g) game = g;
  }

  if (process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET) {
    try {
      const {
        fetchIgdbGameBySteamAppId,
        searchIgdbGames,
        enrichExistingGameFromRaw,
        pickIgdbSearchMatch,
        IGDB_CATALOG_SEARCH_LIMIT,
      } = await import("@/lib/igdb");
      const anySteam = await db.libraryEntry.findFirst({
        where: { userId, gameId: game.id, platform: "STEAM" },
        select: { platformGameId: true },
      });
      const exactSteamMatch = anySteam?.platformGameId
        ? await fetchIgdbGameBySteamAppId(anySteam.platformGameId)
        : null;
      const searchCandidates = !exactSteamMatch && !game.igdbId
        ? await searchIgdbGames(game.name, IGDB_CATALOG_SEARCH_LIMIT)
        : [];
      const fallbackMatch =
        !exactSteamMatch && !game.igdbId
          ? pickIgdbSearchMatch({ name: game.name, slug: game.slug }, searchCandidates)
          : null;
      const match = exactSteamMatch ?? fallbackMatch;
      if (match && game.igdbId !== match.id) {
        game = await enrichExistingGameFromRaw(game.id, match, game.coverUrl);
      }
    } catch {
      // Keep the local platform data if IGDB is temporarily unavailable.
    }
  }

  if (game.igdbId != null) {
    await mergeUnlinkedStubsByNameToCanonicalIgdb(userId, {
      id: game.id,
      name: game.name,
      igdbId: game.igdbId,
    });
  }

  if (game.id !== urlGameId) {
    redirect(`/library/${game.id}`);
  }

  const entries = await db.libraryEntry.findMany({
    where: { userId, gameId: game.id },
    select: {
      id: true,
      platform: true,
      playtimeMinutes: true,
      lastPlayedAt: true,
      platformGameId: true,
      platformAccount: { select: { displayName: true } },
    },
  });

  const steamEntry = entries.find((e) => e.platform === "STEAM");

  const totalPlaytime = entries.reduce((s, e) => s + e.playtimeMinutes, 0);
  const lastPlayed = entries
    .map((e) => e.lastPlayedAt)
    .filter(Boolean)
    .sort((a, b) => (b?.getTime() ?? 0) - (a?.getTime() ?? 0))[0];

  // Fetch system requirements for Steam games
  let sysReqs: { minimum?: string; recommended?: string } | null = null;

  if (steamEntry?.platformGameId) {
    // Check DB cache first
    if (game.pcRequirements) {
      sysReqs = game.pcRequirements as { minimum?: string; recommended?: string };
    } else {
      sysReqs = await fetchSteamRequirements(steamEntry.platformGameId);
      if (sysReqs) {
        // Cache in DB (fire and forget)
        db.game.update({ where: { id: game.id }, data: { pcRequirements: sysReqs } }).catch(() => {});
      }
    }
  }

  const steamAppId = steamEntry?.platformGameId ?? null;
  const coverLightboxSrc = game.coverUrl ?? (steamAppId ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/library_600x900.jpg` : null);

  const coverWrapperClass = cn(
    "relative w-40 sm:w-48 md:w-52 aspect-[3/4] overflow-hidden rounded-2xl",
    "border border-border/50 bg-muted/30 shadow-2xl shadow-black/30 ring-1 ring-white/[0.06]"
  );

  return (
    <div className="container max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-5">
        <BackToLibraryButton />
      </div>

      {/* Hero — matches Library band */}
      <section className="relative mb-8 overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-primary/[0.12] via-card/40 to-card p-6 shadow-2xl shadow-black/30 sm:p-8 md:p-10">
        <div className="pointer-events-none absolute -right-24 -top-32 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,hsl(215,90%,58%,0.1),transparent)]" />

        <div className="relative flex flex-col items-center gap-8 md:flex-row md:items-start md:gap-10 lg:gap-12">
          <div className="shrink-0">
            {coverLightboxSrc ? (
              <ImageLightbox
                src={coverLightboxSrc}
                alt={game.name}
                className={cn(coverWrapperClass, "block")}
              >
                <GameCover
                  src={game.coverUrl}
                  alt={game.name}
                  steamAppId={steamAppId}
                  priority
                />
              </ImageLightbox>
            ) : (
              <div className={coverWrapperClass}>
                <GameCover
                  src={game.coverUrl}
                  alt={game.name}
                  steamAppId={steamAppId}
                  priority
                />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 text-center md:text-left">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary/80">Game</p>
            <h1 className="mt-1 text-3xl font-bold leading-tight tracking-tight sm:text-4xl md:text-[2.2rem] md:leading-tight">
              {game.name}
            </h1>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 md:justify-start">
              {game.rating != null && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border/45 bg-background/40 px-3 py-1.5 text-sm text-muted-foreground shadow-sm backdrop-blur-sm">
                  <Star className="h-3.5 w-3.5 text-amber-400" strokeWidth={2} />
                  <span className="font-medium text-foreground">{Math.round(game.rating)}/100</span>
                </span>
              )}
              {game.releaseDate && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border/45 bg-background/40 px-3 py-1.5 text-sm text-muted-foreground shadow-sm backdrop-blur-sm">
                  <Calendar className="h-3.5 w-3.5 text-primary/80" />
                  {new Date(game.releaseDate).getFullYear()}
                </span>
              )}
              {game.avgMainStoryMinutes != null && game.avgMainStoryMinutes > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border/45 bg-background/40 px-3 py-1.5 text-sm text-muted-foreground shadow-sm backdrop-blur-sm">
                  <Clock className="h-3.5 w-3.5 text-primary/80" />
                  Story ~{formatPlaytime(game.avgMainStoryMinutes)}
                </span>
              )}
              {game.avgCompletionistMinutes != null && game.avgCompletionistMinutes > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border/45 bg-background/40 px-3 py-1.5 text-sm text-muted-foreground shadow-sm backdrop-blur-sm">
                  <Gamepad2 className="h-3.5 w-3.5 text-sky-400/90" />
                  100% ~{formatPlaytime(game.avgCompletionistMinutes)}
                </span>
              )}
            </div>

            {game.genres.length + game.themes.length + game.gameModes.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-1.5 md:justify-start">
                {game.genres.map((g) => (
                  <Badge
                    key={`genre-${g}`}
                    variant="secondary"
                    className="gap-1 border border-border/45 bg-muted/35 font-normal text-foreground/90"
                  >
                    <Tag className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
                    {g}
                  </Badge>
                ))}
                {game.themes.map((t) => (
                  <Badge
                    key={`theme-${t}`}
                    variant="secondary"
                    className="gap-1 border border-border/45 bg-muted/35 font-normal text-foreground/90"
                  >
                    <Sparkles className="h-3 w-3 shrink-0 text-violet-400/80" aria-hidden />
                    {t}
                  </Badge>
                ))}
                {game.gameModes.map((m) => (
                  <Badge
                    key={`mode-${m}`}
                    variant="secondary"
                    className="gap-1 border border-border/45 bg-muted/35 font-normal text-foreground/90"
                  >
                    <Gamepad2 className="h-3 w-3 shrink-0 text-sky-400/85" aria-hidden />
                    {m}
                  </Badge>
                ))}
              </div>
            )}

            {(game.developers.length > 0 || game.publishers.length > 0) && (
              <div className="mt-4 flex flex-col gap-1.5 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6">
                {game.developers.length > 0 && (
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground/90">Developer</span> — {game.developers.join(", ")}
                  </p>
                )}
                {game.publishers.length > 0 && (
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground/90">Publisher</span> — {game.publishers.join(", ")}
                  </p>
                )}
              </div>
            )}

            {game.summary && (
              <p className="mt-5 max-w-3xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                {game.summary}
              </p>
            )}
          </div>
        </div>
      </section>

      <GameLibraryOwnershipPanel
        totalPlaytime={totalPlaytime}
        lastPlayed={lastPlayed ?? undefined}
        entries={entries.map((e) => ({
          id: e.id,
          platform: e.platform,
          playtimeMinutes: e.playtimeMinutes,
          accountLabel: e.platformAccount?.displayName ?? null,
        }))}
      />

      {/* Screenshots */}
      {game.screenshots.length > 0 && (
        <section className="mb-8">
          <div className="mb-4 flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-primary/80" />
            <div>
              <h2 className="text-base font-semibold sm:text-lg">Screenshots</h2>
              <p className="text-xs text-muted-foreground">From IGDB — click to enlarge</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 md:grid-cols-3 md:gap-3">
            {game.screenshots.slice(0, 6).map((url, i) => (
              <ImageLightbox
                key={url}
                src={url.startsWith("//") ? `https:${url}` : url}
                alt={`${game.name} screenshot ${i + 1}`}
                className="group aspect-video overflow-hidden rounded-xl border border-border/40 bg-muted/50 shadow-md transition-shadow hover:border-primary/25 hover:shadow-lg"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url.startsWith("//") ? `https:${url}` : url}
                  alt={`Screenshot ${i + 1}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  loading="lazy"
                />
              </ImageLightbox>
            ))}
          </div>
        </section>
      )}

      {/* System requirements */}
      {sysReqs && (sysReqs.minimum || sysReqs.recommended) && (
        <section className="mb-8">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/50 bg-primary/10 text-primary">
              <Monitor className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold sm:text-lg">PC requirements (Steam)</h2>
              <p className="text-xs text-muted-foreground">As listed on the store</p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {sysReqs.minimum && (
              <Card className="border-border/40 bg-gradient-to-b from-card/80 to-card/30 shadow-lg">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Minimum</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {stripHtml(sysReqs.minimum)}
                  </p>
                </CardContent>
              </Card>
            )}
            {sysReqs.recommended && (
              <Card className="border-border/40 bg-gradient-to-b from-card/80 to-card/30 shadow-lg">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recommended</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {stripHtml(sysReqs.recommended)}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </section>
      )}

      {game.storyline && (
        <section className="border-t border-border/30 pt-8">
          <div className="mb-3 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary/80" />
            <h2 className="text-base font-semibold sm:text-lg">Storyline</h2>
          </div>
          <p className="max-w-3xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-[15px]">{game.storyline}</p>
        </section>
      )}
    </div>
  );
}
