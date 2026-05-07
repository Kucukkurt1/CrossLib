"use client";

import { useLocale } from "@/components/locale-provider";
import { commonUi } from "@/lib/locale-ui";

export function RecommendLoadingFallback() {
  const { locale } = useLocale();
  const c = commonUi[locale];

  return (
    <div className="flex min-h-[16rem] items-center justify-center rounded-2xl border border-dashed border-border/60 bg-card/30 text-sm text-muted-foreground">
      {c.loading}
    </div>
  );
}
