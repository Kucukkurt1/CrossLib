import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getAuthUserId } from "@/server/session";
import { PLATFORM_META, resolveStatsPlaytimePlatforms } from "@/lib/platforms";
import { GameMode, type Platform } from "@prisma/client";

/** Last N calendar months as `YYYY-MM`, oldest first (for charts). */
function rollingMonthKeys(count: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export async function GET() {
  try {
    const userId = await getAuthUserId();
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const prefs = await db.userPreferences.findUnique({
      where: { userId },
    });
    const prefsStats = (prefs as { statsPlaytimePlatforms?: string[] } | null)?.statsPlaytimePlatforms;
    const statsPlaytimePlatforms = resolveStatsPlaytimePlatforms(prefsStats);

    const connectedAccounts = await db.platformAccount.groupBy({
      by: ["platform"],
      where: { userId },
    });
    const connectedPlatformKeys = new Set(connectedAccounts.map((r) => r.platform));

    const prefsDisconnected =
      (prefs as { statsDisconnectedBannerPlatforms?: string[] } | null)?.statsDisconnectedBannerPlatforms ?? [];
    const platformEnumKeys = Object.keys(PLATFORM_META) as Platform[];
    const disconnectedBannerSet = new Set(
      prefsDisconnected.filter((p): p is Platform => platformEnumKeys.includes(p as Platform))
    );
    const bannerPlatformKeys = new Set<Platform>([...connectedPlatformKeys, ...disconnectedBannerSet]);
    const libraryBannerChips = platformEnumKeys
      .filter((p) => bannerPlatformKeys.has(p))
      .map((platform) => ({
        platform,
        connected: connectedPlatformKeys.has(platform),
      }));

    const baseWhere = { userId, hidden: false };
    const scopedWhere = {
      ...baseWhere,
      platform: { in: statsPlaytimePlatforms as Platform[] },
    };

    const [
      libraryRowCount,
      platformCountsAll,
      byGameAll,
      gamesRows,
      entriesScoped,
      byGameScoped,
    ] = await Promise.all([
      db.libraryEntry.count({ where: baseWhere }),
      db.libraryEntry.groupBy({
        by: ["platform"],
        where: baseWhere,
        _count: { _all: true },
      }),
      db.libraryEntry.groupBy({
        by: ["gameId"],
        where: baseWhere,
        _count: { _all: true },
      }),
      db.libraryEntry.findMany({
        where: baseWhere,
        select: {
          gameId: true,
          game: { select: { genres: true, gameModes: true } },
        },
      }),
      db.libraryEntry.findMany({
        where: scopedWhere,
        select: {
          gameId: true,
          platform: true,
          playtimeMinutes: true,
          lastPlayedAt: true,
          game: { select: { genres: true, gameModes: true, rating: true } },
        },
      }),
      db.libraryEntry.groupBy({
        by: ["gameId"],
        where: scopedWhere,
        _count: { _all: true },
      }),
    ]);

    const seenGames = new Set<string>();
    const distinctGames: typeof gamesRows = [];
    for (const row of gamesRows) {
      if (seenGames.has(row.gameId)) continue;
      seenGames.add(row.gameId);
      distinctGames.push(row);
    }

    const totalGamesInLibrary = byGameAll.length;
    /** Same title owned on 2+ stores (Epic + Steam, etc.). */
    const gamesOnMultipleStores = byGameAll.filter((g) => g._count._all > 1).length;

    const platformBreakdown = platformCountsAll.map((pc) => ({
      platform: pc.platform,
      count: pc._count._all,
    }));

    const genreMap = new Map<string, number>();
    for (const row of distinctGames) {
      for (const g of row.game.genres) genreMap.set(g, (genreMap.get(g) ?? 0) + 1);
    }
    const genreSortedFull = [...genreMap.entries()].sort((a, b) => b[1] - a[1]);
    const genreBreakdown = genreSortedFull.slice(0, 14).map(([genre, count]) => ({ genre, count }));
    const genreTable = genreSortedFull.slice(0, 40).map(([genre, count], i) => ({
      rank: i + 1,
      genre,
      count,
      pctLibrary:
        distinctGames.length > 0 ? Math.round((count / distinctGames.length) * 1000) / 10 : 0,
    }));

    const rowsByPlatform = new Map(platformCountsAll.map((pc) => [pc.platform, pc._count._all]));
    const platformInventoryTable = (Object.keys(PLATFORM_META) as Platform[])
      .map((platform) => {
        const rows = rowsByPlatform.get(platform) ?? 0;
        return {
          platform,
          label: PLATFORM_META[platform].label,
          rows,
          pctRows:
            libraryRowCount > 0 ? Math.round((rows / libraryRowCount) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => b.rows - a.rows);

    const validGameModes = new Set(Object.values(GameMode));
    const modeMap = new Map<GameMode, number>();
    for (const m of Object.values(GameMode)) {
      modeMap.set(m, 0);
    }
    for (const row of distinctGames) {
      for (const raw of row.game.gameModes) {
        if (!validGameModes.has(raw as GameMode)) continue;
        const m = raw as GameMode;
        modeMap.set(m, (modeMap.get(m) ?? 0) + 1);
      }
    }
    const gameModeBreakdown = [...modeMap.entries()]
      .map(([mode, count]) => ({ mode, count }))
      .sort((a, b) => b.count - a.count);

    const playByGameScoped = new Map<string, number>();
    for (const e of entriesScoped) {
      playByGameScoped.set(e.gameId, (playByGameScoped.get(e.gameId) ?? 0) + e.playtimeMinutes);
    }

    const totalGamesPlaytimeScope = byGameScoped.length;
    const neverPlayed = [...playByGameScoped.values()].filter((m) => m === 0).length;
    let gamesPlayedInScope = 0;
    let totalPlaytimeMinutes = 0;
    for (const m of playByGameScoped.values()) {
      totalPlaytimeMinutes += m;
      if (m > 0) gamesPlayedInScope += 1;
    }

    const avgPlaytimeMinutesAmongPlayed =
      gamesPlayedInScope > 0 ? Math.round(totalPlaytimeMinutes / gamesPlayedInScope) : null;
    const avgPlaytimeMinutesPerScopedGame =
      totalGamesPlaytimeScope > 0 ? Math.round(totalPlaytimeMinutes / totalGamesPlaytimeScope) : null;

    const playtimeMap = new Map<string, number>();
    for (const e of entriesScoped) {
      playtimeMap.set(e.platform, (playtimeMap.get(e.platform) ?? 0) + e.playtimeMinutes);
    }
    const playtimeByScopedPlatform = statsPlaytimePlatforms
      .map((platform) => {
        const minutes = playtimeMap.get(platform) ?? 0;
        return {
          platform,
          label: PLATFORM_META[platform]?.label ?? platform,
          minutes,
          pctOfScopedPlaytime:
            totalPlaytimeMinutes > 0 ? Math.round((minutes / totalPlaytimeMinutes) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => b.minutes - a.minutes);

    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

    /** Distinct games that had any `lastPlayedAt` in that month (scoped stores). */
    const monthlySets = new Map<string, Set<string>>();
    for (const e of entriesScoped) {
      if (!e.lastPlayedAt || e.lastPlayedAt < twelveMonthsAgo) continue;
      const key = `${e.lastPlayedAt.getFullYear()}-${String(e.lastPlayedAt.getMonth() + 1).padStart(2, "0")}`;
      if (!monthlySets.has(key)) monthlySets.set(key, new Set());
      monthlySets.get(key)!.add(e.gameId);
    }

    const monthKeys = rollingMonthKeys(12);
    const monthlyActivitySeries = monthKeys.map((monthKey) => {
      const [ys, ms] = monthKey.split("-");
      const d = new Date(Number(ys), Number(ms) - 1, 1);
      return {
        monthKey,
        monthLabel: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        gamesActive: monthlySets.get(monthKey)?.size ?? 0,
      };
    });

    const topPlayed = await db.libraryEntry.findMany({
      where: {
        ...scopedWhere,
        playtimeMinutes: { gt: 0 },
      },
      orderBy: { playtimeMinutes: "desc" },
      take: 10,
      select: {
        playtimeMinutes: true,
        platform: true,
        game: { select: { id: true, name: true, coverUrl: true, slug: true } },
      },
    });

    return NextResponse.json({
      totalGamesInLibrary,
      libraryRowCount,
      totalGamesPlaytimeScope,
      totalPlaytimeMinutes,
      neverPlayed,
      gamesPlayedInScope,
      gamesOnMultipleStores,
      avgPlaytimeMinutesAmongPlayed,
      avgPlaytimeMinutesPerScopedGame,
      genreBreakdown,
      genreTable,
      platformInventoryTable,
      playtimeByScopedPlatform,
      gameModeBreakdown,
      platformBreakdown,
      monthlyActivitySeries,
      topPlayed,
      statsPlaytimePlatforms,
      statsPlaytimePlatformsCustomized: (prefsStats?.length ?? 0) > 0,
      libraryBannerChips,
    });
  } catch (err) {
    console.error("[api/stats]", err);
    return NextResponse.json({ error: "Statistics temporarily unavailable" }, { status: 500 });
  }
}
