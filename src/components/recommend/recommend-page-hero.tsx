"use client";

import { useLocale } from "@/components/locale-provider";
import { gameOfDayCopy } from "@/lib/locale-ui";

export function RecommendPageHero() {
  const { locale } = useLocale();
  const u = gameOfDayCopy[locale];

  return (
    <header className="mb-10 max-w-3xl space-y-5 lg:mb-12">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">{u.heroKicker}</p>
      <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
        {u.heroTitle}
      </h1>
      <p className="text-lg leading-relaxed text-muted-foreground sm:text-xl">{u.heroLead}</p>
    </header>
  );
}
