import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getAuthUserId } from "@/server/session";

export async function POST() {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) {
    return NextResponse.json({ error: "TWITCH credentials not set" }, { status: 503 });
  }

  const { searchIgdbGames, pickIgdbSearchMatch, enrichExistingGameFromRaw, IGDB_CATALOG_SEARCH_LIMIT } =
    await import("@/lib/igdb");

  // Find all stub games (no igdbId, or missing cover) in user's library
  const entries = await db.libraryEntry.findMany({
    where: { userId },
    select: { gameId: true, game: { select: { id: true, name: true, igdbId: true, coverUrl: true, slug: true } } },
    distinct: ["gameId"],
  });

  const toEnrich = entries
    .map((e) => e.game)
    .filter((g) => {
      if (g.igdbId !== null) return false;
      if (!g.coverUrl) return true;
      if (g.coverUrl.includes("steamstatic.com")) return true;
      return false;
    });

  if (toEnrich.length === 0) {
    return NextResponse.json({ message: "All games already enriched.", enriched: 0, failed: 0 });
  }

  let enriched = 0;
  let failed = 0;
  const failedGames: string[] = [];

  const BATCH = 10;
  for (let i = 0; i < toEnrich.length; i += BATCH) {
    await Promise.all(
      toEnrich.slice(i, i + BATCH).map(async (game) => {
        try {
          const results = await searchIgdbGames(game.name, IGDB_CATALOG_SEARCH_LIMIT);
          const raw = pickIgdbSearchMatch({ name: game.name, slug: game.slug }, results);
          if (!raw) {
            failed++;
            failedGames.push(game.name);
            return;
          }

          await enrichExistingGameFromRaw(game.id, raw, game.coverUrl);

          enriched++;
        } catch (err) {
          failed++;
          failedGames.push(`${game.name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      })
    );
  }

  return NextResponse.json({
    message: `${enriched} games enriched, ${failed} not found on IGDB.`,
    enriched,
    failed,
    total: toEnrich.length,
    failedGames: failedGames.slice(0, 20),
  });
}
