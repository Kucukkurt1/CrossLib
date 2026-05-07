import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/server/db";
import { getAuthUserId } from "@/server/session";
import {
  searchAndUpsertGames,
  upsertGameFromIgdb,
  fetchIgdbGames,
  upsertGameFromRaw,
  fetchIgdbGameBySteamAppId,
  searchIgdbGames,
  enrichExistingGameFromRaw,
  pickIgdbSearchMatch,
  IGDB_CATALOG_SEARCH_LIMIT,
} from "@/lib/igdb";
import type { Platform, Prisma } from "@prisma/client";
import { linkLibraryEntryToPlatformAccountIfAny } from "@/lib/manual-platform-sync";
import { normalizeLibraryGenreParam } from "@/lib/library-filters";
import { getConnectedPlatformsForUser } from "@/lib/user-platform-scope";

const GAME_LIBRARY_SELECT = {
  id: true,
  name: true,
  slug: true,
  coverUrl: true,
  genres: true,
  themes: true,
  gameModes: true,
  rating: true,
  avgMainStoryMinutes: true,
  releaseDate: true,
} as const;

/** Refresh IGDB rating/metadata for list page (same as visiting game detail) so scores show without opening each game. */
async function enrichGamesForLibraryPage(
  entries: Array<{
    platform: string;
    platformGameId: string | null;
    game: { id: string; coverUrl: string | null; rating: number | null; igdbId: number | null };
  }>
): Promise<void> {
  if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) return;

  const gameIds = [...new Set(entries.map((e) => e.game.id))];
  if (gameIds.length === 0) return;

  // 1) Steam: match IGDB by app id (games without linked igdbId)
  const steamByGame = new Map<string, { platformGameId: string; coverUrl: string | null }>();
  for (const e of entries) {
    if (e.platform !== "STEAM" || !e.platformGameId) continue;
    if (e.game.igdbId != null) continue;
    if (steamByGame.has(e.game.id)) continue;
    steamByGame.set(e.game.id, { platformGameId: e.platformGameId, coverUrl: e.game.coverUrl });
  }
  let steamTried = 0;
  for (const [gameId, { platformGameId, coverUrl }] of steamByGame) {
    if (steamTried >= 8) break;
    steamTried += 1;
    try {
      const raw = await fetchIgdbGameBySteamAppId(platformGameId);
      if (raw) await enrichExistingGameFromRaw(gameId, raw, coverUrl);
    } catch {
      // IGDB / network — keep cached row
    }
  }

  // 1b) EPIC, GOG, etc.: stubs with no igdbId — same fallback as /library/[id] (name search, first result)
  const unlinked = await db.game.findMany({
    where: { id: { in: gameIds }, igdbId: null },
    select: { id: true, name: true, coverUrl: true, slug: true },
  });
  unlinked.sort((a, b) => {
    const ac = a.coverUrl ? 1 : 0;
    const bc = b.coverUrl ? 1 : 0;
    if (ac !== bc) return ac - bc;
    return (a.name ?? "").localeCompare(b.name ?? "", undefined, { sensitivity: "base" });
  });
  /** Match max page size so Epic/GOG stubs on the current list are not stuck at 10/name. */
  const NAME_ENRICH_LIMIT = 100;
  for (let i = 0; i < Math.min(unlinked.length, NAME_ENRICH_LIMIT); i += 1) {
    const g = unlinked[i]!;
    if (!g.name?.trim()) continue;
    try {
      const candidates = await searchIgdbGames(g.name, IGDB_CATALOG_SEARCH_LIMIT);
      const match = pickIgdbSearchMatch({ name: g.name, slug: g.slug }, candidates);
      if (match) await enrichExistingGameFromRaw(g.id, match, g.coverUrl);
    } catch {
      // next game
    }
  }

  // 2) Batch rating for games that have igdbId but no rating
  const rows = await db.game.findMany({
    where: { id: { in: gameIds } },
    select: { id: true, rating: true, igdbId: true },
  });
  const missingRatingIgdb = [...new Set(rows.filter((g) => g.rating == null && g.igdbId != null).map((g) => g.igdbId!))];
  const CHUNK = 25;
  for (let i = 0; i < missingRatingIgdb.length; i += CHUNK) {
    const chunk = missingRatingIgdb.slice(i, i + CHUNK);
    try {
      const raws = await fetchIgdbGames(chunk);
      await Promise.all(raws.map((r) => upsertGameFromRaw(r)));
    } catch {
      // skip chunk on error
    }
  }
}

