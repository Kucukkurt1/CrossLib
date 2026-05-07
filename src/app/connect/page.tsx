import { Suspense } from "react";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { getAuthUserId } from "@/server/session";
import { ConnectGrid } from "@/components/connect/connect-grid";
import { ConnectSidebar } from "@/components/connect/connect-sidebar";
import { ConnectOauthToasts } from "@/components/connect/connect-oauth-toast";
import { ConnectReturnBanner } from "@/components/connect/connect-return-banner";
import { ConnectPageHeaderBlock } from "@/components/connect/connect-page-header";
import type { ConnectAccount } from "@/components/connect/connect-form-content";
import type { Platform } from "@prisma/client";

export const metadata = { title: "Connect platforms" };
/** Always fresh library counts for disconnect confirm (skip when 0 games). */
export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function safeAppPath(raw: string | string[] | undefined): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || typeof v !== "string") return null;
  if (!v.startsWith("/") || v.startsWith("//")) return null;
  return v;
}

export default async function ConnectPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const returnTo = safeAppPath(sp.next);
  const mslit = typeof sp.mslit === "string" ? sp.mslit : Array.isArray(sp.mslit) ? sp.mslit[0] : undefined;
  /** Dev: `/connect?mslit=1` — Microsoft karo ışığını önizle, DB yok. Prod’da yok sayılır. */
  const connectMsPreview = process.env.NODE_ENV === "development" && mslit === "1";

  const userId = await getAuthUserId();
  if (!userId) redirect("/login?callbackUrl=/connect");

  const accounts = await db.platformAccount.findMany({
    where: { userId },
    select: { id: true, platform: true, displayName: true },
  });

  const libraryCounts = await db.libraryEntry.groupBy({
    by: ["platform"],
    where: { userId },
    _count: { _all: true },
  });

  const gameCountByPlatform = Object.fromEntries(
    libraryCounts.map((row) => [row.platform, row._count._all])
  ) as Partial<Record<Platform, number>>;

  const accountByPlatform = Object.fromEntries(
    accounts.map((a) => [
      a.platform,
      {
        id: a.id,
        platform: a.platform,
        displayName: a.displayName,
      } satisfies ConnectAccount,
    ])
  ) as Partial<Record<Platform, ConnectAccount>>;

  return (
    <div className="container max-w-7xl py-8 sm:py-10">
      <Suspense fallback={null}>
        <ConnectOauthToasts />
      </Suspense>
      {returnTo ? <ConnectReturnBanner returnTo={returnTo} /> : null}
      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10 xl:gap-12">
        <div className="min-w-0 flex-1 space-y-6 lg:space-y-8">
          <ConnectPageHeaderBlock className="mb-0 sm:mb-0" />
          <ConnectGrid
            accountByPlatform={accountByPlatform}
            gameCountByPlatform={gameCountByPlatform}
            connectMsPreview={connectMsPreview}
          />
        </div>

        <aside className="shrink-0 lg:sticky lg:top-24 lg:w-[min(100%,320px)] xl:w-[340px]">
          <ConnectSidebar />
        </aside>
      </div>
    </div>
  );
}
