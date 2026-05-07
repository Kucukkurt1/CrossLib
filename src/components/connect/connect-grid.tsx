"use client";

import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { PLATFORM_META } from "@/lib/platforms";
import type { Platform } from "@prisma/client";
import { ConnectPlatformLogo } from "@/components/connect/connect-platform-logo";
import {
  ConnectFormContent,
  GogConnectInstruction,
  SteamConnectBrief,
  getFieldHintForPlatform,
  type ConnectAccount,
} from "@/components/connect/connect-form-content";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  toastPlatformConnected,
  toastPlatformDisconnected,
} from "@/lib/platform-connect-toast";

const PLATFORMS_ORDER: Platform[] = [
  "STEAM",
  "EPIC",
  "GOG",
  "XBOX",
  "PSN",
  "MICROSOFT_STORE",
  "AMAZON",
  "EA",
  "UBISOFT",
  "OTHER",
];

const REFRESH_DEBOUNCE_MS = 120;

/** In-flight manual link: no account id yet (second click = cancel). */
const LINKING_SENTINEL = "__linking__";

interface Props {
  accountByPlatform: Partial<Record<Platform, ConnectAccount>>;
  gameCountByPlatform: Partial<Record<Platform, number>>;
  connectMsPreview?: boolean;
}

function isAbortError(e: unknown): boolean {
  return (
    (e instanceof DOMException && e.name === "AbortError") ||
    (e instanceof Error && e.name === "AbortError")
  );
}

