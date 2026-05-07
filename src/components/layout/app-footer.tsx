"use client";

import { useLocale } from "@/components/locale-provider";
import { footerCopy } from "@/lib/locale-ui";

export function AppFooter() {
  const { locale } = useLocale();
  const f = footerCopy[locale];

  return (
    <footer className="relative border-t border-border/50 bg-background/40 py-8 text-center text-sm text-muted-foreground backdrop-blur-sm">
      <p className="text-xs font-medium uppercase tracking-widest text-foreground/50">{f.brand}</p>
      <p className="mt-1 text-xs">{f.tagline}</p>
    </footer>
  );
}
