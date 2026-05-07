"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { useGotdUi } from "@/components/recommend/gotd-ui-context";
import { cn } from "@/lib/utils";
import { PICKER_BTN_HOVER_TRANSITION, type PickerScoredEntry } from "../picker-types";

const STRIP_LEN = 6;
/** Üç makarayı bilinçli eşleştirme olasılığı (hedef ~%20). */
const SLOT_JACKPOT_CHANCE = 0.2;
/** Her makara dönerken ortak başlangıç; sonra sırayla durur (sol → orta → sağ). */
const SPIN_PHASE_BEFORE_FIRST_STOP_MS = 900;
const SPIN_GAP_BETWEEN_REELS_MS = 720;
const SPIN_FINISH_PAUSE_MS = 380;
const SPIN_PHASE_BEFORE_FIRST_STOP_REDUCED_MS = 220;
const SPIN_GAP_BETWEEN_REELS_REDUCED_MS = 140;
const SPIN_FINISH_PAUSE_REDUCED_MS = 120;

function pickRandom(options: PickerScoredEntry[]): PickerScoredEntry {
  return options[Math.floor(Math.random() * options.length)]!;
}

function SlotReelWindow({
  face,
  options,
  isScrolling,
  stripSeed,
  reelKey,
  preferReducedMotion,
}: {
  face: PickerScoredEntry;
  options: PickerScoredEntry[];
  isScrolling: boolean;
  stripSeed: number;
  reelKey: number;
  preferReducedMotion: boolean;
}) {
  const strip = useMemo(
    () => Array.from({ length: STRIP_LEN }, () => pickRandom(options)),
    [options, stripSeed, reelKey]
  );

  const doubled = useMemo(() => [...strip, ...strip], [strip]);
  const reducedSpinPick = useMemo(() => pickRandom(options), [options, stripSeed, reelKey]);

  return (
    <div
      className={cn(
        "relative h-36 w-[5.25rem] overflow-hidden rounded-lg border-2 border-amber-500/40 bg-zinc-950 shadow-[inset_0_0_14px_rgba(0,0,0,0.88)] sm:h-40 sm:w-28",
        isScrolling && "ring-2 ring-red-500/25"
      )}
    >
      {isScrolling && preferReducedMotion ? (
        <div className="relative h-full w-full motion-reduce:animate-pulse">
          {reducedSpinPick.entry.game.coverUrl ? (
            <Image
              src={reducedSpinPick.entry.game.coverUrl}
              alt=""
              fill
              className="object-cover opacity-80"
              sizes="112px"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-zinc-900 p-1 text-center text-[9px] text-red-100/80">
              {reducedSpinPick.entry.game.name}
            </div>
          )}
        </div>
      ) : isScrolling ? (
        <div className="flex w-full flex-col motion-safe:animate-slot-reel-scroll will-change-transform">
          {doubled.map((row, i) => (
            <div
              key={`${stripSeed}-${reelKey}-${row.entry.id}-${i}`}
              className="relative h-36 w-full shrink-0 sm:h-40"
            >
              {row.entry.game.coverUrl ? (
                <Image
                  src={row.entry.game.coverUrl}
                  alt=""
                  fill
                  className="object-cover opacity-95"
                  sizes="112px"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-zinc-900 p-1 text-center text-[9px] text-red-100/80">
                  {row.entry.game.name}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="relative h-full w-full">
          {face.entry.game.coverUrl ? (
            <Image src={face.entry.game.coverUrl} alt="" fill className="object-cover" sizes="112px" />
          ) : (
            <div className="flex h-full items-center justify-center p-1 text-center text-[10px] text-red-100/85">
              {face.entry.game.name}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function SlotPicker({
  options,
  loading,
  onWinner,
}: {
  options: PickerScoredEntry[];
  loading: boolean;
  onWinner: (row: PickerScoredEntry) => void;
}) {
  const u = useGotdUi();
  const [spinning, setSpinning] = useState(false);
  const [stripSeed, setStripSeed] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [pendingResults, setPendingResults] = useState<
    [PickerScoredEntry, PickerScoredEntry, PickerScoredEntry] | null
  >(null);
  const [faces, setFaces] = useState<[PickerScoredEntry, PickerScoredEntry, PickerScoredEntry] | null>(
    null
  );
  const [preferReducedMotion, setPreferReducedMotion] = useState(false);
  const spinTimeoutsRef = useRef<number[]>([]);

  const clearSpinTimeouts = useCallback(() => {
    spinTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    spinTimeoutsRef.current = [];
  }, []);

  useEffect(() => () => clearSpinTimeouts(), [clearSpinTimeouts]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPreferReducedMotion(mq.matches);
    const onChange = () => setPreferReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const display = faces ?? [options[0]!, options[0]!, options[0]!];

  const spin = useCallback(() => {
    if (spinning || options.length === 0) return;
    clearSpinTimeouts();
    setSpinning(true);
    setRevealedCount(0);
    setStripSeed((s) => s + 1);

    const reduceMotion =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const base = reduceMotion ? SPIN_PHASE_BEFORE_FIRST_STOP_REDUCED_MS : SPIN_PHASE_BEFORE_FIRST_STOP_MS;
    const gap = reduceMotion ? SPIN_GAP_BETWEEN_REELS_REDUCED_MS : SPIN_GAP_BETWEEN_REELS_MS;
    const finishPad = reduceMotion ? SPIN_FINISH_PAUSE_REDUCED_MS : SPIN_FINISH_PAUSE_MS;

    const pick = () => pickRandom(options);
    const forceTriple = Math.random() < SLOT_JACKPOT_CHANCE;

    let a: PickerScoredEntry;
    let b: PickerScoredEntry;
    let c: PickerScoredEntry;

    if (forceTriple || options.length === 1) {
      const w = pick();
      a = b = c = w;
    } else {
      let guard = 0;
      do {
        a = pick();
        b = pick();
        c = pick();
        guard += 1;
      } while (
        guard < 100 &&
        a.entry.game.id === b.entry.game.id &&
        b.entry.game.id === c.entry.game.id
      );
    }

    const triplet: [PickerScoredEntry, PickerScoredEntry, PickerScoredEntry] = [a, b, c];
    setPendingResults(triplet);

    const jackpot = a.entry.game.id === b.entry.game.id && b.entry.game.id === c.entry.game.id;

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      spinTimeoutsRef.current.push(id);
    };

    // Sıra: sol (0) → orta (1) → sağ (2)
    schedule(base, () => setRevealedCount(1));
    schedule(base + gap, () => setRevealedCount(2));
    schedule(base + gap * 2, () => setRevealedCount(3));
    schedule(base + gap * 2 + finishPad, () => {
      setSpinning(false);
      setFaces(triplet);
      setPendingResults(null);
      setRevealedCount(0);
      if (jackpot) {
        onWinner(a);
      }
      clearSpinTimeouts();
    });
  }, [spinning, options, onWinner, clearSpinTimeouts]);

  if (loading || options.length === 0) {
    return (
      <div className="flex min-h-[280px] items-center justify-center gap-2 text-sm text-red-200/70">
        <Loader2 className="h-5 w-5 animate-spin text-red-400" aria-hidden />
        {u.modeLoading}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center py-2">
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
        <div
          className={cn(
            "relative max-w-full rounded-2xl border-4 border-red-800/95 bg-gradient-to-b from-red-950 via-zinc-950 to-red-950 p-3 shadow-[inset_0_2px_10px_rgba(0,0,0,0.65),0_0_0_1px_rgba(251,191,36,0.22),0_22px_48px_-14px_rgba(0,0,0,0.85)] sm:p-4",
            spinning && "shadow-[inset_0_2px_10px_rgba(0,0,0,0.65),0_0_0_1px_rgba(251,191,36,0.35),0_0_32px_-8px_rgba(220,38,38,0.35)]"
          )}
        >
          <p className="mb-2 text-center font-mono text-sm font-bold uppercase tracking-[0.42em] text-amber-200/90 sm:text-base">
            {u.slotMachineTitle}
          </p>
          <div className="flex items-stretch justify-center gap-2 sm:gap-3">
            {[0, 1, 2].map((i) => {
              const isScrolling = spinning && revealedCount <= i;
              const face =
                spinning && pendingResults && revealedCount > i
                  ? pendingResults[i]!
                  : display[i]!;
              return (
                <SlotReelWindow
                  key={`reel-${i}`}
                  face={face}
                  options={options}
                  isScrolling={isScrolling}
                  stripSeed={stripSeed}
                  reelKey={i}
                  preferReducedMotion={preferReducedMotion}
                />
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={spinning}
          onClick={spin}
          aria-label={spinning ? u.slotSpinningAria : u.slotPullAria}
          aria-busy={spinning}
          className={cn(
            "group mt-2 flex shrink-0 flex-col items-center gap-1.5 self-center outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:mt-2.5",
            "disabled:pointer-events-none"
          )}
        >
          <span className="text-[10px] font-semibold uppercase tracking-wider text-red-200/85">
            {u.slotPull}
          </span>
          {/* Topu siyah kolun hemen üstünde; çekilince aşağı kayar */}
          <div className="relative flex w-12 flex-col items-center">
            <div
              className={cn(
                "relative z-10 mb-[-2px] h-11 w-11 shrink-0 rounded-full border-2 border-amber-400/75 bg-gradient-to-br from-red-500 to-red-950 shadow-[0_6px_0_#450a0a,0_10px_24px_rgba(0,0,0,0.55)] transition-transform duration-300 ease-out",
                PICKER_BTN_HOVER_TRANSITION,
                spinning ? "translate-y-[3.35rem] scale-[0.97]" : "translate-y-0",
                !spinning && "group-hover:-translate-y-px group-active:translate-y-[3.35rem]"
              )}
              aria-hidden
            />
            <div
              className="h-[4.25rem] w-2.5 shrink-0 rounded-full bg-gradient-to-b from-zinc-600 via-zinc-900 to-zinc-950 shadow-inner ring-1 ring-black/60"
              aria-hidden
            />
          </div>
        </button>
      </div>
    </div>
  );
}
