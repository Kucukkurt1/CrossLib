import { LibraryClient } from "@/components/library/library-client";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthSession } from "@/server/auth";
import { countScopedPlatformAccountsForUser, getConnectedPlatformsForUser } from "@/lib/user-platform-scope";

export const metadata = { title: "Library" };

export default async function LibraryPage() {
  const session = await getAuthSession();
  if (!session?.user?.id) redirect("/login?callbackUrl=/library");
  const userId = session.user.id;
  const [platformCount, connectedPlatforms] = await Promise.all([
    countScopedPlatformAccountsForUser(userId),
    getConnectedPlatformsForUser(userId),
  ]);

  return (
    <div className="container max-w-6xl py-8 sm:py-10">
      <Suspense
        fallback={
          <div className="flex min-h-[50vh] items-center justify-center rounded-2xl border border-dashed border-border/50 bg-card/20 text-muted-foreground">
            <span>Loading library…</span>
          </div>
        }
      >
        <LibraryClient
          showConnectBanner={platformCount === 0}
          connectedPlatforms={connectedPlatforms}
        />
      </Suspense>
    </div>
  );
}
