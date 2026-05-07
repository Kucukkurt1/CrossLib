import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { getAuthSession } from "@/server/auth";
import { DashboardPageClient } from "@/components/dashboard/dashboard-page-client";
import { DashboardEnter } from "./dashboard-enter";
import { countDistinctUserGames } from "@/lib/user-library-counts";
import { SCOPED_PLATFORM_CONNECT_EXCLUDE } from "@/lib/user-platform-scope";
import { comparePlatformsDashboardOrder } from "@/lib/platforms";
import { Platform, type SyncStatus } from "@prisma/client";
import type { DashboardAccount } from "@/components/dashboard/connected-accounts-grid";

const DASHBOARD_IGNORE_PLATFORMS = SCOPED_PLATFORM_CONNECT_EXCLUDE;

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await getAuthSession();
  if (!session?.user?.id) redirect("/login?callbackUrl=/dashboard");

  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login?callbackUrl=/dashboard");

  const uid = session.user.id;
  const libraryScope = {
    userId: uid,
    hidden: false,
    platform: { notIn: DASHBOARD_IGNORE_PLATFORMS },
  } as const;

  const [accounts, playtimeSummary, totalGames] = await Promise.all([
    db.platformAccount.findMany({
      where: { userId: uid, platform: { notIn: DASHBOARD_IGNORE_PLATFORMS } },
      include: { _count: { select: { libraryEntries: true } } },
    }),
    db.libraryEntry.aggregate({
      where: libraryScope,
      _sum: { playtimeMinutes: true },
    }),
    countDistinctUserGames(uid, { excludePlatforms: DASHBOARD_IGNORE_PLATFORMS }),
  ]);

  const totalPlayMinutes = playtimeSummary._sum.playtimeMinutes ?? 0;
  const totalHours = Math.floor(totalPlayMinutes / 60);
  const avgPerGameMins = totalGames ? Math.round(totalPlayMinutes / totalGames) : 0;
  const displayName = user.name ?? user.email ?? "player";

  const accountRows: DashboardAccount[] = accounts
    .map((a) => ({
      id: a.id,
      platform: a.platform as Platform,
      displayName: a.displayName,
      gameCount: a._count.libraryEntries,
      lastSyncedAt: a.lastSyncedAt,
      createdAt: a.createdAt,
      syncStatus: a.syncStatus as SyncStatus,
    }))
    .sort((x, y) => comparePlatformsDashboardOrder(x.platform, y.platform));

  return (
    <DashboardEnter>
      <DashboardPageClient
        displayName={displayName}
        accountRows={accountRows}
        platformCount={accounts.length}
        totalGames={totalGames}
        totalHours={totalHours}
        avgPerGameMins={avgPerGameMins}
      />
    </DashboardEnter>
  );
}