export async function GET(req: NextRequest) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const search = sp.get("search") ?? "";
  const platformParam = sp.get("platform");
  const platformFilter =
    platformParam && platformParam !== "all" ? (platformParam as Platform) : undefined;
  const genre = normalizeLibraryGenreParam(sp.get("genre"));
  const theme = sp.get("theme");
  const gameMode = sp.get("gameMode");
  const hidden = sp.get("hidden") === "true";
  const page = Math.max(1, parseInt(sp.get("page") ?? "1"));
  const limit = Math.min(100, parseInt(sp.get("limit") ?? "48"));
  const sortBy = sp.get("sortBy") ?? "name";
  const skip = (page - 1) * limit;
  const duplicatesOnly = sp.get("duplicates") === "1" || sp.get("duplicates") === "true";

  let duplicateGameIds: string[] = [];
  if (duplicatesOnly) {
    const grouped = await db.libraryEntry.groupBy({
      by: ["gameId"],
      where: { userId, hidden },
      _count: { _all: true },
    });
    duplicateGameIds = grouped.filter((g) => g._count._all > 1).map((g) => g.gameId);
    if (duplicateGameIds.length === 0) {
      return NextResponse.json({ entries: [], total: 0, page, totalPages: 0 });
    }
  }

  const libraryEntrySome: Prisma.LibraryEntryWhereInput = {
    userId,
    hidden,
    ...(!duplicatesOnly && platformFilter ? { platform: platformFilter } : {}),
  };

  const searchWhere: Prisma.GameWhereInput | undefined = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" as const } },
          { summary: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : undefined;

  const gameWhere: Prisma.GameWhereInput = {
    ...(searchWhere ?? {}),
    ...(genre ? { genres: { has: genre } } : {}),
    ...(theme && theme !== "all" ? { themes: { has: theme } } : {}),
    ...(gameMode && gameMode !== "all" ? { gameModes: { has: gameMode } } : {}),
    ...(duplicatesOnly && duplicateGameIds.length > 0 ? { id: { in: duplicateGameIds } } : {}),
    libraryEntries: { some: libraryEntrySome },
  };

  // Paginate by distinct game, not by raw store rows. Otherwise the client merges
  // multi-store copies into one card and the last row looks half empty.
  const total = await db.game.count({ where: gameWhere });
  if (total === 0) {
    return NextResponse.json({ entries: [], total: 0, page, totalPages: 0 });
  }

  const whereForEntry: Prisma.LibraryEntryWhereInput = {
    userId,
    hidden,
    ...(!duplicatesOnly && platformFilter ? { platform: platformFilter } : {}),
    game: {
      ...(duplicatesOnly && duplicateGameIds.length > 0 ? { id: { in: duplicateGameIds } } : {}),
      ...(searchWhere ?? {}),
      ...(genre ? { genres: { has: genre } } : {}),
      ...(theme && theme !== "all" ? { themes: { has: theme } } : {}),
      ...(gameMode && gameMode !== "all" ? { gameModes: { has: gameMode } } : {}),
    },
  };

  let gameIds: string[] = [];
  if (sortBy === "name") {
    const pageGames = await db.game.findMany({
      where: gameWhere,
      orderBy: { name: "asc" },
      skip,
      take: limit,
      select: { id: true },
    });
    gameIds = pageGames.map((g) => g.id);
  } else if (sortBy === "playtime") {
    const grouped = await db.libraryEntry.groupBy({
      by: ["gameId"],
      where: whereForEntry,
      _sum: { playtimeMinutes: true },
      orderBy: { _sum: { playtimeMinutes: "desc" } },
      skip,
      take: limit,
    });
    gameIds = grouped.map((g) => g.gameId);
  } else {
    const grouped = await db.libraryEntry.groupBy({
      by: ["gameId"],
      where: whereForEntry,
      _max: { lastPlayedAt: true },
      orderBy: { _max: { lastPlayedAt: "desc" } },
      skip,
      take: limit,
    });
    gameIds = grouped.map((g) => g.gameId);
  }

  if (gameIds.length === 0) {
    return NextResponse.json({
      entries: [],
      total,
      page,
      totalPages: Math.ceil(total / limit) || 0,
    });
  }

  const entries = await db.libraryEntry.findMany({
    where: {
      userId,
      hidden,
      gameId: { in: gameIds },
      ...(!duplicatesOnly && platformFilter ? { platform: platformFilter } : {}),
    },
    select: {
      id: true,
      platform: true,
      playtimeMinutes: true,
      lastPlayedAt: true,
      platformGameId: true,
      game: {
        select: { ...GAME_LIBRARY_SELECT, igdbId: true },
      },
    },
    orderBy: [{ game: { name: "asc" } }, { platform: "asc" }],
  });

  const order = new Map(gameIds.map((id, i) => [id, i]));
  const publicEntries = entries
    .map((e) => {
      const { igdbId, ...game } = e.game;
      return { ...e, game };
    })
    .sort((a, b) => {
      const oa = order.get(a.game.id) ?? 0;
      const ob = order.get(b.game.id) ?? 0;
      if (oa !== ob) return oa - ob;
      return a.platform.localeCompare(b.platform);
    });

  // IGDB enrichment can take 10+ seconds; never block the HTTP response (back nav felt broken).
  if (entries.length > 0) {
    const snapshot = entries;
    after(() => {
      void enrichGamesForLibraryPage(snapshot).catch((err) => {
        console.error("library: background IGDB enrich", err);
      });
    });
  }

  return NextResponse.json({
    entries: publicEntries,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 0,
  });
}

