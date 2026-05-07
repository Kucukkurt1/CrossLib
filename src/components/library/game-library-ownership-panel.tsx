"use client";

import type { LucideIcon } from "lucide-react";
import { Clock, CalendarDays, Library } from "lucide-react";
import { ConnectPlatformLogo } from "@/components/connect/connect-platform-logo";
import { formatPlaytime, formatRelativeDate, cn } from "@/lib/utils";
import { useLocale } from "@/components/locale-provider";
import { PLATFORM_META } from "@/lib/platforms";
import type { Platform } from "@prisma/client";

export type OwnershipEntry = {
  id: string;
  platform: string;
  playtimeMinutes: number;
  accountLabel: string | null;
};

interface Props {
  entries: OwnershipEntry[];
  totalPlaytime: number;
  lastPlayed: Date | undefined;
  className?: string;
}

function StatItem({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border/40",
        "bg-gradient-to-b from-white/[0.04] to-card/30 p-3 shadow-md shadow-black/10 sm:p-3.5"
      )}
    >
      <Icon
        className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 text-primary/25"
        strokeWidth={1.5}
        aria-hidden
      />
      <p className="pr-5 text-lg font-semibold tabular-nums tracking-tight text-foreground sm:text-xl">
        {value}
      </p>
      <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-[11px]">
        {label}
      </p>
    </div>
  );
}

export function GameLibraryOwnershipPanel({ entries, totalPlaytime, lastPlayed, className }: Props) {
  if (entries.length === 0) return null;

  const n = entries.length;
  const { locale } = useLocale();

  return (
    <section className={cn("mb-8", className)}>
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border/50 bg-primary/10 text-primary">
          <Library className="h-4 w-4" strokeWidth={1.8} />
        </div>
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[10px]">
            In your library
          </p>
          <h2 className="text-base font-semibold tracking-tight sm:text-lg">Your collection</h2>
        </div>
      </div>

      <div
        className={cn(
          "overflow-hidden rounded-2xl border border-border/40",
          "bg-gradient-to-b from-card/95 to-card/50 shadow-xl shadow-black/20"
        )}
      >
        <div className="grid grid-cols-1 gap-2.5 border-b border-border/30 p-3 sm:grid-cols-3 sm:gap-2.5 sm:p-4">
          <StatItem icon={Clock} label="Total playtime" value={formatPlaytime(totalPlaytime)} />
          <StatItem icon={Library} label="Stores" value={String(n)} />
          <StatItem icon={CalendarDays} label="Last played" value={formatRelativeDate(lastPlayed, locale)} />
        </div>

        <div className="px-3 pb-3 pt-2.5 sm:px-4 sm:pb-4 sm:pt-3">
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((entry) => {
              const p = entry.platform as Platform;
              const meta = PLATFORM_META[p];
              return (
                <li
                  key={entry.id}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border border-border/35",
                    "bg-gradient-to-br from-primary/[0.05] to-card/40 p-2.5 shadow-inner",
                    "transition-colors hover:border-primary/18"
                  )}
                >
                  <div className="shrink-0 rounded-lg border border-border/30 bg-card/50 p-1.5 shadow-sm">
                    <ConnectPlatformLogo platform={p} meta={meta} connected size="sm" />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <span className="sr-only">{meta.label}</span>
                    <p className="text-sm font-semibold tabular-nums leading-none text-foreground sm:text-base">
                      {formatPlaytime(entry.playtimeMinutes)}
                    </p>
                    {entry.accountLabel && (
                      <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-xs">{entry.accountLabel}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
