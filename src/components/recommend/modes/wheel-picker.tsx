"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, RotateCw, Shuffle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGotdUi } from "@/components/recommend/gotd-ui-context";
import { PICKER_BTN_HOVER_TRANSITION, type PickerScoredEntry } from "../picker-types";

const MAX_SEGMENTS = 30;
const MIN_SEGMENTS = 4;
const SPIN_MS = 5600;
const SPIN_MS_REDUCED = 80;
/** Strong ease-out: hızlı başlar, sonda belirgin yavaşlar */
const SPIN_EASE_CSS = "cubic-bezier(0.08, 0.72, 0.12, 1)";

function shuffleArray<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Üstteki işaretçinin gösterdiği dilim (0..n-1). rotation: birikimli saat yönü derece. */
function indexAtPointer(rotationDeg: number, n: number): number {
  const slice = 360 / n;
  const rNorm = ((rotationDeg % 360) + 360) % 360;
  const pointerOnWheel = (360 - rNorm) % 360;
  return Math.min(n - 1, Math.floor(pointerOnWheel / slice));
}

const HUB_INSET_PCT = 34;
/** Wedge boundaries overlap slightly so anti-aliasing does not show gaps between slices. */
const WEDGE_OVERLAP_DEG = 0.55;
/**
 * Outer rim % from center (>50) so paint reaches the rounded clip; avoids hairline gap before ring-inset.
 */
const WEDGE_OUTER_R_PCT = 51.35;

function wedgeClipPath(i: number, n: number): string {
  const slice = 360 / n;
  const r = WEDGE_OUTER_R_PCT;
  const t1 = ((i * slice - WEDGE_OVERLAP_DEG) * Math.PI) / 180;
  const t2 = (((i + 1) * slice + WEDGE_OVERLAP_DEG) * Math.PI) / 180;
  const x1 = 50 + r * Math.sin(t1);
  const y1 = 50 - r * Math.cos(t1);
  const x2 = 50 + r * Math.sin(t2);
  const y2 = 50 - r * Math.cos(t2);
  return `polygon(50% 50%, ${x2}% ${y2}%, ${x1}% ${y1}%)`;
}

/** Even = neon purple, odd = neon pink — koyu gradyan; yazı üstü parlama şeridi yok. */
function segmentLayers(i: number, midDeg: number): { background: string; boxShadow: string } {
  const a = midDeg;
  if (i % 2 === 0) {
    return {
      background: `linear-gradient(${a}deg,
          hsl(278 100% 74%) 0%,
          hsl(283 95% 58%) 16%,
          hsl(285 85% 42%) 40%,
          hsl(288 70% 22%) 72%,
          hsl(290 60% 10%) 100%
        )`,
      boxShadow: "inset 0 0 16px rgba(192,132,252,0.25)",
    };
  }
  return {
    background: `linear-gradient(${a}deg,
        hsl(328 100% 72%) 0%,
        hsl(330 98% 58%) 16%,
        hsl(326 85% 40%) 40%,
        hsl(320 70% 22%) 72%,
        hsl(315 60% 11%) 100%
      )`,
    boxShadow: "inset 0 0 16px rgba(244,114,182,0.22)",
  };
}

/** Okunurluk için sadece nötr gölge — pembe şerit/parlama yok. */
const labelTextShadow = `0 1px 2px rgba(0,0,0,0.95), 0 2px 8px rgba(0,0,0,0.55)`;

/** Max characters per wedge label (vertical text — keeps slices readable). */
const SEGMENT_LABEL_MAX_CHARS = 20;

