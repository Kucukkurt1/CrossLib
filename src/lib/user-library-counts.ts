import { db } from "@/server/db";
import type { Platform, Prisma } from "@prisma/client";

const visibleEntries: (userId: string) => Prisma.LibraryEntryWhereInput = (userId) => ({
  userId,
  hidden: false,
});

function librarySomeForCount(
  userId: string,
  excludePlatforms?: Platform[]
): Prisma.LibraryEntryWhereInput {
  return {
    userId,
    hidden: false,
    ...(excludePlatforms && excludePlatforms.length > 0
      ? { platform: { notIn: excludePlatforms } }
      : {}),
  };
}

/** Number of unique games (IGDB/Game rows) the user has in the library — same rule as /library? total. */
export function distinctGamesWhereForUser(userId: string): Prisma.GameWhereInput {
  return { libraryEntries: { some: visibleEntries(userId) } };
}

export async function countDistinctUserGames(
  userId: string,
  options?: { excludePlatforms?: Platform[] }
): Promise<number> {
  return db.game.count({
    where: {
      libraryEntries: { some: librarySomeForCount(userId, options?.excludePlatforms) },
    },
  });
}