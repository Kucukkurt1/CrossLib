"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { StarField } from "@/components/ui/star-field";
import { cn } from "@/lib/utils";
import type { StarFieldVariant } from "@/lib/starfield-variant";
import { isStarFieldVariant, normalizeStarfieldForCanvas } from "@/lib/starfield-variant";

const STORAGE_KEY = "crosslib-starfield-variant";

declare global {
  interface WindowEventMap {
    "crosslib-starfield-variant": CustomEvent<string>;
  }
}

type OverlayTone = ReturnType<typeof normalizeStarfieldForCanvas>;

function overlayTone(v: StarFieldVariant): OverlayTone {
  return normalizeStarfieldForCanvas(v);
}

export function AmbientBackground() {
  const { data: session, status } = useSession();
  const [variant, setVariant] = useState<StarFieldVariant>("warp");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const apply = (raw: string | null | undefined) => {
      if (raw && isStarFieldVariant(raw)) setVariant(raw);
    };

    apply(localStorage.getItem(STORAGE_KEY));

    const onCustom = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d && isStarFieldVariant(d)) {
        setVariant(d);
        localStorage.setItem(STORAGE_KEY, d);
      }
    };
    window.addEventListener("crosslib-starfield-variant", onCustom);

    return () => window.removeEventListener("crosslib-starfield-variant", onCustom);
  }, []);

  useEffect(() => {
    if (status !== "unauthenticated") return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw && isStarFieldVariant(raw)) setVariant(raw);
      else setVariant("warp");
    } catch {
      setVariant("warp");
    }
  }, [status]);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.id) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/settings");
        if (!res.ok) return;
        const data = (await res.json()) as { prefs?: { starfieldVariant?: string } | null };
        const v = data.prefs?.starfieldVariant;
        if (!cancelled && v && isStarFieldVariant(v)) {
          setVariant(v);
          localStorage.setItem(STORAGE_KEY, v);
        }
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [status, session?.user?.id]);

  const tone = overlayTone(variant);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <StarField variant={variant} />
      <div
        className={cn(
          "absolute inset-0 transition-[background] duration-700 ease-out",
          tone === "warp" && "bg-gradient-to-b from-slate-950/50 via-hsl(222_42%_5%/0.75) to-hsl(222_42%_5%)",
          tone === "twinkle" &&
            "bg-gradient-to-b from-indigo-950/55 via-hsl(250_35%_8%/0.82) to-hsl(250_30%_6%)",
          tone === "parallax" &&
            "bg-gradient-to-b from-slate-950/60 via-hsl(220_38%_6%/0.8) to-hsl(215_35%_5%)"
        )}
      />
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-700",
          tone === "warp" &&
            "bg-[radial-gradient(ellipse_100%_70%_at_50%_-20%,hsl(220_55%_18%/0.28),transparent_55%)]",
          tone === "twinkle" &&
            "bg-[radial-gradient(ellipse_90%_60%_at_50%_-15%,hsl(260_45%_22%/0.22),transparent_50%)]",
          tone === "parallax" &&
            "bg-[radial-gradient(ellipse_110%_75%_at_40%_-25%,hsl(210_50%_16%/0.24),transparent_58%)]"
        )}
      />
      <div
        className={cn(
          "absolute -right-32 top-1/4 h-80 w-80 rounded-full blur-3xl transition-colors duration-700",
          tone === "warp" && "bg-sky-500/7",
          tone === "twinkle" && "bg-violet-500/8",
          tone === "parallax" && "bg-cyan-500/6"
        )}
      />
      <div
        className={cn(
          "absolute -left-20 bottom-0 h-64 w-64 rounded-full blur-3xl transition-colors duration-700",
          tone === "warp" && "bg-blue-600/6",
          tone === "twinkle" && "bg-indigo-600/7",
          tone === "parallax" && "bg-sky-600/5"
        )}
      />
    </div>
  );
}
