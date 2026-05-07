import { db } from "@/server/db";
import { assertPlatformAccountHasValidUserId } from "@/server/platform-scope";
import { decryptOrNull } from "@/lib/crypto";
import { slugify } from "@/lib/utils";
import type { PlatformAccount, Platform } from "@prisma/client";
import type { RawLibraryGame, SyncResult } from "@/lib/platforms/types";

/**
 * Fast batch sync:
 * 1. Fetch existing library entries for this account in ONE query
 * 2. createMany stub games for new ones (skipping duplicates)
 * 3. createMany new library entries
 * 4. Parallel update existing entries' playtime
 * Total DB round-trips: ~5 regardless of library size
 */
export async function syncRawGames(
  account: PlatformAccount,
  rawGames: RawLibraryGame[]
): Promise<SyncResult> {
  assertPlatformAccountHasValidUserId(account);
  const result: SyncResult = { added: 0, updated: 0, total: rawGames.length, errors: [] };
  if (rawGames.length === 0) {
    await db.platformAccount.update({
      where: { id: account.id },
      data: { syncStatus: "OK", lastSyncedAt: new Date(), lastSyncError: null },
    });
    return result;
  }

  // ── Step 1: Load existing library entries for this account (1 query) ──────
  const existingEntries = await db.libraryEntry.findMany({
    where: { userId: account.userId, platform: account.platform as Platform },
    select: {
      id: true,
      gameId: true,
      platformGameId: true,
      playtimeMinutes: true,
      lastPlayedAt: true,
      game: { select: { name: true, coverUrl: true, igdbId: true } },
    },
  });
  const existingByPlatformId = new Map(existingEntries.map((e) => [e.platformGameId, e]));

  // ── Step 1b: Remove entries for platform games no longer in the raw list ──
  // (e.g. old betas/test servers added before filters were applied)
  const incomingIds = new Set(rawGames.map((g) => g.platformGameId));
  const staleEntries = existingEntries.filter((e) => e.platformGameId && !incomingIds.has(e.platformGameId));
  if (staleEntries.length > 0) {
    const staleIds = staleEntries.map((e) => e.id);
    const staleGameIds = [...new Set(staleEntries.map((e) => e.gameId))];
    await db.libraryEntry.deleteMany({ where: { id: { in: staleIds } } });
    // Also clean up orphan stub games
    const stillUsed = await db.libraryEntry.findMany({
      where: { userId: account.userId, gameId: { in: staleGameIds } },
      select: { gameId: true },
    });
    const stillUsedSet = new Set(stillUsed.map((e) => e.gameId));
    const orphanGameIds = staleGameIds.filter((id) => !stillUsedSet.has(id));
    if (orphanGameIds.length > 0) {
      await db.game.deleteMany({ where: { id: { in: orphanGameIds }, igdbId: null } });
    }
    // Remove stale entries from the existing map
    for (const e of staleEntries) {
      if (e.platformGameId) existingByPlatformId.delete(e.platformGameId);
    }
  }

  // Split into new vs existing
  const newGames = rawGames.filter((g) => !existingByPlatformId.has(g.platformGameId));
  const updatedGames = rawGames.filter((g) => existingByPlatformId.has(g.platformGameId));

  // ── Step 2: Create lightweight game stubs for NEW games ───────────────────
  // IGDB enrichment is automatic, but it runs on demand from the game detail
  // page so the platform sync itself stays fast.
  const newGameIdMap = new Map<string, string>();

  if (newGames.length > 0) {
    const stubGames = newGames;
    if (stubGames.length > 0) {
      // createMany skips duplicates by slug — existing IGDB games with same slug are reused
      // Use platformGameId in slug to guarantee uniqueness even when names collide
      const stubsWithSlug = stubGames.map((g) => ({
        ...g,
        slug: `${slugify(g.name) || "game"}-${account.platform.toLowerCase()}-${g.platformGameId}`,
      }));

      await db.game.createMany({
        data: stubsWithSlug.map((g) => ({
          name: g.name,
          slug: g.slug,
          coverUrl: g.coverUrl ?? null,
          genres: [],
          themes: [],
          gameModes: [],
          platforms: [],
          screenshots: [],
          developers: [],
          publishers: [],
        })),
        skipDuplicates: true,
      });

      // Fetch all created/existing stubs by their guaranteed-unique slugs
      const slugs = stubsWithSlug.map((g) => g.slug);
      const created = await db.game.findMany({
        where: { slug: { in: slugs } },
        select: { id: true, slug: true },
      });
      const slugToId = new Map(created.map((g) => [g.slug, g.id]));

      for (const g of stubsWithSlug) {
        const gameId = slugToId.get(g.slug);
        if (gameId) newGameIdMap.set(g.platformGameId, gameId);
      }
    }

    // ── Step 3: createMany new library entries (1 query) ──────────────────
    const entriesToCreate = newGames
      .filter((g) => newGameIdMap.has(g.platformGameId))
      .map((g) => ({
        userId: account.userId,
        gameId: newGameIdMap.get(g.platformGameId)!,
        platformAccountId: account.id,
        platform: account.platform as Platform,
        platformGameId: g.platformGameId,
        playtimeMinutes: g.playtimeMinutes,
        lastPlayedAt: g.lastPlayedAt ?? null,
        acquiredAt: g.acquiredAt ?? null,
        installed: g.installed ?? false,
      }));

    if (entriesToCreate.length > 0) {
      const { count } = await db.libraryEntry.createMany({ data: entriesToCreate, skipDuplicates: true });
      result.added = count;
    }
  }

  // ── Step 3c: Platform sync can improve titles over time (filters, catalog fixes).
  // Without this, stub `Game.name` stays forever on the first sync string.
  // We only refresh the visible `name`; the `slug` keeps its original value so
  // we can never collide with a stub left over from a previous sync run.
  //
  // We also need to handle the case where a previous sync stored a codename
  // (e.g. Epic's "Alabaster" / "Dublin") and IGDB enrichment latched onto the
  // wrong game by searching for that codename. In that case `igdbId` is set
  // but to the WRONG match, so we must clear it and let enrichment re-run with
  // the corrected title.
  const stubsToRetitle = rawGames.filter((g) => {
    const e = existingByPlatformId.get(g.platformGameId);
    if (!e) return false;
    const incoming = g.name?.trim();
    if (!incoming) return false;
    return incoming !== e.game.name;
  });

  if (stubsToRetitle.length > 0) {
    // If we're going to clear igdbId, make sure no OTHER library entry
    // (for any user / any platform) is relying on this Game record. That
    // would mean the IGDB match is at least useful for someone else and
    // we shouldn't wipe it; we'll re-attach a fresh stub instead.
    const candidatesNeedingCheck = stubsToRetitle
      .map((g) => existingByPlatformId.get(g.platformGameId)!)
      .filter((e) => e.game.igdbId !== null);
    const sharedGameIds = new Set<string>();
    if (candidatesNeedingCheck.length > 0) {
      const gameIds = [...new Set(candidatesNeedingCheck.map((e) => e.gameId))];
      const usage = await db.libraryEntry.groupBy({
        by: ["gameId"],
        where: { gameId: { in: gameIds } },
        _count: { _all: true },
      });
      for (const u of usage) {
        if (u._count._all > 1) sharedGameIds.add(u.gameId);
      }
    }

    await Promise.all(
      stubsToRetitle.map(async (g) => {
        const e = existingByPlatformId.get(g.platformGameId)!;
        const hasIgdb = e.game.igdbId !== null;
        const isShared = sharedGameIds.has(e.gameId);

        if (hasIgdb && isShared) {
          // The Game record is genuinely linked elsewhere — keep it intact
          // and reroute this entry to a fresh stub with the corrected name.
          const newSlug = `${slugify(g.name) || "game"}-${account.platform.toLowerCase()}-${g.platformGameId}`;
          const newStub = await db.game.upsert({
            where: { slug: newSlug },
            create: {
              name: g.name,
              slug: newSlug,
              coverUrl: g.coverUrl ?? null,
              genres: [],
              themes: [],
              gameModes: [],
              platforms: [],
              screenshots: [],
              developers: [],
              publishers: [],
            },
            update: {},
            select: { id: true },
          });
          await db.libraryEntry.update({
            where: { id: e.id },
            data: { gameId: newStub.id },
          });
          return;
        }

        await db.game.update({
          where: { id: e.gameId },
          data: {
            name: g.name,
            // Drop the existing IGDB link (if any). It was matched against the
            // old codename and is therefore unreliable; the next enrichment
            // pass will re-match on the corrected title.
            ...(hasIgdb ? { igdbId: null, coverUrl: g.coverUrl ?? null } : {}),
          },
        });
      })
    );
  }

  // ── Step 4: Update only changed existing entries ──────────────────────────
  const changedGames = updatedGames.filter((g) => {
    const existing = existingByPlatformId.get(g.platformGameId);
    if (!existing) return false;
    const nextPlaytime = Math.max(existing.playtimeMinutes, g.playtimeMinutes);
    const nextLastPlayed = g.lastPlayedAt?.getTime() ?? null;
    const currentLastPlayed = existing.lastPlayedAt?.getTime() ?? null;
    return (
      nextPlaytime !== existing.playtimeMinutes ||
      nextLastPlayed !== currentLastPlayed ||
      (g.coverUrl && !existing.game.coverUrl && existing.game.igdbId === null)
    );
  });

  if (changedGames.length > 0) {
    await Promise.all(
      changedGames.map(async (g) => {
        const existing = existingByPlatformId.get(g.platformGameId)!;
        await db.libraryEntry.update({
          where: { id: existing.id },
          data: {
            playtimeMinutes: Math.max(existing.playtimeMinutes, g.playtimeMinutes),
            lastPlayedAt: g.lastPlayedAt ?? undefined,
          },
        });
        // Update cover URL on the game stub if we have a better one now
        if (g.coverUrl) {
          await db.game.updateMany({
            where: { id: existing.gameId, igdbId: null, coverUrl: null },
            data: { coverUrl: g.coverUrl },
          });
        }
      })
    );
    result.updated = changedGames.length;
  }

  // ── Step 5: Mark account sync complete ────────────────────────────────────
  await db.platformAccount.update({
    where: { id: account.id },
    data: {
      syncStatus: result.errors.length === 0 ? "OK" : "ERROR",
      lastSyncedAt: new Date(),
      lastSyncError: result.errors.length > 0 ? result.errors.slice(0, 3).join("; ") : null,
    },
  });

  return result;
}

export { decryptOrNull };