function truncateSegmentLabel(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(0, max - 1))}…`;
}

function SegmentLabel({ row, i, n }: { row: PickerScoredEntry; i: number; n: number }) {
  const slice = 360 / n;
  const tMid = ((i + 0.5) * slice * Math.PI) / 180;
  const midDeg = (i + 0.5) * slice;
  const innerR = 50 - HUB_INSET_PCT;
  const k = innerR + 0.52 * (50 - innerR);
  const leftPct = 50 + k * Math.sin(tMid);
  const topPct = 50 - k * Math.cos(tMid);
  const clip = wedgeClipPath(i, n);
  const fontPx = Math.max(7, Math.min(12, 720 / n));
  const layers = segmentLayers(i, midDeg);

  const fullName = row.entry.game.name;
  const name = truncateSegmentLabel(fullName, SEGMENT_LABEL_MAX_CHARS);

  return (
    <div className="absolute inset-0" style={{ clipPath: clip }}>
      <div
        className="absolute inset-0"
        style={{
          background: layers.background,
          boxShadow: layers.boxShadow,
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute z-[1] flex justify-center"
        style={{
          left: `${leftPct}%`,
          top: `${topPct}%`,
          transform: `translate(-50%, -50%) rotate(${midDeg}deg)`,
          transformOrigin: "50% 50%",
        }}
      >
        <span
          className="block max-w-[min(92%,10rem)] font-semibold leading-tight tracking-wide text-white"
          title={fullName !== name ? fullName : undefined}
          style={{
            writingMode: "vertical-rl",
            textOrientation: "mixed",
            direction: "ltr",
            fontSize: `${fontPx}px`,
            maxHeight: `${Math.min(120, 3200 / n)}px`,
            overflow: "hidden",
            overflowWrap: "anywhere",
            wordBreak: "break-word",
            textShadow: labelTextShadow,
          }}
        >
          {name}
        </span>
      </div>
    </div>
  );
}

export function WheelPicker({
  options,
  loading,
  onWinner,
}: {
  options: PickerScoredEntry[];
  loading: boolean;
  onWinner: (row: PickerScoredEntry) => void;
}) {
  const u = useGotdUi();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [shuffleToken, setShuffleToken] = useState(0);
  const rotationRef = useRef(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const n = Math.min(MAX_SEGMENTS, Math.max(MIN_SEGMENTS, options.length));
  const poolKey = useMemo(
    () => options.slice(0, n).map((o) => o.entry.id).join("|"),
    [options, n]
  );

  const seg = useMemo(() => {
    const base = options.slice(0, n);
    if (shuffleToken === 0) return base;
    return shuffleArray(base);
  }, [options, n, shuffleToken]);

  useEffect(() => {
    setShuffleToken(0);
  }, [poolKey]);

  useEffect(() => {
    rotationRef.current = rotation;
  }, [rotation]);

  const shuffleWheel = useCallback(() => {
    if (spinning || seg.length < MIN_SEGMENTS) return;
    setShuffleToken((t) => t + 1);
  }, [spinning, seg.length]);

  const spin = useCallback(() => {
    if (spinning || seg.length < MIN_SEGMENTS) return;
    const spinMs = prefersReducedMotion ? SPIN_MS_REDUCED : SPIN_MS;
    const fullTurns = 5 + Math.floor(Math.random() * 4);
    const extra = Math.random() * 360;
    const delta = fullTurns * 360 + extra;
    const r0 = rotationRef.current;
    const r1 = r0 + delta;
    const winnerIdx = indexAtPointer(r1, n);
    rotationRef.current = r1;
    setRotation(r1);
    setSpinning(true);
    window.setTimeout(() => {
      setSpinning(false);
      onWinner(seg[winnerIdx]!);
    }, spinMs);
  }, [spinning, seg, n, onWinner, prefersReducedMotion]);

  if (loading || options.length === 0) {
    return (
      <div className="flex min-h-[min(60vh,420px)] flex-col items-center justify-center gap-2 text-sm text-pink-200/90">
        <Loader2
          className="h-5 w-5 animate-spin text-fuchsia-400 drop-shadow-[0_0_14px_rgba(236,72,153,0.85)]"
          aria-hidden
        />
        <span style={{ textShadow: "0 0 14px rgba(244,114,182,0.65)" }}>{u.modeLoading}</span>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center justify-center gap-5 sm:flex-row sm:items-center sm:gap-6 lg:gap-8">
      <div
        className="relative mx-auto aspect-square w-[min(92vw,28rem)] max-w-full shrink-0 bg-transparent sm:mx-0 sm:w-[min(78vw,32rem)] lg:w-[min(72vw,38rem)] xl:w-[min(64vw,44rem)]"
        role="img"
        aria-label={u.rouletteWheelAria(n)}
      >
        <div
          className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-[3px]"
          aria-hidden
        >
          <div
            className="h-0 w-0 border-x-[13px] border-t-[20px] border-x-transparent border-t-amber-300 sm:border-x-[15px] sm:border-t-[24px]"
            style={{
              filter:
                "drop-shadow(0 0 10px rgba(251,191,36,0.95)) drop-shadow(0 0 18px rgba(245,158,11,0.75)) drop-shadow(0 0 26px rgba(234,179,8,0.45)) drop-shadow(0 4px 6px rgba(0,0,0,0.85))",
            }}
          />
        </div>

        <div
          className={cn(
            "relative box-border aspect-square h-full w-full overflow-hidden rounded-full",
            "bg-transparent"
          )}
        >
          <div
            className={cn(
              "absolute inset-0 overflow-hidden rounded-full will-change-transform motion-reduce:transition-transform motion-reduce:duration-75 motion-reduce:ease-linear"
            )}
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: "50% 50%",
              transition: spinning
                ? `transform ${prefersReducedMotion ? SPIN_MS_REDUCED : SPIN_MS}ms ${
                    prefersReducedMotion ? "linear" : SPIN_EASE_CSS
                  }`
                : undefined,
            }}
          >
            {seg.map((row, i) => (
              <SegmentLabel key={`wedge-${i}-${row.entry.id}`} row={row} i={i} n={n} />
            ))}
          </div>

          {/* Dış çember: inset ring — dilimlerle aynı çizgide, arada boşluk bırakmaz */}
          <div
            className="pointer-events-none absolute inset-0 z-[5] rounded-full ring-1 ring-inset ring-fuchsia-400/55"
            aria-hidden
          />

          <div
            className="pointer-events-none absolute z-10 rounded-full"
            style={{
              inset: `${HUB_INSET_PCT}%`,
              transformOrigin: "50% 50%",
              background:
                "radial-gradient(circle, #14081f 0%, #050208 100%)",
              boxShadow: `
                0 0 0 1px rgba(236,72,153,0.5),
                0 0 0 2px rgba(192,132,252,0.2),
                inset 0 0 28px rgba(0,0,0,0.95),
                inset 0 0 10px rgba(236,72,153,0.08)
              `,
            }}
          />
        </div>
      </div>

      <div className="flex w-full max-w-[13.5rem] flex-col gap-3 sm:w-[11.5rem] sm:max-w-none sm:shrink-0">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled={spinning}
          onClick={shuffleWheel}
          aria-label={u.rouletteShuffleAria}
          className={cn(
            PICKER_BTN_HOVER_TRANSITION,
            "w-full gap-2 rounded-xl border-2 border-fuchsia-400/55 !bg-[#120818]/95 font-semibold tracking-wide text-pink-100",
            "shadow-[0_0_18px_rgba(236,72,153,0.35),inset_0_1px_0_rgba(255,255,255,0.08)]",
            "hover:!border-pink-400 hover:!bg-pink-950/75 hover:!text-white",
            "disabled:pointer-events-none disabled:opacity-50"
          )}
        >
          <Shuffle className="h-4 w-4 shrink-0" aria-hidden />
          Shuffle
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled={spinning}
          onClick={spin}
          className={cn(
            PICKER_BTN_HOVER_TRANSITION,
            "w-full rounded-xl border-2 border-fuchsia-400/75 !bg-[#120818]/95 font-bold uppercase tracking-widest text-pink-100",
            "shadow-[0_0_22px_rgba(236,72,153,0.45),0_0_40px_-8px_rgba(192,132,252,0.35),inset_0_1px_0_rgba(255,255,255,0.1)]",
            "hover:!border-pink-400 hover:!bg-pink-950/80 hover:!text-white",
            "hover:shadow-[0_0_32px_rgba(244,114,182,0.55),0_0_44px_rgba(192,132,252,0.25),inset_0_1px_0_rgba(255,255,255,0.12)]",
            "disabled:opacity-60"
          )}
        >
          {spinning ? (
            <Loader2 className="h-4 w-4 animate-spin text-pink-300" aria-hidden />
          ) : (
            <RotateCw className="h-4 w-4 shrink-0 text-pink-200" aria-hidden />
          )}
          {spinning ? u.rouletteSpinning : u.rouletteSpin}
        </Button>
      </div>
    </div>
  );
}
