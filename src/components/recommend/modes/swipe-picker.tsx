"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { useGotdUi } from "@/components/recommend/gotd-ui-context";
import { cn } from "@/lib/utils";
import type { PickerScoredEntry } from "../picker-types";

const DECK_SIZE = 10;
const SWIPE_THRESHOLD_PX = 96;
const FLY_OUT_MS = 340;

export function SwipePicker({
  options,
  loading,
  onWinner,
  onRefreshPool,
}: {
  options: PickerScoredEntry[];
  loading: boolean;
  onWinner: (row: PickerScoredEntry) => void;
  onRefreshPool: () => void;
}) {
  const u = useGotdUi();
  const deck = useMemo(() => {
    const slice = options.slice(0, DECK_SIZE);
    return [...slice].sort(() => Math.random() - 0.5);
  }, [options]);

  const deckKey = useMemo(() => options.map((o) => o.entry.id).join("|"), [options]);

  const [idx, setIdx] = useState(0);
  const likesRef = useRef<PickerScoredEntry[]>([]);
  const [likesLen, setLikesLen] = useState(0);

  useEffect(() => {
    setIdx(0);
    likesRef.current = [];
    setLikesLen(0);
  }, [deckKey]);

  useEffect(() => {
    if (deck.length > 0 && idx >= deck.length) {
      setIdx(0);
    }
  }, [deck.length, idx, deckKey]);

  const [dragging, setDragging] = useState(false);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [fly, setFly] = useState<null | "left" | "right">(null);
  const startRef = useRef({ x: 0, y: 0 });
  const flyTimeoutRef = useRef<number | null>(null);

  const current = deck[idx] ?? null;

  const finish = useCallback(
    (finalLikes: PickerScoredEntry[]) => {
      if (finalLikes.length === 0) {
        onRefreshPool();
        return;
      }
      const best = [...finalLikes].sort((a, b) => b.score - a.score)[0]!;
      onWinner(best);
    },
    [onWinner, onRefreshPool]
  );

  const advanceAfterSwipe = useCallback(
    (direction: "left" | "right") => {
      if (!current) return;
      if (direction === "right") {
        likesRef.current = [...likesRef.current, current];
        setLikesLen(likesRef.current.length);
      }
      if (idx >= deck.length - 1) {
        finish(likesRef.current);
      } else {
        setIdx((i) => i + 1);
      }
      setOff({ x: 0, y: 0 });
    },
    [current, idx, deck.length, finish]
  );

  const clearFlyTimeout = useCallback(() => {
    if (flyTimeoutRef.current != null) {
      window.clearTimeout(flyTimeoutRef.current);
      flyTimeoutRef.current = null;
    }
  }, []);

  const runFlyOut = useCallback(
    (direction: "left" | "right") => {
      if (!current || fly != null) return;
      setDragging(false);
      setFly(direction);
      clearFlyTimeout();
      flyTimeoutRef.current = window.setTimeout(() => {
        flyTimeoutRef.current = null;
        setFly(null);
        advanceAfterSwipe(direction);
      }, FLY_OUT_MS);
    },
    [current, fly, advanceAfterSwipe, clearFlyTimeout]
  );

  useEffect(() => () => clearFlyTimeout(), [clearFlyTimeout]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (fly != null || !current) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        runFlyOut("left");
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        runFlyOut("right");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fly, current, runFlyOut]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (fly != null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
    setOff({ x: 0, y: 0 });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || fly != null) return;
    setOff({
      x: e.clientX - startRef.current.x,
      y: e.clientY - startRef.current.y,
    });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (fly != null) return;
    const wasDragging = dragging;
    if (dragging) {
      setDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* already released */
      }
    }
    if (!wasDragging) return;
    const dx = e.clientX - startRef.current.x;
    if (dx > SWIPE_THRESHOLD_PX) {
      runFlyOut("right");
    } else if (dx < -SWIPE_THRESHOLD_PX) {
      runFlyOut("left");
    } else {
      setOff({ x: 0, y: 0 });
    }
  };

  const onPointerCancel = () => {
    setDragging(false);
    if (fly == null) setOff({ x: 0, y: 0 });
  };

  if (loading || options.length === 0) {
    return (
      <div className="flex min-h-[280px] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />
        {u.modeLoading}
      </div>
    );
  }

  if (!current) {
    return null;
  }

  const transition =
    fly != null
      ? "transform 0.34s cubic-bezier(0.22, 0.82, 0.32, 1)"
      : dragging
        ? "none"
        : "transform 0.3s cubic-bezier(0.34, 1.2, 0.64, 1)";

  const transform =
    fly === "right"
      ? "translateX(125%) translateY(16px) rotate(20deg)"
      : fly === "left"
        ? "translateX(-125%) translateY(16px) rotate(-20deg)"
        : `translateX(${off.x}px) translateY(${off.y}px) rotate(${off.x * 0.068}deg)`;

  const likeHint = Math.min(1, Math.max(0, off.x / SWIPE_THRESHOLD_PX));
  const nopeHint = Math.min(1, Math.max(0, -off.x / SWIPE_THRESHOLD_PX));

  return (
    <div
      className="flex flex-col items-center gap-5 py-2"
      tabIndex={0}
      role="region"
      aria-label={u.swipePickerAria}
    >
      <p className="text-center text-sm font-medium text-muted-foreground">
        {u.swipeDeckProgress(idx + 1, deck.length, likesLen)}
      </p>

      <div className="relative mx-auto w-full max-w-sm px-2">
        <div
          className={cn(
            "w-full cursor-grab select-none rounded-3xl border-2 border-primary/35 bg-card shadow-[0_24px_48px_-20px_rgba(0,0,0,0.45),0_0_0_1px_hsl(215_90%_50%/0.12)] active:cursor-grabbing",
            "touch-none outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          )}
          style={{
            touchAction: "none",
            transform,
            transition,
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-t-[1.35rem]">
            {current.entry.game.coverUrl ? (
              <Image
                src={current.entry.game.coverUrl}
                alt=""
                fill
                className="object-cover"
                draggable={false}
                sizes="360px"
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-muted p-4 text-center text-sm text-muted-foreground">
                {current.entry.game.name}
              </div>
            )}

            {dragging && off.x > 12 ? (
              <div
                className="pointer-events-none absolute right-4 top-10 rounded-lg border-4 border-emerald-500 px-2 py-1 text-2xl font-black uppercase tracking-wide text-emerald-400"
                style={{ opacity: likeHint, transform: "rotate(12deg)" }}
              >
                {u.swipeLikeLabel}
              </div>
            ) : null}
            {dragging && off.x < -12 ? (
              <div
                className="pointer-events-none absolute left-4 top-10 rounded-lg border-4 border-red-500 px-2 py-1 text-2xl font-black uppercase tracking-wide text-red-400"
                style={{ opacity: nopeHint, transform: "rotate(-12deg)" }}
              >
                {u.swipeNopeLabel}
              </div>
            ) : null}
          </div>

          <p className="border-t border-border bg-card/95 px-3 py-2.5 text-center text-sm font-semibold text-foreground">
            {current.entry.game.name}
          </p>
        </div>
      </div>
    </div>
  );
}