export function ConnectGrid({
  accountByPlatform,
  gameCountByPlatform,
  connectMsPreview = false,
}: Props) {
  const router = useRouter();
  const [openPlatform, setOpenPlatform] = useState<Platform | null>(null);
  const [optimisticLinked, setOptimisticLinked] = useState<Partial<Record<Platform, true>>>({});
  const [optimisticUnlinked, setOptimisticUnlinked] = useState<Partial<Record<Platform, true>>>({});
  const abortByPlatform = useRef<Map<Platform, AbortController>>(new Map());
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Real account id from last connect response until server props catch up; LINKING_SENTINEL while POST in flight. */
  const pendingManualAccountIdRef = useRef<Partial<Record<Platform, string>>>({});

  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null;
      startTransition(() => {
        router.refresh();
      });
    }, REFRESH_DEBOUNCE_MS);
  }, [router]);

  useEffect(() => {
    return () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, []);

  useEffect(() => {
    setOptimisticLinked((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const p of Object.keys(prev) as Platform[]) {
        if (prev[p] && accountByPlatform[p]) {
          delete next[p];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setOptimisticUnlinked((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const p of Object.keys(prev) as Platform[]) {
        if (prev[p] && !accountByPlatform[p]) {
          delete next[p];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    for (const p of PLATFORMS_ORDER) {
      if (accountByPlatform[p] && pendingManualAccountIdRef.current[p]) {
        delete pendingManualAccountIdRef.current[p];
      }
    }
  }, [accountByPlatform]);

  const selected = openPlatform;
  const meta = selected ? PLATFORM_META[selected] : null;
  const account = selected ? accountByPlatform[selected] ?? null : null;
  const hint = meta && selected && meta.connectType !== "manual" ? getFieldHintForPlatform(meta, selected) : "";
  const dialogLogoLit = !!account || (connectMsPreview && selected === "MICROSOFT_STORE");

  function takeAbort(platform: Platform): { signal: AbortSignal; controller: AbortController } {
    abortByPlatform.current.get(platform)?.abort();
    const controller = new AbortController();
    abortByPlatform.current.set(platform, controller);
    return { signal: controller.signal, controller };
  }

  function clearPending(platform: Platform) {
    delete pendingManualAccountIdRef.current[platform];
  }

  async function handleManualTile(platform: Platform) {
    const m = PLATFORM_META[platform];
    const serverAcc = accountByPlatform[platform];
    const pend = pendingManualAccountIdRef.current[platform];

    const previewOnly =
      connectMsPreview &&
      platform === "MICROSOFT_STORE" &&
      !serverAcc &&
      pend === undefined &&
      !optimisticLinked[platform];

    if (previewOnly) {
      await runManualLink(platform, m);
      return;
    }

    if (pend === LINKING_SENTINEL) {
      abortByPlatform.current.get(platform)?.abort();
      clearPending(platform);
      setOptimisticLinked((s) => {
        const next = { ...s };
        delete next[platform];
        return next;
      });
      return;
    }

    const realId =
      !optimisticUnlinked[platform] && serverAcc
        ? serverAcc.id
        : !optimisticUnlinked[platform] && pend && pend !== LINKING_SENTINEL
          ? pend
          : null;

    if (realId) {
      const acc: ConnectAccount = serverAcc ?? {
        id: realId,
        platform,
        displayName: null,
      };
      await runManualDisconnect(platform, m, acc);
      return;
    }

    await runManualLink(platform, m);
  }

  async function runManualDisconnect(
    platform: Platform,
    m: (typeof PLATFORM_META)[Platform],
    acc: ConnectAccount
  ) {
    const gameCount = gameCountByPlatform[platform] ?? 0;
    if (
      gameCount > 0 &&
      !confirm(`Disconnect ${m.label}? This will remove all ${m.label} games from your library.`)
    ) {
      return;
    }
    const { signal, controller } = takeAbort(platform);
    setOptimisticUnlinked((s) => ({ ...s, [platform]: true }));
    try {
      const res = await fetch("/api/platforms", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: acc.id }),
        signal,
      });
      const data = (await res.json()) as { success?: boolean; error?: string };

      if (res.status === 404) {
        clearPending(platform);
        toastPlatformDisconnected(platform, `${m.label} disconnected.`);
        scheduleRefresh();
        return;
      }

      if (!res.ok) {
        toast.error(data.error ?? "Disconnect failed");
        setOptimisticUnlinked((s) => {
          const next = { ...s };
          delete next[platform];
          return next;
        });
      } else {
        clearPending(platform);
        toastPlatformDisconnected(platform, `${m.label} disconnected.`);
        scheduleRefresh();
      }
    } catch (e) {
      if (isAbortError(e)) {
        setOptimisticUnlinked((s) => {
          const next = { ...s };
          delete next[platform];
          return next;
        });
        return;
      }
      toast.error("Network error");
      setOptimisticUnlinked((s) => {
        const next = { ...s };
        delete next[platform];
        return next;
      });
    } finally {
      if (abortByPlatform.current.get(platform) === controller) {
        abortByPlatform.current.delete(platform);
      }
    }
  }

  async function runManualLink(platform: Platform, m: (typeof PLATFORM_META)[Platform]) {
    pendingManualAccountIdRef.current[platform] = LINKING_SENTINEL;
    const { signal, controller } = takeAbort(platform);
    setOptimisticLinked((s) => ({ ...s, [platform]: true }));
    try {
      const res = await fetch(`/api/platforms/${platform.toLowerCase()}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
        signal,
      });
      const data = (await res.json()) as {
        account?: { id: string; displayName: string | null };
        error?: string;
      };
      if (!res.ok) {
        clearPending(platform);
        toast.error(data.error ?? "Could not link");
        setOptimisticLinked((s) => {
          const next = { ...s };
          delete next[platform];
          return next;
        });
      } else if (data.account?.id) {
        pendingManualAccountIdRef.current[platform] = data.account.id;
        toastPlatformConnected(platform, `${m.label} added to your connected sources.`);
        scheduleRefresh();
      } else {
        clearPending(platform);
        setOptimisticLinked((s) => {
          const next = { ...s };
          delete next[platform];
          return next;
        });
      }
    } catch (e) {
      if (isAbortError(e)) {
        clearPending(platform);
        setOptimisticLinked((s) => {
          const next = { ...s };
          delete next[platform];
          return next;
        });
        return;
      }
      clearPending(platform);
      toast.error("Network error");
      setOptimisticLinked((s) => {
        const next = { ...s };
        delete next[platform];
        return next;
      });
    } finally {
      if (abortByPlatform.current.get(platform) === controller) {
        abortByPlatform.current.delete(platform);
      }
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        {PLATFORMS_ORDER.map((platform) => {
          const m = PLATFORM_META[platform];
          const hasAccount = !!accountByPlatform[platform];
          const previewLit = connectMsPreview && platform === "MICROSOFT_STORE";
          const linked =
            (!!optimisticUnlinked[platform] ? false : hasAccount) || !!optimisticLinked[platform];
          const isLit = previewLit || linked;
          const strongLitGlow = isLit;
          const isManual = m.connectType === "manual";
          const dn = accountByPlatform[platform]?.displayName?.trim();
          const subtitleName =
            dn ||
            (optimisticLinked[platform] && !hasAccount ? m.label : null);

          return (
            <button
              key={platform}
              type="button"
              onClick={() => {
                if (isManual) {
                  void handleManualTile(platform);
                  setOpenPlatform(null);
                } else {
                  setOpenPlatform(platform);
                }
              }}
              className={cn(
                "group relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 text-center transition-all duration-300",
                "min-h-[124px] sm:min-h-[132px]",
                "focus:outline-none focus:ring-2 focus:ring-sky-500/50 focus:ring-offset-2 focus:ring-offset-background",
                isLit
                  ? "border-[var(--p-brand)] bg-[var(--p-brand)]/8"
                  : "border-border/40 bg-card/25 hover:border-border/70 hover:bg-card/40"
              )}
              style={
                {
                  ["--p-brand" as string]: m.color,
                  boxShadow: isLit
                    ? strongLitGlow
                      ? `0 0 44px -6px ${m.color}80, 0 0 18px -4px ${m.color}50, inset 0 1px 0 0 ${m.color}28`
                      : `0 0 32px -10px ${m.color}55, inset 0 1px 0 0 ${m.color}18`
                    : undefined,
                } as React.CSSProperties
              }
            >
              {isLit && (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-[var(--p-brand)] text-white shadow-sm">
                  <Check className="h-3 w-3" strokeWidth={2.5} />
                </span>
              )}
              <span className="relative flex w-full flex-col items-center gap-1.5">
                <ConnectPlatformLogo platform={platform} meta={m} connected={isLit} />
                <span
                  className={cn(
                    "line-clamp-2 w-full text-[11px] font-medium leading-tight sm:text-xs",
                    isLit ? "text-foreground" : "text-muted-foreground group-hover:text-foreground/90"
                  )}
                >
                  {m.label}
                </span>
                {m.connectType === "manual" && (
                  <span className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground/85">
                    Yalnızca manuel
                  </span>
                )}
                {subtitleName && (
                  <span className="line-clamp-1 w-full text-[10px] text-emerald-400/90 sm:text-xs">
                    {subtitleName}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <Dialog
        open={selected !== null && meta?.connectType !== "manual"}
        onOpenChange={(o) => {
          if (!o) setOpenPlatform(null);
        }}
      >
        <DialogContent className="max-w-md sm:max-w-lg">
          {selected && meta && meta.connectType !== "manual" && (
            <>
              <DialogHeader>
                <div className="mx-auto mb-1 sm:mx-0">
                  <ConnectPlatformLogo
                    platform={selected}
                    meta={meta}
                    connected={dialogLogoLit}
                  />
                </div>
                <DialogTitle className="text-center sm:text-left">{meta.label}</DialogTitle>
                {selected === "GOG" ? (
                  <DialogDescription asChild>
                    <div className="text-left sm:max-h-[40vh] sm:overflow-y-auto sm:pr-1">
                      <GogConnectInstruction />
                    </div>
                  </DialogDescription>
                ) : selected === "STEAM" ? (
                  <DialogDescription asChild>
                    <div className="text-left">
                      <SteamConnectBrief />
                    </div>
                  </DialogDescription>
                ) : selected === "EPIC" ? (
                  <DialogDescription className="text-left text-xs text-muted-foreground sm:text-sm">
                    Epic Games oyun kütüphanenizi bağlamak için lütfen aşağıdaki adımları sırasıyla uygulayınız. Hesap
                    şifreniz talep edilmemektedir.
                  </DialogDescription>
                ) : (
                  <DialogDescription className="text-left text-xs text-muted-foreground sm:text-sm">
                    {hint}
                  </DialogDescription>
                )}
              </DialogHeader>
              <ConnectFormContent
                key={selected + (account?.id ?? "new")}
                platform={selected}
                meta={meta}
                initialAccount={account}
                libraryGameCount={gameCountByPlatform[selected] ?? 0}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
