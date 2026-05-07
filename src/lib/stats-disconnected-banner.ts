import type { Platform } from "@prisma/client";
import { db } from "@/server/db";

/** Remember disconnect so Statistics banner still shows the platform dimmed. */
export async function appendDisconnectedBannerPlatform(userId: string, platform: Platform) {
  const row = await db.userPreferences.findUnique({
    where: { userId },
    select: { statsDisconnectedBannerPlatforms: true },
  });
  const merged = [...new Set([...(row?.statsDisconnectedBannerPlatforms ?? []), platform])];
  await db.userPreferences.upsert({
    where: { userId },
    create: {
      userId,
      defaultGameModes: [],
      hiddenGameIds: [],
      statsPlaytimePlatforms: [],
      statsDisconnectedBannerPlatforms: merged,
      preferLessPlayed: true,
      pickerIncludeNeverPlayed: true,
      locale: "en",
    },
    update: { statsDisconnectedBannerPlatforms: merged },
  });
}

/** Clear dimmed banner entry after reconnect. */
export async function removeDisconnectedBannerPlatform(userId: string, platform: Platform) {
  const row = await db.userPreferences.findUnique({
    where: { userId },
    select: { statsDisconnectedBannerPlatforms: true },
  });
  if (!row?.statsDisconnectedBannerPlatforms?.length) return;
  const filtered = row.statsDisconnectedBannerPlatforms.filter((p) => p !== platform);
  if (filtered.length === row.statsDisconnectedBannerPlatforms.length) return;
  await db.userPreferences.update({
    where: { userId },
    data: { statsDisconnectedBannerPlatforms: filtered },
  });
}
