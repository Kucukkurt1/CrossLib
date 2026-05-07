import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getAuthUserId } from "@/server/session";
import { appendDisconnectedBannerPlatform } from "@/lib/stats-disconnected-banner";

export async function GET() {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accounts = await db.platformAccount.findMany({
    where: { userId },
    select: {
      id: true,
      platform: true,
      displayName: true,
      externalId: true,
      syncStatus: true,
      lastSyncedAt: true,
      lastSyncError: true,
      _count: { select: { libraryEntries: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ accounts });
}

export async function DELETE(req: Request) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { accountId } = (await req.json()) as { accountId: string };
  if (!accountId) return NextResponse.json({ error: "accountId required" }, { status: 400 });

  const account = await db.platformAccount.findFirst({
    where: { id: accountId, userId },
  });
  if (!account) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // 1. Get all game IDs used only by this platform (not shared with other platforms)
  const entries = await db.libraryEntry.findMany({
    where: { userId, platform: account.platform },
    select: { gameId: true },
  });
  const gameIds = [...new Set(entries.map((e) => e.gameId))];

  // 2. Delete library entries for this platform
  await db.libraryEntry.deleteMany({ where: { userId, platform: account.platform } });

  // 3. Delete stub game records (igdbId null = stub) not used by other platforms
  if (gameIds.length > 0) {
    const stillUsed = await db.libraryEntry.findMany({
      where: { userId, gameId: { in: gameIds } },
      select: { gameId: true },
    });
    const stillUsedIds = new Set(stillUsed.map((e) => e.gameId));
    const orphanIds = gameIds.filter((id) => !stillUsedIds.has(id));
    if (orphanIds.length > 0) {
      await db.game.deleteMany({ where: { id: { in: orphanIds }, igdbId: null } });
    }
  }

  // 4. Delete the platform account
  await db.platformAccount.delete({ where: { id: accountId } });

  await appendDisconnectedBannerPlatform(userId, account.platform);

  return NextResponse.json({ success: true });
}
