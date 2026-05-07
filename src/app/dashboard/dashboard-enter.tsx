"use client";

import { useEffect, useRef, useState } from "react";
import { Gamepad2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { DASHBOARD_WELCOME_STORAGE_KEY } from "@/lib/dashboard-welcome";

/**
 * Short splash. In dev, React Strict Mode runs effects twice: the first pass removes
 * sessionStorage and schedules timers, cleanup clears those timers, then the second pass
 * must still schedule dismiss — we keep a ref so "splash active" survives that handoff.
 */
const SPLASH_SHOW_MS = 420;
const SPLASH_FADE_MS = 320;
const SPLASH_FAILSAFE_MS = 2200;

/**
 * Optional post-auth welcome splash. Main dashboard content stays visible underneath —
 * we never hide children with opacity so refresh / hydration cannot leave a blank page.
 */
export function DashboardEnter({ children }: { children: React.ReactNode }) {
  const [splash, setSplash] = useState<"off" | "on" | "exiting">("off");
  const splashActiveRef = useRef(false);

  useEffect(() => {
    const wantsSplash = sessionStorage.getItem(DASHBOARD_WELCOME_STORAGE_KEY) === "1";
    if (wantsSplash) {
      sessionStorage.removeItem(DASHBOARD_WELCOME_STORAGE_KEY);
      splashActiveRef.current = true;
      setSplash("on");
    }

    if (!splashActiveRef.current) return;

    const showTimer = window.setTimeout(() => {
      setSplash((s) => (s === "off" ? "off" : "exiting"));
    }, SPLASH_SHOW_MS);
    const offTimer = window.setTimeout(() => {
      splashActiveRef.current = false;
      setSplash("off");
    }, SPLASH_SHOW_MS + SPLASH_FADE_MS);
    const failsafeTimer = window.setTimeout(() => {
      splashActiveRef.current = false;
      setSplash("off");
    }, SPLASH_FAILSAFE_MS);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(offTimer);
      window.clearTimeout(failsafeTimer);
    };
  }, []);

  const showSplashLayer = splash === "on" || splash === "exiting";

  return (
    <div className="relative">
      {children}
      {showSplashLayer ? (
        <div
          aria-hidden
          className={cn(
            "fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-background/88 px-4 backdrop-blur-xl transition-opacity duration-300 ease-out motion-reduce:transition-none",
            splash === "on" ? "opacity-100" : "pointer-events-none opacity-0"
          )}
        >
          <div className="relative">
            <div className="absolute inset-0 animate-pulse rounded-2xl bg-primary/20 blur-2xl motion-reduce:animate-none" />
            <div className="relative flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-2xl border border-primary/40 bg-primary/15 shadow-[0_0_48px_-12px_hsl(215_90%_52%/0.5)]">
              <Gamepad2 className="h-9 w-9 text-primary motion-safe:animate-pulse" strokeWidth={1.5} />
            </div>
          </div>
          <div className="space-y-1.5 text-center">
            <p className="flex items-center justify-center gap-2 text-lg font-bold tracking-tight text-sky-50">
              <Sparkles className="h-5 w-5 text-sky-400" />
              Welcome to CrossLib
            </p>
            <p className="text-sm text-muted-foreground">Opening your dashboard…</p>
          </div>
          <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/[0.08] ring-1 ring-white/[0.06]">
            <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent motion-safe:animate-dashboard-welcome-bar" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
