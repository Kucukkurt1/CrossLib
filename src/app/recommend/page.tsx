import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthSession } from "@/server/auth";
import { countScopedPlatformAccountsForUser } from "@/lib/user-platform-scope";
import { RecommendClient } from "@/components/recommend/recommend-client";
import { PickerConnectPrompt } from "@/components/recommend/picker-connect-prompt";
import { RecommendPageHero } from "@/components/recommend/recommend-page-hero";
import { RecommendLoadingFallback } from "@/components/recommend/recommend-loading-fallback";

export const metadata = { title: "Game of the Day" };

export default async function RecommendPage() {
  const session = await getAuthSession();
  if (!session?.user?.id) redirect("/login?callbackUrl=/recommend");

  const platformCount = await countScopedPlatformAccountsForUser(session.user.id);
  const needsConnect = platformCount === 0;

  return (
    <div className="relative min-h-[calc(100dvh-5rem)]">
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-90" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_50%_-25%,hsl(215_90%_58%/0.14),transparent_52%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_100%_55%,hsl(215_90%_58%/0.1),transparent_58%)]" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
      </div>

      <div className="container w-full max-w-screen-2xl px-4 py-8 sm:px-6 md:px-8 lg:px-10 lg:py-12">
        <RecommendPageHero />

        {needsConnect ? (
          <PickerConnectPrompt />
        ) : (
          <Suspense fallback={<RecommendLoadingFallback />}>
            <RecommendClient />
          </Suspense>
        )}
      </div>
    </div>
  );
}
