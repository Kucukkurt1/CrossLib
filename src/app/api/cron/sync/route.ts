import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { getAdapter, PLATFORM_ADAPTERS } from "@/lib/platforms";
import type { Platform } from "@prisma/client";

// Called by Vercel Cron: every 6 hours
// vercel.json: { "crons": [{ "path": "/api/cron/sync", "schedule": "0 */6 * * *" }] }

export async function GET(req: NextRequest) {
  const secret = req.headers.get("x-cron-secret") ?? req.nextUrl.searchParams.get("secret");
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);

  const accounts = await db.platformAccount.findMany({
    where: {
      platform: { in: Object.keys(PLATFORM_ADAPTERS) as Platform[] },
      syncStatus: { not: "SYNCING" },
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: sixHoursAgo } }],
    },
    take: 50,
  });

  const results = await Promise.allSettled(
    accounts.map(async (account) => {
      try {
        const adapter = getAdapter(account.platform as Platform);
        const result = await adapter.syncLibrary(account);
        return { accountId: account.id, platform: account.platform, ...result };
      } catch (err) {
        await db.platformAccount.update({
          where: { id: account.id },
          data: {
            syncStatus: "ERROR",
            lastSyncError: err instanceof Error ? err.message : "Unknown error",
          },
        });
        throw err;
      }
    })
  );

  const synced = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").length;

  return NextResponse.json({ synced, failed, total: accounts.length });
}
