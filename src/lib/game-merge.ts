import { db } from "@/server/db";
import type { Prisma } from "@prisma/client";

function maxDate(a: Date | null, b: Date | null): Date | null {
  if (!a) return b;
  if (!b) return a;
  return a.getTime() >= b.getTime() ? a : b;
}

function minDate(a: Date | null, b: Date | null): Date | null {
  if (!a) return b;
  if (!b) return a;
  return a.getTime() <= b.getTime() ? a : b;
}

/**
 * Move all library rows (and related data) from a store stub into the canonical Game
 * that already holds the IGDB id. The stub is deleted. Same title on two stores
 * then becomes one Game with two LibraryEntry rows (per @@unique [user, game, platform]).
 */
export async function mergeGameStubIntoCanonical(stubId: string, canonicalId: string): Promise<void> {
  if (stubId === canonicalId) return;

  const stub = await db.game.findUnique({
    where: { id: stubId },
    select: { id: true, pcRequirements: true, coverUrl: true },
  });
  if (!stub) return;

  await db.$transaction(async (tx) => {
    if (stub.pcRequirements != null) {
      const canon = await tx.game.findUnique({
        where: { id: canonicalId },
        select: { pcRequirements: true, coverUrl: true },
      });
      if (canon && canon.pcRequirements == null) {
        await tx.game.update({
          where: { id: canonicalId },
          data: {
            pcRequirements: stub.pcRequirements as Prisma.InputJsonValue,
            ...(canon.coverUrl == null && stub.coverUrl
              ? { coverUrl: stub.coverUrl }
              : {}),
          },
        });
      }
    }

    const entries = await tx.libraryEntry.findMany({ where: { gameId: stubId } });
    for (const e of entries) {
      const other = await tx.libraryEntry.findFirst({
        where: { userId: e.userId, gameId: canonicalId, platform: e.platform },
      });
      if (other) {
        await tx.libraryEntry.update({
          where: { id: other.id },
          data: {
            playtimeMinutes: Math.max(e.playtimeMinutes, other.playtimeMinutes),
            lastPlayedAt: maxDate(e.lastPlayedAt, other.lastPlayedAt),
            installed: e.installed || other.installed,
            acquiredAt: minDate(e.acquiredAt, other.acquiredAt),
            platformAccountId: e.playtimeMinutes >= other.playtimeMinutes ? e.platformAccountId : other.platformAccountId,
            platformGameId: e.platformGameId ?? other.platformGameId,
          },
        });
        await tx.libraryEntry.delete({ where: { id: e.id } });
      } else {
        await tx.libraryEntry.update({
          where: { id: e.id },
          data: { gameId: canonicalId },
        });
      }
    }

    const achs = await tx.achievement.findMany({ where: { gameId: stubId } });
    for (const a of achs) {
      const other = await tx.achievement.findFirst({
        where: {
          userId: a.userId,
          gameId: canonicalId,
          platform: a.platform,
          externalId: a.externalId,
        },
      });
      if (other) {
        const t1 = a.unlockedAt?.getTime() ?? 0;
        const t2 = other.unlockedAt?.getTime() ?? 0;
        await tx.achievement.update({
          where: { id: other.id },
          data: { unlockedAt: t1 > t2 ? a.unlockedAt : other.unlockedAt },
        });
        await tx.achievement.delete({ where: { id: a.id } });
      } else {
        await tx.achievement.update({
          where: { id: a.id },
          data: { gameId: canonicalId },
        });
      }
    }

    const remaining = await tx.libraryEntry.count({ where: { gameId: stubId } });
    const remAch = await tx.achievement.count({ where: { gameId: stubId } });
    if (remaining === 0 && remAch === 0) {
      await tx.game.delete({ where: { id: stubId } });
    }
  });
}

/**
 * When the user opened the **canonical** page (this game already has `igdbId`), merge any
 * other library rows for the same title that are still unlinked stubs (`igdbId: null`).
 * Without this, opening the Steam version skips IGDB merge (already matched) and the Epic
 * copy stays a separate `Game` row.
 */
export async function mergeUnlinkedStubsByNameToCanonicalIgdb(
  userId: string,
  canonical: { id: string; name: string; igdbId: number | null }
): Promise<void> {
  if (canonical.igdbId == null) return;

  const stubs = await db.game.findMany({
    where: {
      id: { not: canonical.id },
      igdbId: null,
      name: { equals: canonical.name, mode: "insensitive" },
      libraryEntries: { some: { userId } },
    },
    select: { id: true },
  });

  for (const s of stubs) {
    await mergeGameStubIntoCanonical(s.id, canonical.id);
  }
}

/**
 * If this page is an unlinked stub but the user already has the same **name** on another
 * game with an IGDB id (e.g. Steam was enriched, Epic is still a stub), merge this stub
 * into that canonical row. Returns the canonical `Game` id to load / redirect, or `null`.
 */
export async function mergeThisStubIfCanonicalExistsByName(
  userId: string,
  game: { id: string; name: string; igdbId: number | null }
): Promise<string | null> {
  if (game.igdbId != null) return null;

  const canonical = await db.game.findFirst({
    where: {
      id: { not: game.id },
      igdbId: { not: null },
      name: { equals: game.name, mode: "insensitive" },
      libraryEntries: { some: { userId } },
    },
    select: { id: true },
  });
  if (!canonical) return null;

  await mergeGameStubIntoCanonical(game.id, canonical.id);
  return canonical.id;
}
