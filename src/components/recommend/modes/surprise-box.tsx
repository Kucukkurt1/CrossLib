"use client";

import { useState, useCallback } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { useGotdUi } from "@/components/recommend/gotd-ui-context";
import { cn } from "@/lib/utils";
import { PICKER_BTN_HOVER_TRANSITION, type PickerScoredEntry } from "../picker-types";

type Phase = "idle" | "opening" | "done";

const WINNER_DELAY_MS = 900;

/** Shared ribbon width — lid and body must match */
const RIBBON_W = "w-[13%] min-w-[11px]";

export function SurpriseBoxPicker({
  options,
  loading,
  onWinner,
}: {
  options: PickerScoredEntry[];
  loading: boolean;
  onWinner: (row: PickerScoredEntry) => void;
}) {
  const u = useGotdUi();
  const [phase, setPhase] = useState<Phase>("idle");
  const [revealed, setRevealed] = useState<PickerScoredEntry | null>(null);

  const open = useCallback(() => {
    if (phase !== "idle" || options.length === 0) return;
    const pick = options[Math.floor(Math.random() * options.length)]!;
    setRevealed(pick);
    setPhase("opening");
    window.setTimeout(() => {
      setPhase("done");
      onWinner(pick);
    }, WINNER_DELAY_MS);
  }, [phase, options, onWinner]);

  if (loading || options.length === 0) {
    return (
      <div className="flex min-h-[280px] items-center justify-center gap-2 text-sm text-red-200/80">
        <Loader2 className="h-5 w-5 animate-spin text-amber-400" aria-hidden />
        {u.modeLoading}
      </div>
    );
  }

  const lidLifted = phase !== "idle";

  return (
    <div className="flex flex-col items-center gap-7 py-2">
      <button
        type="button"
        disabled={lidLifted}
        onClick={open}
        aria-label={u.surpriseBoxAria}
        className={cn(
          "relative mx-auto w-full max-w-[260px] text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80 focus-visible:ring-offset-2 focus-visible:ring-offset-red-950/80",
          PICKER_BTN_HOVER_TRANSITION,
          phase === "idle" && "cursor-pointer enabled:hover:opacity-[0.98] enabled:active:scale-[0.99]",
          lidLifted && "pointer-events-none cursor-default"
        )}
      >
        {/* Tek sütun: kapak ve gövde aynı genişlik, orta çizgide çift border yok */}
        <div className="flex w-full flex-col items-stretch" style={{ perspective: "960px" }}>
          <div
            className={cn(
              "relative z-30 w-full rounded-t-2xl border-2 border-red-950/80 border-b-0",
              "bg-gradient-to-b from-red-400 via-red-600 to-red-800",
              "shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_10px_28px_rgba(0,0,0,0.5)]",
              "min-h-[6rem] transition-[transform,opacity,box-shadow] duration-surprise-reveal ease-surprise-box sm:min-h-[6.5rem]",
              lidLifted &&
                "-translate-y-[128%] translate-x-[8%] -rotate-[14deg] opacity-[0.96] shadow-[0_28px_50px_rgba(0,0,0,0.55)]"
            )}
            style={{ transformOrigin: "50% 100%" }}
            aria-hidden
          >
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-2xl opacity-45">
              <span className="absolute left-[10%] top-3 h-1 w-1 rounded-full bg-white" />
              <span className="absolute right-[15%] top-5 h-1.5 w-1.5 rounded-full bg-white/90" />
              <span className="absolute left-[40%] top-8 h-1 w-1 rounded-full bg-white/80" />
              <span className="absolute right-[35%] top-10 h-1 w-1 rounded-full bg-white/70" />
            </div>
            <div
              className={cn(
                "absolute left-1/2 top-0 h-full -translate-x-1/2 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-800 shadow-[inset_0_0_8px_rgba(255,255,255,0.35)]",
                RIBBON_W
              )}
            />
            <div className="absolute left-0 top-[44%] h-[13%] w-full -translate-y-1/2 bg-gradient-to-r from-amber-200 via-amber-400 to-amber-800 shadow-[inset_0_0_8px_rgba(255,255,255,0.3)]" />
            <div className="pointer-events-none absolute left-1/2 top-2 z-10 flex -translate-x-1/2 items-center justify-center">
              <div className="relative flex items-center">
                <div
                  className="h-9 w-11 rounded-full bg-gradient-to-br from-amber-200 to-amber-700 shadow-md ring-1 ring-amber-100/40"
                  style={{ transform: "rotate(-22deg) translateX(4px)" }}
                />
                <div
                  className="h-9 w-11 rounded-full bg-gradient-to-br from-amber-200 to-amber-700 shadow-md ring-1 ring-amber-100/40"
                  style={{ transform: "rotate(22deg) translateX(-4px)" }}
                />
                <div className="absolute left-1/2 top-1/2 z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-amber-900/95 shadow-inner ring-1 ring-amber-600/50" />
              </div>
            </div>
          </div>

          <div
            className={cn(
              "relative z-10 w-full rounded-b-2xl border-2 border-red-950/80 border-t-0",
              "bg-gradient-to-b from-red-700 via-red-800 to-red-950",
              "shadow-[inset_0_6px_16px_rgba(0,0,0,0.35),0_18px_36px_rgba(0,0,0,0.45)]",
              "px-3 pb-4 pt-4 sm:px-4 sm:pb-5"
            )}
          >
            <div
              className={cn(
                "absolute left-1/2 top-0 h-full -translate-x-1/2 bg-gradient-to-b from-amber-600 to-amber-900 shadow-[inset_0_0_10px_rgba(0,0,0,0.25)]",
                RIBBON_W
              )}
            />

            {/* İçerik: kapalıyken sadece kırmızı tonlar, siyah kutu / yazı yok */}
            <div className="relative z-20 flex min-h-[10.5rem] items-center justify-center sm:min-h-[11rem]">
              <div
                className={cn(
                  "relative flex w-full max-w-[12rem] flex-col items-center justify-center transition-all duration-500 ease-out",
                  phase === "idle" && "pointer-events-none h-0 min-h-0 scale-95 opacity-0",
                  phase !== "idle" && "scale-100 opacity-100 delay-200"
                )}
              >
                {revealed ? (
                  revealed.entry.game.coverUrl ? (
                    <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg shadow-xl ring-2 ring-amber-500/50 ring-offset-2 ring-offset-red-950/80">
                      <Image
                        src={revealed.entry.game.coverUrl}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="(max-width:640px) 45vw, 192px"
                      />
                    </div>
                  ) : (
                    <p className="px-2 text-center text-sm font-semibold text-red-100/95">{revealed.entry.game.name}</p>
                  )
                ) : null}
                {revealed && revealed.entry.game.coverUrl ? (
                  <p className="mt-2 line-clamp-2 text-center text-xs font-medium text-amber-100/90">{revealed.entry.game.name}</p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </button>

      {phase === "idle" ? (
        <p className="max-w-sm px-4 text-center text-sm text-red-100/70">
          Tap the gift box — the lid opens and your game appears inside.
        </p>
      ) : phase === "opening" ? (
        <p className="text-sm font-medium text-amber-200/90">Ho ho ho…</p>
      ) : null}
    </div>
  );
}
