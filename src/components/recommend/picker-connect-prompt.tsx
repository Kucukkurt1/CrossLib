"use client";

import Link from "next/link";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/locale-provider";
import { gameOfDayCopy } from "@/lib/locale-ui";

export function PickerConnectPrompt() {
  const { locale } = useLocale();
  const u = gameOfDayCopy[locale];

  return (
    <div className="flex min-h-[20rem] flex-col items-center justify-center gap-6 rounded-2xl border border-dashed border-primary/30 bg-card/35 px-6 py-14 text-center shadow-inner shadow-black/20">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
        <Link2 className="h-7 w-7" strokeWidth={1.75} aria-hidden />
      </div>
      <div className="max-w-md space-y-2">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">{u.connectPromptTitle}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{u.connectPromptBody}</p>
      </div>
      <Button asChild variant="cta" size="lg" className="rounded-full px-8">
        <Link href="/connect?next=%2Frecommend">{u.connectPromptCta}</Link>
      </Button>
    </div>
  );
}
