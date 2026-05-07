import { Gamepad2, Sparkles } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div
      className="flex min-h-[calc(100vh-10rem)] flex-col items-center justify-center gap-8 px-4 py-12"
      aria-busy
      aria-label="Loading dashboard"
    >
      <div className="relative">
        <div className="absolute inset-0 animate-pulse rounded-2xl bg-primary/25 blur-2xl" />
        <div className="relative flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-2xl border border-primary/40 bg-primary/15 shadow-[0_0_48px_-12px_hsl(215_90%_52%/0.55)]">
          <Gamepad2 className="h-9 w-9 text-primary motion-safe:animate-pulse" strokeWidth={1.5} />
        </div>
      </div>

      <div className="max-w-sm space-y-3 text-center">
        <p className="flex items-center justify-center gap-2.5 text-base font-bold tracking-tight text-sky-50 sm:text-lg">
          <Sparkles className="h-5 w-5 shrink-0 text-sky-400 motion-safe:animate-pulse" />
          CrossLib
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">Preparing your dashboard…</p>
      </div>

      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/[0.08] ring-1 ring-white/[0.06]">
        <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent motion-safe:animate-dashboard-welcome-bar" />
      </div>
    </div>
  );
}
