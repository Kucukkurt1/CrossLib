export type PickerMode =
  | "case"
  | "cards"
  | "roulette"
  | "surprise"
  | "grid"
  | "eliminator"
  | "slot"
  | "swipe";

export const POOL_MODES: PickerMode[] = [
  "roulette",
  "surprise",
  "grid",
  "eliminator",
  "slot",
  "swipe",
];

export function isPoolMode(m: PickerMode): boolean {
  return POOL_MODES.includes(m);
}

export function poolSizeForMode(m: PickerMode): number {
  switch (m) {
    case "roulette":
      return 30;
    case "surprise":
      return 24;
    case "grid":
      return 16;
    case "eliminator":
      return 8;
    case "slot":
      return 30;
    case "swipe":
      return 10;
    default:
      return 32;
  }
}

/** Server and client: pool request bounds (larger pools = heavier JSON + UI). */
export const PICKER_POOL_SIZE_MIN = 4;
export const PICKER_POOL_SIZE_MAX = 80;

/** Swipe: pool fetch cap (deck still uses first 10 after shuffle). */
export const PICKER_SWIPE_POOL_MAX = 64;

/** Eliminator bracket: powers of two up to 64. */
export const PICKER_ELIMINATOR_BRACKET_SIZES = [2, 4, 8, 16, 32, 64] as const;

/** Case reel: weighted pool feeding the strip (select list). */
export const CASE_REEL_POOL_DEFAULT = 60;

export function clampPickerPoolSize(n: unknown): number {
  const raw = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(raw)) return 32;
  return Math.min(PICKER_POOL_SIZE_MAX, Math.max(PICKER_POOL_SIZE_MIN, Math.floor(raw)));
}

/** Pool-size dropdown only for these modes (grid/roulette/surprise/slot use fixed fetch sizes). */
export function showPickerPoolSizeSelect(m: PickerMode): boolean {
  return m === "case" || m === "eliminator" || m === "swipe";
}

export function pickerPoolSizeSelectValues(m: PickerMode): number[] {
  if (m === "case") {
    return [20, 30, 40, 50, 60, 70, 80];
  }
  if (m === "eliminator") {
    return [...PICKER_ELIMINATOR_BRACKET_SIZES];
  }
  if (m === "swipe") {
    const a: number[] = [];
    for (let n = PICKER_POOL_SIZE_MIN; n <= PICKER_SWIPE_POOL_MAX; n += 4) {
      a.push(n);
    }
    return a;
  }
  return [];
}

export function snapPoolSizeToSelect(mode: PickerMode, n: number | undefined): number {
  const vals = pickerPoolSizeSelectValues(mode);
  if (vals.length === 0) return poolSizeForMode(mode);
  const x = n ?? (mode === "case" ? CASE_REEL_POOL_DEFAULT : vals[Math.floor(vals.length / 2)]!);
  let best = vals[0]!;
  for (const v of vals) {
    if (Math.abs(v - x) < Math.abs(best - x)) best = v;
  }
  return best;
}

export type PickerSidebarAccent = "primary" | "amber" | "emerald" | "violetPink" | "christmasRed";

/** Case / swipe: blue. Slot / surprise: red. Grid: emerald. Cards / eliminator: gold. Roulette: violet–pink. */
export function pickerSidebarAccent(m: PickerMode): PickerSidebarAccent {
  if (m === "roulette") return "violetPink";
  if (m === "surprise" || m === "slot") return "christmasRed";
  if (m === "grid") return "emerald";
  if (m === "case" || m === "swipe") return "primary";
  return "amber";
}

/** Sidebar uses theme primary (blue) — not roulette/violetPink. */
export function sidebarUsesPrimaryAccent(m: PickerMode): boolean {
  return pickerSidebarAccent(m) === "primary";
}

/** Spin / sidebar: hover rengi ~100ms gecikmeyle otursun */
export const PICKER_BTN_HOVER_TRANSITION =
  "transition-[background-color,box-shadow,border-color,color,filter,transform,opacity] duration-300 ease-out delay-0 hover:delay-100";

export function pickerSidebarSelectTriggerClass(accent: PickerSidebarAccent): string {
  switch (accent) {
    case "primary":
      return "border-primary/50 focus:ring-primary/55 focus:ring-offset-0";
    case "amber":
      return "border-amber-400/50 focus:ring-amber-400/55 focus:ring-offset-0";
    case "emerald":
      return "border-emerald-400/50 focus:ring-emerald-500/50 focus:ring-offset-0";
    case "violetPink":
      return "border-fuchsia-400/55 focus:ring-fuchsia-400/60 focus:ring-offset-0";
    case "christmasRed":
      return "border-red-400/55 focus:ring-red-500/45 focus:ring-offset-0";
  }
}