const BATCH_ADD_LIMIT = 80;

async function resolveGameIdForAdd(body: {
  gameId?: string;
  igdbId?: number;
  gameName?: string;
}): Promise<string | null> {
  if (body.gameId?.trim()) {
    const row = await db.game.findUnique({
      where: { id: body.gameId.trim() },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  if (body.igdbId != null) {
    const existing = await db.game.findUnique({ where: { igdbId: body.igdbId } });
    if (existing) return existing.id;
    const fromIgdb = await upsertGameFromIgdb(body.igdbId);
    return fromIgdb?.id ?? null;
  }

  if (body.gameName?.trim()) {
    const results = await searchAndUpsertGames(body.gameName.trim(), 1);
    return results[0]?.id ?? null;
  }

  return null;
}

export async function POST(req: NextRequest) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as
    | { gameId?: string; igdbId?: number; platform: Platform; gameName?: string }
    | { items: { igdbId: number; platform: Platform }[] };

  if (Array.isArray((body as { items?: unknown }).items)) {
    const items = (body as { items: { igdbId: number; platform: Platform }[] }).items;
    if (items.length === 0) {
      return NextResponse.json({ error: "items must be a non-empty array" }, { status: 400 });
    }
    const linkedPlatforms = new Set(await getConnectedPlatformsForUser(userId));
    const slice = items.slice(0, BATCH_ADD_LIMIT);
    let added = 0;
    const failed: { igdbId: number; error: string }[] = [];
    for (const row of slice) {
      if (!row.platform) {
        failed.push({ igdbId: row.igdbId, error: "platform missing" });
        continue;
      }
      if (!linkedPlatforms.has(row.platform)) {
        failed.push({ igdbId: row.igdbId, error: "Connect this store first" });
        continue;
      }
      const gameId = await resolveGameIdForAdd({ igdbId: row.igdbId });
      if (!gameId) {
        failed.push({ igdbId: row.igdbId, error: "Could not resolve game." });
        continue;
      }
      try {
        await db.libraryEntry.upsert({
          where: { userId_gameId_platform: { userId, gameId, platform: row.platform } },
          update: { hidden: false, manual: true },
          create: { userId, gameId, platform: row.platform, manual: true },
        });
        await linkLibraryEntryToPlatformAccountIfAny(userId, gameId, row.platform);
        added += 1;
      } catch (e) {
        failed.push({
          igdbId: row.igdbId,
          error: e instanceof Error ? e.message : "save failed",
        });
      }
    }
    return NextResponse.json({
      success: true,
      batch: true,
      results: {
        added,
        failed,
        truncated: items.length > BATCH_ADD_LIMIT,
      },
    });
  }

  const single = body as { gameId?: string; igdbId?: number; platform: Platform; gameName?: string };
  if (!single.platform) return NextResponse.json({ error: "platform is required" }, { status: 400 });

  const linkedForSingle = new Set(await getConnectedPlatformsForUser(userId));
  if (!linkedForSingle.has(single.platform)) {
    return NextResponse.json({ error: "Connect this store before adding games to it." }, { status: 403 });
  }

  const gameId = await resolveGameIdForAdd(single);
  if (!gameId) return NextResponse.json({ error: "Could not resolve game." }, { status: 400 });

  const entry = await db.libraryEntry.upsert({
    where: { userId_gameId_platform: { userId, gameId, platform: single.platform } },
    update: { hidden: false, manual: true },
    create: { userId, gameId, platform: single.platform, manual: true },
  });
  await linkLibraryEntryToPlatformAccountIfAny(userId, gameId, single.platform);

  return NextResponse.json({ success: true, entry });
}

export async function DELETE(req: Request) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { entryId } = (await req.json()) as { entryId: string };
  const entry = await db.libraryEntry.findFirst({ where: { id: entryId, userId } });
  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.libraryEntry.delete({ where: { id: entryId } });
  return NextResponse.json({ success: true });
}
