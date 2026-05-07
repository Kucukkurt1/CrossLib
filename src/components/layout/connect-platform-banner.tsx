"use client";

import Link from "next/link";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/locale-provider";
import { connectBannerUi } from "@/lib/locale-ui";

type BannerVariant = "dashboard" | "stats" | "library";

export function ConnectPlatformBanner({ variant }: { variant: BannerVariant }) {
  const { locale } = useLocale();
  const b = connectBannerUi[locale];
  const detail =
    variant === "dashboard"
      ? b.detailDashboard
      : variant === "stats"
        ? b.detailStats
        : b.detailLibraryOnboarding;

  return (
    <div
      className="flex flex-col gap-4 rounded-2xl border border-amber-500/35 bg-amber-500/[0.07] px-4 py-4 shadow-sm backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4"
      role="status"
    >
      <div className="flex min-w-0 gap-3">
        <Link2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden />
        <p className="text-sm leading-relaxed text-amber-100/95">
          <span className="font-semibold text-amber-50">{b.noPlatformsBold}</span> {b.connectInlineLead}{" "}
          {detail}
        </p>
      </div>
      <Button asChild variant="cta" size="sm" className="h-10 shrink-0 rounded-full px-5">
        <Link href="/connect">{b.connectCta}</Link>
      </Button>
    </div>
  );
}
