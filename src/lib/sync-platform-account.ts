import { db } from "@/server/db";
import { getAdapter, PLATFORM_ADAPTERS } from "@/lib/platforms";
import { syncLocalManualAccount } from "@/lib/manual-platform-sync";
import type { PlatformAccount, Platform } from "@prisma/client";
import type { SyncResult } from "@/lib/platforms/types";

export type SyncPlatformAccountOutcome =
  | { ok: true; result: SyncResult }
  | { ok: false; error: string };

/**
 * Same behavior as POST /api/platforms/[platform]/sync for one account.
 * Called after a successful connect so the user does not need to tap Sync manually.
 */
export async function runSyncForPlatformAccount(account: PlatformAccount): Promise<SyncPlatformAccountOutcome> {
  const platformKey = account.platform as Platform;

  if (!PLATFORM_ADAPTERS[platformKey]) {
    try {
      const result = await syncLocalManualAccount(account);
      return { ok: true, result };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sync failed";
      await db.platformAccount.update({
        where: { id: account.id },
        data: { syncStatus: "ERROR", lastSyncError: message },
      });
      return { ok: false, error: message };
    }
  }

  try {
    const adapter = getAdapter(platformKey);
    const result = await adapter.syncLibrary(account);
    return { ok: true, result };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    await db.platformAccount.update({
      where: { id: account.id },
      data: { syncStatus: "ERROR", lastSyncError: message },
    });
    return { ok: false, error: message };
  }
}
