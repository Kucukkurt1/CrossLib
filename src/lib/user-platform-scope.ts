import { Platform } from "@prisma/client";
import { db } from "@/server/db";
import { PLATFORM_META } from "@/lib/platforms";

/** Platforms excluded from “has library data” scope (same as dashboard / picker). */
export const SCOPED_PLATFORM_CONNECT_EXCLUDE: Platform[] = [Platform.MICROSOFT_STORE];

const platformWhereScoped = { notIn: SCOPED_PLATFORM_CONNECT_EXCLUDE };

/** Sync-capable linked accounts in dashboard scope (Microsoft Store tile excluded). */
export async function countScopedPlatformAccountsForUser(userId: string): Promise<number> {
  return db.platformAccount.count({
    where: { userId, platform: platformWhereScoped },
  });
}

/** Distinct store platforms the user has linked (`PlatformAccount`), sorted by display label. */
export async function getConnectedPlatformsForUser(userId: string): Promise<Platform[]> {
  const rows = await db.platformAccount.findMany({
    where: { userId },
    select: { platform: true },
  });
  const unique = [...new Set(rows.map((r) => r.platform))];
  unique.sort((a, b) => PLATFORM_META[a].label.localeCompare(PLATFORM_META[b].label));
  return unique;
}
