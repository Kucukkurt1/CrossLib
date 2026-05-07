import { NextRequest, NextResponse } from "next/server";
import { getAuthSession } from "@/server/auth";
import { searchAndUpsertGames, upsertGameFromIgdb } from "@/lib/igdb";
import { db } from "@/server/db";
import { linkLibraryEntryToPlatformAccountIfAny } from "@/lib/manual-platform-sync";
import { getConnectedPlatformsForUser } from "@/lib/user-platform-scope";
import type { Game, Platform } from "@prisma/client";

const PLATFORMS: Set<string> = new Set([
  "STEAM",
  "XBOX",
  "GOG",
  "EPIC",
  "PSN",
  "MICROSOFT_STORE",
  "AMAZON",
  "EA",
  "UBISOFT",
  "OTHER",
]);

type CsvRowInput = Record<string, string | undefined>;

function cell(row: CsvRowInput, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = row[k];
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return undefined;
}

export async function POST(req: NextRequest) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as { rows: CsvRowInput[] };
  if (!Array.isArray(body.rows) || body.rows.length === 0) {
    return NextResponse.json({ error: "rows array is required" }, { status: 400 });
  }

  const results = { added: 0, skipped: 0, errors: [] as string[] };
  const linkedPlatforms = new Set(await getConnectedPlatformsForUser(session.user.id));

  for (const raw of body.rows.slice(0, 500)) {
    const platformRaw = cell(raw, "platform", "Platform");
    const platform = platformRaw?.toUpperCase() as Platform;
    if (!platform || !PLATFORMS.has(platform)) {
      results.skipped++;
      continue;
    }
    if (!linkedPlatforms.has(platform)) {
      results.errors.push(`${cell(raw, "name", "Name") ?? "?"}: connect ${platform} on Connect first`);
      results.skipped++;
      continue;
    }

    const name = cell(raw, "name", "Name");
    const igdbStr = cell(raw, "igdb_id", "igdbId", "IGDB_ID");
    const igdbId = igdbStr != null ? parseInt(igdbStr, 10) : NaN;
    const platformGameId = cell(raw, "platform_game_id", "platformGameId", "PLATFORM_GAME_ID");
    const playtimeStr = cell(raw, "playtime_minutes", "playtimeMinutes", "PLAYTIME_MINUTES");
    const playtimeMinutes = playtimeStr != null ? parseInt(playtimeStr, 10) : undefined;

    const label = name || (Number.isFinite(igdbId) ? `igdb:${igdbId}` : "?");

    try {
      let game: Game | null = null;
      if (Number.isFinite(igdbId)) {
        game = await upsertGameFromIgdb(igdbId);
      } else if (name) {
        const games = await searchAndUpsertGames(name, 1);
        game = games[0] ?? null;
      }

      if (!game) {
        results.skipped++;
        continue;
      }

      await db.libraryEntry.upsert({
        where: {
          userId_gameId_platform: {
            userId: session.user.id,
            gameId: game.id,
            platform,
          },
        },
        update: {
          playtimeMinutes: playtimeMinutes !== undefined && !Number.isNaN(playtimeMinutes) ? playtimeMinutes : undefined,
          platformGameId: platformGameId ?? undefined,
          manual: true,
        },
        create: {
          userId: session.user.id,
          gameId: game.id,
          platform,
          platformGameId: platformGameId ?? null,
          playtimeMinutes:
            playtimeMinutes !== undefined && !Number.isNaN(playtimeMinutes) ? playtimeMinutes : 0,
          manual: true,
        },
      });
      await linkLibraryEntryToPlatformAccountIfAny(session.user.id, game.id, platform);
      results.added++;
    } catch (e) {
      results.errors.push(`${label}: ${e instanceof Error ? e.message : "error"}`);
    }
  }

  return NextResponse.json({ success: true, results });
}
