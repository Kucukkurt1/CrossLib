"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { useGotdUi } from "@/components/recommend/gotd-ui-context";
import { cn } from "@/lib/utils";
import { PICKER_BTN_HOVER_TRANSITION, type PickerScoredEntry } from "../picker-types";

const ELIM_SLIDE_MS = 360;

function ElimCardBody({
  entry,
  variant,
}: {
  entry: PickerScoredEntry;
  variant: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "animate-in fade-in duration-300 ease-out motion-reduce:duration-150",
        variant === "right" ? "slide-in-from-right-8" : "slide-in-from-left-8"
      )}
    >
      <div className="relative mx-auto aspect-[3/4] w-full max-w-[140px] overflow-hidden rounded-lg">
        {entry.entry.game.coverUrl ? (
          <Image
            src={entry.entry.game.coverUrl}
            alt={entry.entry.game.name}
            fill
            className="object-cover"
            sizes="140px"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-muted p-1 text-center text-[10px]">
            {entry.entry.game.name}
          </div>
        )}
      </div>
    </div>
  );
}

export function EliminatorPicker({
  options,
  loading,
  onWinner,
  bracketSize,
}: {
  options: PickerScoredEntry[];
  loading: boolean;
  onWinner: (row: PickerScoredEntry) => void;
  /** Even bracket count (parent passes pool fetch size, min 2). */
  bracketSize: number;
}) {
  const u = useGotdUi();
  const n = Math.max(2, Math.min(options.length, Math.floor(bracketSize)));
  const initial = useMemo(() => options.slice(0, n), [options, n]);
  const seedKey = useMemo(
    () => options.slice(0, n).map((e) => e.entry.id).join("|"),
    [options, n]
  );

  const [leftSlot, setLeftSlot] = useState<PickerScoredEntry | null>(null);
  const [rightSlot, setRightSlot] = useState<PickerScoredEntry | null>(null);
  const [bench, setBench] = useState<PickerScoredEntry[]>([]);
  const [winnerOnly, setWinnerOnly] = useState<PickerScoredEntry | null>(null);
  const [exitingSide, setExitingSide] = useState<"left" | "right" | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAnimTimer = useCallback(() => {
    if (animTimerRef.current != null) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAnimTimer(), [clearAnimTimer]);

  useEffect(() => {
    if (loading) return;
    const pool = options.slice(0, n);
    if (pool.length < 2) return;
    clearAnimTimer();
    setExitingSide(null);
    setWinnerOnly(null);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    setLeftSlot(shuffled[0]!);
    setRightSlot(shuffled[1]!);
    setBench(shuffled.slice(2));
  }, [loading, seedKey, n, clearAnimTimer]);

  const pickLeftWins = useCallback(() => {
    if (!leftSlot || !rightSlot || exitingSide) return;
    const keeper = leftSlot;
    const b = bench;
    setExitingSide("right");
    clearAnimTimer();
    animTimerRef.current = setTimeout(() => {
      animTimerRef.current = null;
      setExitingSide(null);
      if (b.length === 0) {
        setWinnerOnly(keeper);
        setLeftSlot(null);
        setRightSlot(null);
        onWinner(keeper);
      } else {
        setRightSlot(b[0]!);
        setBench(b.slice(1));
      }
    }, ELIM_SLIDE_MS);
  }, [leftSlot, rightSlot, bench, exitingSide, onWinner, clearAnimTimer]);

  const pickRightWins = useCallback(() => {
    if (!leftSlot || !rightSlot || exitingSide) return;
    const keeper = rightSlot;
    const b = bench;
    setExitingSide("left");
    clearAnimTimer();
    animTimerRef.current = setTimeout(() => {
      animTimerRef.current = null;
      setExitingSide(null);
      if (b.length === 0) {
        setWinnerOnly(keeper);
        setLeftSlot(null);
        setRightSlot(null);
        onWinner(keeper);
      } else {
        setLeftSlot(b[0]!);
        setBench(b.slice(1));
      }
    }, ELIM_SLIDE_MS);
  }, [leftSlot, rightSlot, bench, exitingSide, onWinner, clearAnimTimer]);

  if (loading || options.length === 0) {
    return (
      <div className="flex min-h-[280px] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        {u.loadingEllipsis}
      </div>
    );
  }

  if (initial.length < 2) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {u.elimNeedTwo}
      </p>
    );
  }

  if (winnerOnly) {
    return (
      <div className="flex min-h-[280px] justify-center py-6">
        <div className="w-full max-w-[180px] rounded-2xl border-2 border-amber-400/40 bg-card p-3 shadow-lg">
          <ElimCardBody key={winnerOnly.entry.id} entry={winnerOnly} variant="left" />
        </div>
      </div>
    );
  }

  if (!leftSlot || !rightSlot) {
    return (
      <div className="flex min-h-[280px] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-amber-500/80" aria-hidden />
        <span>{u.elimLoadingBracket}</span>
      </div>
    );
  }

  const a = leftSlot;
  const b = rightSlot;
  const inPlay = 2 + bench.length;
  const progressStep = n - inPlay + 1;
  const busy = !!exitingSide;
  const slideOut =
    "motion-safe:transition-[transform,opacity] motion-safe:duration-300 motion-safe:ease-in-out motion-reduce:duration-150";

  return (
    <div className="space-y-4 py-4">
      <div className="flex justify-end">
        <p className="text-xs tabular-nums text-muted-foreground">
          {progressStep}/{n}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:gap-6">
        <button
          type="button"
          disabled={busy}
          aria-label={u.elimChooseName(a.entry.game.name)}
          onClick={pickLeftWins}
          className={cn(
            PICKER_BTN_HOVER_TRANSITION,
            "group relative w-full overflow-hidden rounded-2xl border-2 border-amber-400/40 bg-card p-3 text-left shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.99] disabled:pointer-events-none",
            busy && "opacity-95"
          )}
        >
          <div
            className={cn(
              slideOut,
              exitingSide === "left" && "pointer-events-none -translate-x-[110%] opacity-0"
            )}
          >
            <ElimCardBody key={a.entry.id} entry={a} variant="left" />
          </div>
        </button>
        <button
          type="button"
          disabled={busy}
          aria-label={u.elimChooseName(b.entry.game.name)}
          onClick={pickRightWins}
          className={cn(
            PICKER_BTN_HOVER_TRANSITION,
            "group relative w-full overflow-hidden rounded-2xl border-2 border-amber-400/40 bg-card p-3 text-left shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.99] disabled:pointer-events-none",
            busy && "opacity-95"
          )}
        >
          <div
            className={cn(
              slideOut,
              exitingSide === "right" && "pointer-events-none translate-x-[110%] opacity-0"
            )}
          >
            <ElimCardBody key={b.entry.id} entry={b} variant="right" />
          </div>
        </button>
      </div>
    </div>
  );
}
