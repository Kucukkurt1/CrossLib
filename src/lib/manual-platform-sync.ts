import { db } from "@/server/db";
import { assertPlatformAccountHasValidUserId } from "@/server/platform-scope";
import type { Platform, PlatformAccount } from "@prisma/client";
import type { SyncResult } from "@/lib/platforms/types";

/**
 * Platforms without a remote `syncLibrary` adapter (e.g. Microsoft Store, Amazon manual stubs):
 * "sync" links existing library rows to this `PlatformAccount` and marks the account as OK.
 */
export async function syncLocalManualAccount(account: PlatformAccount): Promise<SyncResult> {
  assertPlatformAccountHasValidUserId(account);
  const updated = await db.libraryEntry.updateMany({
    where: {
      userId: account.userId,
      platform: account.platform,
      OR: [{ platformAccountId: null }, { platformAccountId: account.id }],
    },
    data: { platformAccountId: account.id },
  });

  await db.platformAccount.update({
    where: { id: account.id },
    data: {
      syncStatus: "OK",
      lastSyncedAt: new Date(),
      lastSyncError: null,
    },
  });

  return {
    added: 0,
    updated: updated.count,
    total: updated.count,
    errors: [],
  };
}

export async function linkLibraryEntryToPlatformAccountIfAny(
  userId: string,
  gameId: string,
  platform: Platform
): Promise<void> {
  const pa = await db.platformAccount.findFirst({ where: { userId, platform } });
  if (!pa) return;
  await db.libraryEntry.updateMany({
    where: { userId, gameId, platform },
    data: { platformAccountId: pa.id },
  });
}