export function pickerSidebarSelectContentClass(accent: PickerSidebarAccent): string {
  switch (accent) {
    case "primary":
      return "[&_[data-highlighted]]:bg-primary/20 [&_[data-highlighted]]:text-foreground";
    case "amber":
      return "[&_[data-highlighted]]:bg-amber-500/20 [&_[data-highlighted]]:text-amber-50";
    case "emerald":
      return "[&_[data-highlighted]]:bg-emerald-600/22 [&_[data-highlighted]]:text-emerald-50";
    case "violetPink":
      return "[&_[data-highlighted]]:bg-fuchsia-500/20 [&_[data-highlighted]]:text-fuchsia-50";
    case "christmasRed":
      return "[&_[data-highlighted]]:bg-red-600/25 [&_[data-highlighted]]:text-red-50";
  }
}

export function pickerSidebarSwitchRowClass(accent: PickerSidebarAccent): string {
  switch (accent) {
    case "primary":
      return "border-primary/25 bg-primary/[0.06]";
    case "amber":
      return "border-amber-500/25 bg-amber-950/10";
    case "emerald":
      return "border-emerald-500/50 bg-emerald-950/15";
    case "violetPink":
      return "border-fuchsia-500/25 bg-fuchsia-950/10";
    case "christmasRed":
      return "border-red-500/30 bg-red-950/20";
  }
}

export function pickerSidebarSwitchClass(accent: PickerSidebarAccent): string {
  switch (accent) {
    case "primary":
      return "data-[state=checked]:bg-primary data-[state=checked]:hover:bg-primary focus-visible:ring-primary/50";
    case "amber":
      return "data-[state=checked]:bg-amber-500 data-[state=checked]:hover:bg-amber-500 focus-visible:ring-amber-400/55";
    case "emerald":
      return "data-[state=checked]:bg-emerald-600 data-[state=checked]:hover:bg-emerald-600 focus-visible:ring-emerald-500/50";
    case "violetPink":
      return "data-[state=checked]:bg-fuchsia-500 data-[state=checked]:hover:bg-fuchsia-500 focus-visible:ring-fuchsia-400/55";
    case "christmasRed":
      return "data-[state=checked]:bg-red-600 data-[state=checked]:hover:bg-red-600 focus-visible:ring-red-500/50";
  }
}

/** Refresh pool — sidebar accent ile uyumlu */
export function pickerSidebarRefreshPoolClass(accent: PickerSidebarAccent): string {
  switch (accent) {
    case "primary":
      return "border-primary/40 bg-primary/[0.08] text-foreground shadow-[0_0_20px_-6px_hsl(215_90%_50%/0.32)] hover:!border-primary/55 hover:!bg-primary/[0.14]";
    case "amber":
      return "border-amber-400/45 bg-amber-950/25 text-amber-100 shadow-[0_0_20px_-6px_rgba(217,119,6,0.28)] hover:!border-amber-400/65 hover:!bg-amber-950/40";
    case "emerald":
      return "border-emerald-500/40 bg-emerald-950/30 text-emerald-50 shadow-[0_0_20px_-6px_rgba(16,185,129,0.3)] hover:!border-emerald-400/55 hover:!bg-emerald-950/45";
    case "violetPink":
      return "border-fuchsia-500/40 bg-fuchsia-950/20 text-pink-100 shadow-[0_0_20px_-6px_rgba(236,72,153,0.35)] hover:!border-pink-400/55 hover:!bg-fuchsia-950/35";
    case "christmasRed":
      return "border-red-400/45 bg-red-950/35 text-red-50 shadow-[0_0_20px_-6px_rgba(220,38,38,0.35)] hover:!border-red-400/65 hover:!bg-red-950/50";
  }
}

export interface PickerScoredEntry {
  entry: {
    id: string;
    playtimeMinutes: number;
    lastPlayedAt: string | null;
    platform: string;
    game: {
      id: string;
      name: string;
      slug: string;
      coverUrl: string | null;
      summary: string | null;
      storyline: string | null;
      genres: string[];
      themes: string[];
      gameModes: string[];
      avgMainStoryMinutes: number | null;
      rating: number | null;
    };
  };
  score: number;
}

export interface PickerPoolMeta {
  rareGameIds: string[];
}
