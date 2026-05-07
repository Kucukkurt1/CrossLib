"use client";

import { BookOpen, Lock, Library, RefreshCw, Shield } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/components/locale-provider";
import { connectSidebarCopy } from "@/lib/locale-ui";

const ICONS = [BookOpen, Lock, RefreshCw, Shield] as const;

export function ConnectSidebar() {
  const { locale } = useLocale();
  const c = connectSidebarCopy[locale];

  return (
    <div className="space-y-4">
      <Card className="neon-card border-amber-500/25 bg-amber-500/[0.06] shadow-[0_0_28px_-8px_rgba(245,158,11,0.2)] backdrop-blur-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-amber-100/95">{c.limitationsTitle}</CardTitle>
          <CardDescription className="text-xs leading-relaxed text-amber-100/70">{c.limitationsBody}</CardDescription>
        </CardHeader>
      </Card>

      <Card className="neon-card border-border/50 bg-card/40 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{c.aboutTitle}</CardTitle>
          <CardDescription className="text-xs leading-relaxed sm:text-sm">{c.aboutLead}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          {c.items.map(({ title, text }, i) => {
            const Icon = ICONS[i] ?? Library;
            return (
              <div key={title} className="flex gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-primary/5 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium leading-snug">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
