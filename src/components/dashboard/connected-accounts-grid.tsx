"use client";

import type { CSSProperties } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Unplug } from "lucide-react";
import { ConnectPlatformLogo } from "@/components/connect/connect-platform-logo";
import { SyncButton } from "@/components/dashboard/sync-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PLATFORM_META, isManualLibraryPlatform } from "@/lib/platforms";
import { toastPlatformDisconnected } from "@/lib/platform-connect-toast";
import { toast } from "sonner";
import { cn, formatRelativeDate, formatDateTimeInTimeZone } from "@/lib/utils";
import { useLocale } from "@/components/locale-provider";
import { dashboardCopy } from "@/lib/locale-ui";
import type { Platform, SyncStatus } from "@prisma/client";

export type DashboardAccount = {
  id: string;
  platform: Platform;
  displayName: string | null;
  gameCount: number;
  lastSyncedAt: Date | string | null;
  createdAt: Date | string;
  syncStatus: SyncStatus;
};

function statusIcon(status: SyncStatus) {
  switch (status) {
    case "OK":
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden />;
    case "ERROR":
      return <AlertCircle className="h-3.5 w-3.5 text-destructive" aria-hidden />;
    case "SYNCING":
      return <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden />;
    default:
      return <span className="h-3.5 w-3.5 rounded-full bg-muted-foreground/50" aria-hidden />;
  }
}

export function ConnectedAccountsGrid({ accounts }: { accounts: DashboardAccount[] }) {
  const router = useRouter();
  const { locale } = useLocale();
  const d = dashboardCopy[locale];
  const dtLocale = locale === "tr" ? "tr-TR" : "en-US";
  const [disconnectTarget, setDisconnectTarget] = useState<DashboardAccount | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  if (accounts.length === 0) return null;

  async function confirmDisconnect() {
    if (!disconnectTarget) return;
    const meta = PLATFORM_META[disconnectTarget.platform];
    setDisconnecting(true);
    try {
      const res = await fetch("/api/platforms", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: disconnectTarget.id }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Disconnect failed");
      } else {
        setDisconnectTarget(null);
        toastPlatformDisconnected(disconnectTarget.platform, `${meta.label} disconnected and games removed.`);
        router.refresh();
      }
    } catch {
      toast.error("Network error");
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <>
      <Dialog open={disconnectTarget !== null} onOpenChange={(open) => !open && !disconnecting && setDisconnectTarget(null)}>
        <DialogContent className="sm:max-w-md">
          {disconnectTarget ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Unplug className="h-5 w-5 text-muted-foreground" aria-hidden />
                  {d.disconnectDialogTitle(PLATFORM_META[disconnectTarget.platform].label)}
                </DialogTitle>
                <DialogDescription className="text-left pt-1">
                  {disconnectTarget.gameCount > 0
                    ? d.disconnectDialogConfirmWithGames(disconnectTarget.gameCount)
                    : d.disconnectDialogConfirmEmpty}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button type="button" variant="outline" onClick={() => setDisconnectTarget(null)} disabled={disconnecting}>
                  {d.disconnectCancel}
                </Button>
                <Button type="button" variant="destructive" onClick={() => void confirmDisconnect()} disabled={disconnecting}>
                  {disconnecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Unplug className="h-4 w-4" />
                  )}
                  {d.disconnectConfirm}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {accounts.map((account) => {
        const meta = PLATFORM_META[account.platform];
        const manualSource = isManualLibraryPlatform(account.platform);
        const connectedWhen = formatDateTimeInTimeZone(account.createdAt, "Europe/Istanbul", dtLocale);
        const rel = formatRelativeDate(account.lastSyncedAt, locale);
        const lastLine = manualSource ? d.lastSyncedManual(rel) : d.lastSyncedAuto(rel);
        return (
          <div
            key={account.id}
            className={cn(
              "group relative flex flex-col overflow-hidden rounded-2xl border-2 transition-all duration-300",
              "bg-gradient-to-b from-card/90 to-card/50 backdrop-blur-sm",
              "hover:-translate-y-0.5 hover:shadow-lg"
            )}
            style={
              {
                ["--p-brand" as string]: meta.color,
                borderColor: `color-mix(in srgb, ${meta.color} 35%, hsl(var(--border)))`,
                boxShadow: `0 0 28px -8px color-mix(in srgb, ${meta.color} 25%, transparent), inset 0 1px 0 0 color-mix(in srgb, ${meta.color} 20%, transparent)`,
              } as CSSProperties
            }
          >
            <button
              type="button"
              onClick={() => setDisconnectTarget(account)}
              className={cn(
                "relative flex w-full flex-col p-5 pb-4 text-left outline-none transition-colors",
                "focus-visible:z-[1] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              )}
              aria-label={d.disconnectAria(meta.label)}
            >
              <div
                className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl"
                style={{ background: meta.color }}
              />

              <div className="relative flex items-start gap-4">
                <div
                  className="flex shrink-0 items-center justify-center rounded-2xl border border-white/5 bg-background/40 p-2 shadow-inner"
                  style={{
                    boxShadow: `0 0 0 1px color-mix(in srgb, ${meta.color} 25%, transparent), 0 8px 24px -6px color-mix(in srgb, ${meta.color} 40%, transparent)`,
                  }}
                >
                  <ConnectPlatformLogo platform={account.platform} meta={meta} connected />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold tracking-tight sm:text-base">{meta.label}</h3>
                    <span className="shrink-0" title={account.syncStatus}>
                      {statusIcon(account.syncStatus)}
                    </span>
                  </div>
                  {account.displayName ? (
                    <p className="truncate text-xs text-muted-foreground sm:text-sm" title={account.displayName ?? undefined}>
                      {account.displayName}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground/80">{d.connectedAccountPlaceholder}</p>
                  )}
                  <p className="pt-0.5 text-lg font-bold tabular-nums text-foreground sm:text-xl">
                    {account.gameCount.toLocaleString(dtLocale)}{" "}
                    <span className="text-xs font-medium text-muted-foreground sm:text-sm">{d.connectedCardGames}</span>
                  </p>
                </div>
              </div>
            </button>

            <div className="relative flex items-center justify-between gap-2 border-t border-border/50 px-5 pb-5 pt-4 text-xs text-muted-foreground sm:text-sm">
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="block truncate" title={connectedWhen}>
                  {d.connectedAtLine(connectedWhen)}
                </span>
                <span
                  title={
                    manualSource
                      ? locale === "tr"
                        ? "Son sync: bu kaynakla yerelde eşleşen satırlar — platform kataloğu çekilmez."
                        : "Last sync (ties rows locally — catalog is not fetched from the store)"
                      : undefined
                  }
                >
                  {lastLine}
                </span>
              </span>
              <SyncButton accountId={account.id} platform={account.platform} />
            </div>
          </div>
        );
      })}
      </div>
    </>
  );
}
