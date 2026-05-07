"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { useGotdUi } from "@/components/recommend/gotd-ui-context";
import { cn } from "@/lib/utils";
import { PICKER_BTN_HOVER_TRANSITION, type PickerScoredEntry } from "../picker-types";

const GRID_N = 16;
const PAIR_COUNT = 8;
const GRID_WIN_DIALOG_DELAY_MS = 2000;

type DeckCell = { entry: PickerScoredEntry; pairId: number };

function shuffleDeck(cells: DeckCell[]): DeckCell[] {
  const a = [...cells];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function buildDeck(options: PickerScoredEntry[]): DeckCell[] | null {
  const eight = options.slice(0, PAIR_COUNT);
  if (eight.length < PAIR_COUNT) return null;
  const cells: DeckCell[] = [];
  eight.forEach((entry, pairId) => {
    cells.push({ entry, pairId });
    cells.push({ entry, pairId });
  });
  return shuffleDeck(cells);
}

export function GridPicker({
  options,
  loading,
  onWinner,
}: {
  options: PickerScoredEntry[];
  loading: boolean;
  onWinner: (row: PickerScoredEntry) => void;
}) {
  const u = useGotdUi();
  const [shuffleNonce, setShuffleNonce] = useState(0);
  const deck = useMemo(() => {
    if (options.length < PAIR_COUNT) return null;
    return buildDeck(options);
  }, [options, shuffleNonce]);

  const [revealed, setRevealed] = useState<boolean[]>(() => Array(GRID_N).fill(false));
  const [complete, setComplete] = useState(false);
  const [winPairId, setWinPairId] = useState<number | null>(null);
  const winDialogTimeoutRef = useRef<number | null>(null);

  const clearWinDialogTimeout = useCallback(() => {
    if (winDialogTimeoutRef.current != null) {
      window.clearTimeout(winDialogTimeoutRef.current);
      winDialogTimeoutRef.current = null;
    }
  }, []);

  const resetRound = useCallback(() => {
    clearWinDialogTimeout();
    setShuffleNonce((n) => n + 1);
    setRevealed(Array(GRID_N).fill(false));
    setComplete(false);
    setWinPairId(null);
  }, [clearWinDialogTimeout]);

  useEffect(() => () => clearWinDialogTimeout(), [clearWinDialogTimeout]);

  useEffect(() => {
    if (!complete) return;
    let cancelled = false;
    const timeoutIds: number[] = [];

    setRevealed((start) => {
      const hidden: number[] = [];
      for (let i = 0; i < GRID_N; i++) {
        if (!start[i]) hidden.push(i);
      }
      hidden.forEach((idx, j) => {
        const id = window.setTimeout(() => {
          if (cancelled) return;
          setRevealed((prev) => {
            if (prev[idx]) return prev;
            const next = [...prev];
            next[idx] = true;
            return next;
          });
        }, 520 + j * 55);
        timeoutIds.push(id);
      });
      return start;
    });

    return () => {
      cancelled = true;
      timeoutIds.forEach((id) => window.clearTimeout(id));
    };
  }, [complete]);

  const onCell = useCallback(
    (i: number) => {
      if (!deck || complete || revealed[i]) return;

      const next = [...revealed];
      next[i] = true;
      setRevealed(next);

      for (let pid = 0; pid < PAIR_COUNT; pid++) {
        const pairIdx: number[] = [];
        for (let k = 0; k < GRID_N; k++) {
          if (deck[k]!.pairId === pid && next[k]) pairIdx.push(k);
        }
        if (pairIdx.length === 2) {
          setComplete(true);
          setWinPairId(pid);
          const winnerEntry = deck[pairIdx[0]!]!.entry;
          clearWinDialogTimeout();
          winDialogTimeoutRef.current = window.setTimeout(() => {
            winDialogTimeoutRef.current = null;
            onWinner(winnerEntry);
          }, GRID_WIN_DIALOG_DELAY_MS);
          return;
        }
      }
    },
    [deck, complete, revealed, onWinner, clearWinDialogTimeout]
  );

  if (loading || options.length === 0) {
    return (
      <div className="flex min-h-[280px] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-500/80" aria-hidden />
        {u.loadingEllipsis}
      </div>
    );
  }

  if (!deck) {
    return (
      <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 px-4 text-center text-sm text-muted-foreground">
        <p>{u.gridNeedsGames(PAIR_COUNT)}</p>
        <p className="text-xs">{u.gridUseRefresh}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {u.gridMemoryPrefix ? (
          <span className="text-xs text-muted-foreground">{u.gridMemoryPrefix}</span>
        ) : null}
        <button
          type="button"
          onClick={resetRound}
          className={cn(
            "rounded-lg border border-emerald-500/35 bg-emerald-950/20 px-3 py-1.5 text-xs font-medium text-emerald-100/90",
            PICKER_BTN_HOVER_TRANSITION,
            "hover:border-emerald-400/50 hover:bg-emerald-950/35"
          )}
        >
          {u.gridNewGrid}
        </button>
      </div>
      {u.gridHelpLine ? (
        <p className="text-center text-xs text-muted-foreground">{u.gridHelpLine}</p>
      ) : null}
      <div
        className="mx-auto grid max-w-lg grid-cols-4 gap-2"
        role="grid"
        aria-label={u.gridMemoryAria}
      >
        {deck.map((cell, i) => {
          const faceUp = revealed[i];
          const isWinPair = winPairId !== null && cell.pairId === winPairId;
          return (
            <button
              key={`${cell.entry.entry.id}-${i}`}
              type="button"
              disabled={complete || revealed[i]}
              aria-pressed={faceUp}
              onClick={() => onCell(i)}
              className={cn(
                "relative aspect-square min-h-0 min-w-0 perspective-[1000px] outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                PICKER_BTN_HOVER_TRANSITION,
                !faceUp && !complete && "hover:scale-[1.03] active:scale-[0.98]"
              )}
            >
              <div
                className={cn(
                  "relative h-full w-full [transform-style:preserve-3d] transition-transform duration-500 ease-flip-card motion-reduce:duration-150",
                  faceUp ? "[transform:rotateY(180deg)]" : "[transform:rotateY(0deg)]"
                )}
              >
                {/* Arka yüz: ? (kapalıyken görünür) */}
                <div
                  className="absolute inset-0 flex items-center justify-center rounded-lg border-2 border-emerald-500/40 bg-emerald-500/10 [backface-visibility:hidden] [transform:translateZ(1px)]"
                >
                  <span className="text-lg font-bold text-emerald-400/70">?</span>
                </div>
                {/* Ön yüz: kapak (açılınca rotateY ile öne gelir) */}
                <div
                  className={cn(
                    "absolute inset-0 overflow-hidden rounded-lg border-2 [backface-visibility:hidden] [transform:rotateY(180deg)_translateZ(1px)]",
                    isWinPair
                      ? "border-emerald-300/70 ring-2 ring-emerald-400/35 ring-offset-0"
                      : "border-emerald-500/45"
                  )}
                >
                  {cell.entry.entry.game.coverUrl ? (
                    <Image
                      src={cell.entry.entry.game.coverUrl}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-muted p-0.5 text-center text-[8px]">
                      {cell.entry.entry.game.name}
                    </div>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
