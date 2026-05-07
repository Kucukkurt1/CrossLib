"use client";

import {
  Fragment,
  useState,
  useEffect,
  useCallback,
  useLayoutEffect,
  useRef,
  useMemo,
  type CSSProperties,
  type Ref,
  type TransitionEvent,
} from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Shuffle, Gamepad2, Loader2, RefreshCw, SlidersHorizontal, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useLocale } from "@/components/locale-provider";
import { GotdUiProvider } from "@/components/recommend/gotd-ui-context";
import { gameOfDayCopy } from "@/lib/locale-ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatPlaytime, cn } from "@/lib/utils";
import { PLATFORM_META } from "@/lib/platforms";
import type { Platform } from "@prisma/client";
import {
  LIBRARY_GENRE_FILTER_OPTIONS,
  LIBRARY_THEME_FILTER_OPTIONS,
} from "@/lib/library-filters";
import {
  type PickerMode,
  isPoolMode,
  poolSizeForMode,
  clampPickerPoolSize,
  PICKER_SWIPE_POOL_MAX,
  CASE_REEL_POOL_DEFAULT,
  showPickerPoolSizeSelect,
  pickerPoolSizeSelectValues,
  snapPoolSizeToSelect,
  pickerSidebarAccent,
  PICKER_BTN_HOVER_TRANSITION,
  pickerSidebarSelectTriggerClass,
  pickerSidebarSelectContentClass,
  pickerSidebarSwitchRowClass,
  pickerSidebarSwitchClass,
  pickerSidebarRefreshPoolClass,
} from "@/components/recommend/picker-types";
import { filterPayload } from "@/components/recommend/filter-payload";
import { WheelPicker } from "@/components/recommend/modes/wheel-picker";
import { SurpriseBoxPicker } from "@/components/recommend/modes/surprise-box";
import { EliminatorPicker } from "@/components/recommend/modes/eliminator-picker";
import { SlotPicker } from "@/components/recommend/modes/slot-picker";
import { GridPicker } from "@/components/recommend/modes/grid-picker";
import { SwipePicker } from "@/components/recommend/modes/swipe-picker";

const IDLE_FOCUS_INDEX = 24;
const REEL_SPIN_DURATION_S = 10.5;

const PICKER_MODE_STORAGE_KEY = "crosslib:pickerMode";
const PICKER_POOL_SIZE_STORAGE_KEY = "crosslib:pickerPoolSizesByMode";

const ALL_PICKER_MODES: PickerMode[] = [
  "case",
  "cards",
  "roulette",
  "surprise",
  "grid",
  "eliminator",
  "slot",
  "swipe",
];
function isPickerModeString(v: string): v is PickerMode {
  return (ALL_PICKER_MODES as readonly string[]).includes(v);
}

function readStoredPoolSizes(): Partial<Record<PickerMode, number>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(PICKER_POOL_SIZE_STORAGE_KEY);
    if (!raw) return {};
    const o = JSON.parse(raw) as Record<string, unknown>;
    const out: Partial<Record<PickerMode, number>> = {};
    for (const key of Object.keys(o)) {
      if (!isPickerModeString(key)) continue;
      const m = key as PickerMode;
      const v = o[key];
      if (typeof v !== "number" || !Number.isFinite(v)) continue;
      if (m === "case") {
        out[m] = snapPoolSizeToSelect("case", v);
      } else if (m === "eliminator") {
        out[m] = snapPoolSizeToSelect("eliminator", v);
      } else if (m === "swipe") {
        out[m] = snapPoolSizeToSelect("swipe", v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function resolvePoolFetchSize(
  mode: PickerMode,
  sizes: Partial<Record<PickerMode, number>>,
  explicit?: number
): number {
  if (explicit != null) {
    if (mode === "eliminator") return snapPoolSizeToSelect("eliminator", explicit);
    if (mode === "swipe") return snapPoolSizeToSelect("swipe", Math.min(PICKER_SWIPE_POOL_MAX, explicit));
    return clampPickerPoolSize(explicit);
  }
  if (mode === "grid") return 16;
  if (mode === "roulette") return poolSizeForMode("roulette");
  if (mode === "surprise") return poolSizeForMode("surprise");
  if (mode === "slot") return poolSizeForMode("slot");
  if (mode === "eliminator")
    return snapPoolSizeToSelect("eliminator", sizes.eliminator ?? poolSizeForMode("eliminator"));
  if (mode === "swipe")
    return snapPoolSizeToSelect("swipe", sizes.swipe ?? poolSizeForMode("swipe"));
  return clampPickerPoolSize(sizes[mode] ?? poolSizeForMode(mode));
}

interface RecommendEntry {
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
}

interface ScoredEntry {
  entry: RecommendEntry;
  score: number;
}

interface RecommendResponse {
  mode: string;
  result?: ScoredEntry | null;
  strip?: ScoredEntry[];
  landingIndex?: number;
  reelPreview?: boolean;
  options?: ScoredEntry[];
  meta?: { rareGameIds?: string[] };
}

/** Large tiles so the reel strip fills the viewport (fewer, wider covers). */
const REEL_CARD_PX = 200;
const REEL_GAP_PX = 16;
const REEL_COVER_HEIGHT_MULT = 1.48;
/** Kapak yüksekliği — marker çizgisi kart altına kadar hizalanır */
const REEL_COVER_HEIGHT_PX = Math.round(REEL_CARD_PX * REEL_COVER_HEIGHT_MULT);
const REEL_COVER_HALF_H_PX = REEL_COVER_HEIGHT_PX / 2;
/** Ok için ayrılan yükseklik (border-b 9px); flex çubuğu kart dibine kadar uzar */
const REEL_MARKER_ARROW_SLOT_PX = 10;
const REEL_STRIDE = REEL_CARD_PX + REEL_GAP_PX;

/** Case shuffle: iki tam ekran katmanının dikey kayması (ms). */
const REEL_SHUFFLE_SLIDE_MS = 1300;
/** Uzun, yumuşak duruş; giriş-çıkış aynı eğride kilitli (görsel uyumsuzluk azalır). */
const REEL_SHUFFLE_EASE_CSS = "cubic-bezier(0.18, 0.82, 0.22, 1)";

const reelShuffleLayerTransitionStyle: CSSProperties = {
  transitionProperty: "transform",
  transitionDuration: `${REEL_SHUFFLE_SLIDE_MS}ms`,
  transitionTimingFunction: REEL_SHUFFLE_EASE_CSS,
};

function ReelStripRow({
  strip,
  rowRef,
  onStripTransitionEnd,
  keySalt,
  landingIndex,
  casePhase,
}: {
  strip: ScoredEntry[];
  rowRef: Ref<HTMLDivElement>;
  onStripTransitionEnd?: (e: TransitionEvent<HTMLDivElement>) => void;
  keySalt: string;
  landingIndex: number;
  casePhase: "idle" | "loading" | "spinning" | "done";
}) {
  return (
    <div
      ref={rowRef}
      role="presentation"
      onTransitionEnd={onStripTransitionEnd}
      className="flex shrink-0 will-change-transform"
      style={{ gap: REEL_GAP_PX }}
    >
      {strip.map((row, idx) => (
        <div
          key={`${keySalt}-${idx}-${row.entry.id}`}
          className={cn(
            "relative shrink-0 overflow-hidden rounded-xl border-2 border-white/15 bg-muted shadow-lg",
            idx === landingIndex &&
              casePhase === "done" &&
              "border-amber-400 shadow-[0_0_26px_rgba(251,191,36,0.55),0_0_10px_rgba(180,83,9,0.35)]"
          )}
          style={{
            width: REEL_CARD_PX,
            height: REEL_COVER_HEIGHT_PX,
          }}
        >
          {row.entry.game.coverUrl ? (
            <Image
              src={row.entry.game.coverUrl}
              alt=""
              fill
              className="object-cover"
              sizes={`(max-width:768px) 55vw, (max-width:1280px) 33vw, ${REEL_CARD_PX}px`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted px-1 text-center text-[10px] text-muted-foreground">
              {row.entry.game.name}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** Case / card table shuffle triggers — glass pill, mode-tinted. */
const caseShuffleButtonClass =
  `group relative h-11 shrink-0 gap-2.5 overflow-hidden rounded-full border border-primary/30 bg-primary/[0.07] px-6 text-sm font-semibold tracking-tight text-foreground shadow-[0_1px_0_rgba(255,255,255,0.07)_inset,0_4px_20px_-12px_hsl(215_90%_45%/0.2)] backdrop-blur-md ${PICKER_BTN_HOVER_TRANSITION} hover:border-primary/50 hover:bg-primary/[0.12] hover:shadow-[0_1px_0_rgba(255,255,255,0.08)_inset,0_10px_28px_-10px_hsl(215_90%_50%/0.35)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background`;

const cardsShuffleButtonClass =
  `group relative h-11 shrink-0 gap-2.5 overflow-hidden rounded-full border border-amber-400/35 bg-amber-500/[0.09] px-6 text-sm font-semibold tracking-tight text-amber-100 shadow-[0_1px_0_rgba(255,255,255,0.08)_inset,0_4px_20px_-12px_rgba(217,119,6,0.22)] backdrop-blur-md ${PICKER_BTN_HOVER_TRANSITION} hover:border-amber-400/55 hover:bg-amber-500/[0.14] hover:text-amber-50 hover:shadow-[0_1px_0_rgba(255,255,255,0.1)_inset,0_10px_28px_-10px_rgba(217,119,6,0.3)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background`;

function shuffleArray<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const FW_GOLD = ["#fde68a", "#fbbf24", "#f59e0b", "#fcd34d", "#fff7ed", "#facc15"];

const FW_LAYERS = 5;

/** Her yanda 4 patlama noktası: dikey ofset + hafif yatay kırılım (popup kenarına yığılmasın). */
const FW_SLOTS: { dy: string; dxL: string; dxR: string }[] = [
  { dy: "-5.4rem", dxL: "0px", dxR: "0px" },
  { dy: "-1.75rem", dxL: "-10px", dxR: "10px" },
  { dy: "1.75rem", dxL: "9px", dxR: "-9px" },
  { dy: "5.4rem", dxL: "-7px", dxR: "7px" },
];

/** Hubs beside centered dialog (max ~42rem); patlamalar popup’a bitişik. */
const FW_HUB_LEFT =
  "clamp(0.25rem, calc(50vw - min(21rem, (100vw - 1.5rem) / 2) - 0.75rem), 46vw)";
const FW_HUB_RIGHT =
  "clamp(54vw, calc(50vw + min(21rem, (100vw - 1.5rem) / 2) + 0.75rem), calc(100% - 0.25rem))";

const fwLeftAt = (dx: string) => (dx === "0px" ? FW_HUB_LEFT : `calc(${FW_HUB_LEFT} + ${dx})`);
const fwRightAt = (dx: string) => (dx === "0px" ? FW_HUB_RIGHT : `calc(${FW_HUB_RIGHT} + ${dx})`);
const fwTopAt = (dy: string) => `calc(50% + ${dy})`;

function fireworkParticles(fromLeft: boolean, layer: number, scale: number, slot: number) {
  const n = 56;
  /* Dışa: sol π, sağ 0; slot ile hafif çeşitlilik */
  const spread = Math.PI * (0.58 + layer * 0.022 + (slot % 2) * 0.018);
  const center = (fromLeft ? Math.PI : 0) + (slot - 1.5) * 0.055;
  return Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0;
    const theta = center + (t - 0.5) * spread;
    const dist = (84 + (i % 12) * 13 + layer * 11 + (i % 5) * 5 + slot * 4) * scale;
    const ex = `${Math.cos(theta) * dist}px`;
    const ey = `${Math.sin(theta) * dist}px`;
    const delay = (i % 12) * 10 + layer * 6 + slot * 7;
    const color = FW_GOLD[i % FW_GOLD.length];
    const size = 2 + (i % 6);
    return { ex, ey, delay, color, size };
  });
}

/** Full-viewport fireworks; mount via portal above dimmer, below dialog (z-205). */
function PickerCelebration({ scale }: { scale: number }) {
  const burstSets = useMemo(() => {
    const left = FW_SLOTS.map((_, slot) =>
      Array.from({ length: FW_LAYERS }, (_, layer) => fireworkParticles(true, layer, scale, slot))
    );
    const right = FW_SLOTS.map((_, slot) =>
      Array.from({ length: FW_LAYERS }, (_, layer) => fireworkParticles(false, layer, scale, slot))
    );
    return { left, right };
  }, [scale]);

  const renderBurst = (
    particles: ReturnType<typeof fireworkParticles>,
    side: "left" | "right",
    keyP: string,
    phaseSlot: number,
    slotIndex: number
  ) =>
    particles.map((p, i) => {
      const baseMs = side === "right" ? 12 : 0;
      const slotStagger = slotIndex * 105;
      return (
        <span
          key={`${keyP}-${i}`}
          className="picker-ember absolute bottom-0 left-0 rounded-full"
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            boxShadow: `0 0 10px ${p.color}, 0 0 20px rgba(251,191,36,0.5), 0 0 34px rgba(251,191,36,0.18)`,
            animationDelay: `${baseMs + phaseSlot * 22 + p.delay + slotStagger}ms`,
            ["--ex" as string]: p.ex,
            ["--ey" as string]: p.ey,
          }}
        />
      );
    });

  const ty = `${-210 * scale}px`;
  const txLeft = `-${48 * scale}px`;
  const txRight = `${48 * scale}px`;
  const txLeft2 = `-${30 * scale}px`;
  const txRight2 = `${30 * scale}px`;

  const trailHub = (left: string, top: string) =>
    ({ left, top, transform: "translate(-50%, -100%)" }) as const;
  const burstHub = (left: string, top: string) =>
    ({ left, top, transform: "translate(-50%, -50%)" }) as const;
  const flashHub = (left: string, top: string) =>
    ({ left, top, transform: "translate(-50%, -50%)" }) as const;
  const flashWrap = (left: string, top: string, extraX: string) => ({
    left,
    top,
    transform: `translate(calc(-50% + ${extraX}), -50%)`,
  });

  const slotTrailDelay = (slot: number) => `${slot * 0.11}s`;

  return (
    <div
      className="picker-fw-cycle pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden
    >
      {FW_SLOTS.map((slot, si) => {
        const top = fwTopAt(slot.dy);
        const leftX = fwLeftAt(slot.dxL);
        const rightX = fwRightAt(slot.dxR);
        const hMain = si === 0 || si === 3 ? "h-24 md:h-28" : "h-28 md:h-32";
        const hSec = si === 0 || si === 3 ? "h-20 w-[2px]" : "h-24 w-[2px]";
        return (
          <Fragment key={`fw-slot-${si}`}>
            <div className="absolute flex items-end justify-center gap-1.5" style={trailHub(leftX, top)}>
              <span
                className={`picker-trail ${hMain} w-[3px] origin-bottom rounded-full bg-gradient-to-t from-transparent via-amber-300/95 to-amber-100`}
                style={{
                  boxShadow: "0 0 18px rgba(251,191,36,0.95), 0 0 32px rgba(251,191,36,0.35)",
                  ["--tx" as string]: txLeft,
                  ["--ty" as string]: ty,
                  animationDelay: slotTrailDelay(si),
                }}
              />
              <span
                className={`picker-trail picker-fw-phase-c ${hSec} origin-bottom rounded-full bg-gradient-to-t from-transparent via-amber-400/85 to-amber-200`}
                style={{
                  boxShadow: "0 0 14px rgba(251,191,36,0.8)",
                  ["--tx" as string]: txLeft2,
                  ["--ty" as string]: `${-175 * scale}px`,
                  animationDelay: slotTrailDelay(si),
                }}
              />
            </div>
            <div className="absolute flex items-end justify-center gap-1.5" style={trailHub(rightX, top)}>
              <span
                className={`picker-trail picker-fw-phase-b ${hMain} w-[3px] origin-bottom rounded-full bg-gradient-to-t from-transparent via-amber-300/95 to-amber-100`}
                style={{
                  boxShadow: "0 0 18px rgba(251,191,36,0.95), 0 0 32px rgba(251,191,36,0.35)",
                  ["--tx" as string]: txRight,
                  ["--ty" as string]: ty,
                  animationDelay: slotTrailDelay(si),
                }}
              />
              <span
                className={`picker-trail picker-fw-phase-d ${hSec} origin-bottom rounded-full bg-gradient-to-t from-transparent via-amber-400/85 to-amber-200`}
                style={{
                  boxShadow: "0 0 14px rgba(251,191,36,0.8)",
                  ["--tx" as string]: txRight2,
                  ["--ty" as string]: `${-175 * scale}px`,
                  animationDelay: slotTrailDelay(si),
                }}
              />
            </div>

            <div className="pointer-events-none absolute" style={flashHub(leftX, top)}>
              <span
                className="picker-flash block h-28 w-28 rounded-full bg-[radial-gradient(circle,rgba(254,249,195,0.52)_0%,rgba(253,224,71,0.32)_35%,transparent_72%)] md:h-32 md:w-32"
                style={{ animationDelay: slotTrailDelay(si) }}
              />
            </div>
            <div className="pointer-events-none absolute" style={flashWrap(leftX, top, "-2rem")}>
              <span
                className="picker-flash picker-fw-phase-c block h-20 w-20 rounded-full bg-[radial-gradient(circle,rgba(253,224,71,0.45)_0%,transparent_70%)]"
                style={{ animationDelay: slotTrailDelay(si) }}
              />
            </div>
            <div className="pointer-events-none absolute" style={flashHub(rightX, top)}>
              <span
                className="picker-flash picker-fw-phase-b block h-28 w-28 rounded-full bg-[radial-gradient(circle,rgba(254,249,195,0.52)_0%,rgba(253,224,71,0.32)_35%,transparent_72%)] md:h-32 md:w-32"
                style={{ animationDelay: slotTrailDelay(si) }}
              />
            </div>
            <div className="pointer-events-none absolute" style={flashWrap(rightX, top, "2rem")}>
              <span
                className="picker-flash picker-fw-phase-d block h-20 w-20 rounded-full bg-[radial-gradient(circle,rgba(253,224,71,0.45)_0%,transparent_70%)]"
                style={{ animationDelay: slotTrailDelay(si) }}
              />
            </div>

            <div
              className="pointer-events-none absolute h-px w-px overflow-visible"
              style={burstHub(leftX, top)}
            >
              {burstSets.left[si]!.map((particles, layer) =>
                renderBurst(particles, "left", `lw${si}-${layer}`, layer, si)
              )}
            </div>
            <div
              className="pointer-events-none absolute h-px w-px overflow-visible"
              style={burstHub(rightX, top)}
            >
              {burstSets.right[si]!.map((particles, layer) =>
                renderBurst(particles, "right", `rw${si}-${layer}`, layer, si)
              )}
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

export function RecommendClient() {
  const searchParams = useSearchParams();
  const [genre, setGenre] = useState("all");
  const [theme, setTheme] = useState("all");
  const [onlyUnplayed, setOnlyUnplayed] = useState(false);
  const [mode, setMode] = useState<PickerMode>("case");

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(PICKER_MODE_STORAGE_KEY);
      if (raw && isPickerModeString(raw)) setMode(raw);
    } catch {
      /* ignore */
    }
  }, []);

  const handlePickerModeChange = useCallback((v: string) => {
    const next = v as PickerMode;
    setMode(next);
    try {
      sessionStorage.setItem(PICKER_MODE_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [result, setResult] = useState<RecommendResponse | null>(null);
  const [caseStrip, setCaseStrip] = useState<ScoredEntry[]>([]);
  const [landingIndex, setLandingIndex] = useState(48);
  const [casePhase, setCasePhase] = useState<"idle" | "loading" | "spinning" | "done">("idle");
  const [stripVersion, setStripVersion] = useState(0);
  const [idleLayoutKey, setIdleLayoutKey] = useState(0);
  const [reelShuffleOutgoing, setReelShuffleOutgoing] = useState<ScoredEntry[] | null>(null);
  const [reelShuffleIncoming, setReelShuffleIncoming] = useState<ScoredEntry[] | null>(null);
  const [reelShuffleSlide, setReelShuffleSlide] = useState(false);
  const [winOpen, setWinOpen] = useState(false);
  const [cardRevealWinner, setCardRevealWinner] = useState<ScoredEntry | null>(null);
  const [pickOptions, setPickOptions] = useState<ScoredEntry[]>([]);
  const [cardsFlipped, setCardsFlipped] = useState(false);
  const [chosenCardIndex, setChosenCardIndex] = useState<number | null>(null);
  const [cardsDeckVisible, setCardsDeckVisible] = useState(true);
  const [cardsShuffleAnimating, setCardsShuffleAnimating] = useState(false);
  const [cardsShuffleDealIn, setCardsShuffleDealIn] = useState(false);
  const [cardPileTransforms, setCardPileTransforms] = useState<
    Record<string, { tx: number; ty: number; rot: number }> | null
  >(null);
  const [cardPileEngaged, setCardPileEngaged] = useState(false);
  const [pendingShuffleSnap, setPendingShuffleSnap] = useState<Record<
    string,
    { l: number; t: number; w: number; h: number }
  > | null>(null);
  const [distributeFlip, setDistributeFlip] = useState<Record<string, { dx: number; dy: number }> | null>(
    null
  );
  const [distributeFlipPlay, setDistributeFlipPlay] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const [pickerPoolOptions, setPickerPoolOptions] = useState<ScoredEntry[]>([]);
  const pickerPoolOptionsRef = useRef<ScoredEntry[]>([]);
  pickerPoolOptionsRef.current = pickerPoolOptions;
  const [pickerPoolLoading, setPickerPoolLoading] = useState(false);
  const [pickerPoolMeta, setPickerPoolMeta] = useState<{ rareGameIds: string[] } | null>(null);
  const [pickerSessionKey, setPickerSessionKey] = useState(0);
  const [poolSizesByMode, setPoolSizesByMode] = useState<Partial<Record<PickerMode, number>>>({});

  const viewportRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const stripShuffleOutgoingRef = useRef<HTMLDivElement>(null);
  const reelShufflePendingCommitRef = useRef<ScoredEntry[] | null>(null);
  /** Sonraki shuffle için arka planda doldurulan önizleme şeridi (loading göstermeden). */
  const reelNextStripBufferRef = useRef<ScoredEntry[] | null>(null);
  const reelBufferPrefetchPromiseRef = useRef<Promise<void> | null>(null);
  const reelBufferGenRef = useRef(0);
  const cardsGridRef = useRef<HTMLDivElement>(null);
  const casePhaseRef = useRef(casePhase);
  casePhaseRef.current = casePhase;

  useEffect(() => {
    if (searchParams.get("onlyUnplayed") === "true") setOnlyUnplayed(true);
  }, [searchParams]);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    setPoolSizesByMode(readStoredPoolSizes());
  }, []);

  useEffect(() => {
    if (mode === "case") {
      setPickOptions([]);
      setCardPileTransforms(null);
      setCardPileEngaged(false);
      setPendingShuffleSnap(null);
      setDistributeFlip(null);
      setDistributeFlipPlay(false);
      setCardsFlipped(false);
      setChosenCardIndex(null);
      setCardRevealWinner(null);
      setPickerPoolOptions([]);
      setPickerPoolMeta(null);
    } else if (mode === "cards") {
      setCasePhase("idle");
      setCaseStrip([]);
      setResult(null);
      setReelShuffleOutgoing(null);
      setReelShuffleIncoming(null);
      setReelShuffleSlide(false);
      reelShufflePendingCommitRef.current = null;
      reelNextStripBufferRef.current = null;
      reelBufferGenRef.current += 1;
      setPickerPoolOptions([]);
      setPickerPoolMeta(null);
    } else if (isPoolMode(mode)) {
      setCasePhase("idle");
      setCaseStrip([]);
      setResult(null);
      setReelShuffleOutgoing(null);
      setReelShuffleIncoming(null);
      setReelShuffleSlide(false);
      reelShufflePendingCommitRef.current = null;
      reelNextStripBufferRef.current = null;
      reelBufferGenRef.current += 1;
      setPickOptions([]);
      setCardPileTransforms(null);
      setCardPileEngaged(false);
      setPendingShuffleSnap(null);
      setDistributeFlip(null);
      setDistributeFlipPlay(false);
      setCardsFlipped(false);
      setChosenCardIndex(null);
      setCardRevealWinner(null);
    }
  }, [mode]);

  const loadReelPreviewStrip = useCallback(
    async (overrideCasePool?: number): Promise<ScoredEntry[]> => {
      if (mode !== "case") return [];
      const caseReelPoolSize = snapPoolSizeToSelect(
        "case",
        overrideCasePool ?? poolSizesByMode.case ?? CASE_REEL_POOL_DEFAULT
      );
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "random",
          reelPreview: true,
          caseReelPoolSize,
          ...filterPayload(genre, theme, onlyUnplayed),
        }),
      });
      const data = (await res.json()) as RecommendResponse;
      return data.strip && data.strip.length > 0 ? data.strip : [];
    },
    [mode, genre, theme, onlyUnplayed, poolSizesByMode.case]
  );

  const ensureReelBufferPrefetch = useCallback(() => {
    if (mode !== "case") return;
    if (reelNextStripBufferRef.current?.length) return;
    if (reelBufferPrefetchPromiseRef.current) return;
    const gen = reelBufferGenRef.current;
    const p = (async () => {
      try {
        const strip = await loadReelPreviewStrip();
        if (gen !== reelBufferGenRef.current) return;
        if (strip.length > 0) reelNextStripBufferRef.current = strip;
      } finally {
        reelBufferPrefetchPromiseRef.current = null;
      }
    })();
    reelBufferPrefetchPromiseRef.current = p;
  }, [mode, loadReelPreviewStrip]);

  const fetchPreviewReel = useCallback(
    async (overrideCasePool?: number) => {
      if (mode !== "case") return;
      setPreviewLoading(true);
      try {
        const strip = await loadReelPreviewStrip(overrideCasePool);
        if (strip.length > 0) {
          setCaseStrip(strip);
          setIdleLayoutKey((k) => k + 1);
          ensureReelBufferPrefetch();
        } else {
          setCaseStrip([]);
        }
      } finally {
        setPreviewLoading(false);
      }
    },
    [mode, loadReelPreviewStrip, ensureReelBufferPrefetch]
  );

  const fetchPickSix = useCallback(async () => {
    if (mode !== "cards") return;
    setCardsLoading(true);
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "pickSix",
          ...filterPayload(genre, theme, onlyUnplayed),
        }),
      });
      const data = (await res.json()) as RecommendResponse;
      setPickOptions(data.options ?? []);
      setCardPileTransforms(null);
      setCardPileEngaged(false);
      setPendingShuffleSnap(null);
      setDistributeFlip(null);
      setDistributeFlipPlay(false);
      setCardsFlipped(false);
      setChosenCardIndex(null);
      setCardRevealWinner(null);
      setCardsDeckVisible(true);
      setCardsShuffleAnimating(false);
      setCardsShuffleDealIn(false);
    } finally {
      setCardsLoading(false);
    }
  }, [mode, genre, theme, onlyUnplayed]);

  const fetchPickerPool = useCallback(
    async (explicitPoolSize?: number) => {
      if (!isPoolMode(mode)) return;
      const poolSize = resolvePoolFetchSize(mode, poolSizesByMode, explicitPoolSize);
      setPickerPoolLoading(true);
      try {
        const res = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "pool",
            poolSize,
            ...filterPayload(genre, theme, onlyUnplayed),
          }),
        });
        const data = (await res.json()) as RecommendResponse;
        setPickerPoolOptions(data.options ?? []);
        setPickerPoolMeta(data.meta?.rareGameIds ? { rareGameIds: data.meta.rareGameIds } : { rareGameIds: [] });
        setPickerSessionKey((k) => k + 1);
      } finally {
        setPickerPoolLoading(false);
      }
    },
    [mode, genre, theme, onlyUnplayed, poolSizesByMode]
  );

  useEffect(() => {
    if (mode !== "case") return;
    setCasePhase("idle");
    setWinOpen(false);
    setCardRevealWinner(null);
    setResult(null);
    setReelShuffleOutgoing(null);
    setReelShuffleIncoming(null);
    setReelShuffleSlide(false);
    reelShufflePendingCommitRef.current = null;
    reelNextStripBufferRef.current = null;
    reelBufferGenRef.current += 1;
    void fetchPreviewReel();
  }, [mode, genre, theme, onlyUnplayed, poolSizesByMode.case, fetchPreviewReel]);

  useEffect(() => {
    if (mode !== "cards") return;
    setWinOpen(false);
    setCardRevealWinner(null);
    setResult(null);
    void fetchPickSix();
  }, [mode, genre, theme, onlyUnplayed, fetchPickSix]);

  useEffect(() => {
    if (!isPoolMode(mode)) return;
    setWinOpen(false);
    setCardRevealWinner(null);
    setResult(null);
    void fetchPickerPool();
  }, [mode, genre, theme, onlyUnplayed, fetchPickerPool]);

  useLayoutEffect(() => {
    if (casePhase !== "idle" || reelShuffleSlide) return;
    const viewport = viewportRef.current;
    if (!viewport) return;

    const positionStrip = (el: HTMLDivElement | null) => {
      if (!el) return;
      const W = viewport.clientWidth;
      const tx = W / 2 - IDLE_FOCUS_INDEX * REEL_STRIDE - REEL_CARD_PX / 2;
      el.style.transition = "none";
      el.style.transform = `translateX(${tx}px)`;
    };

    if (reelShuffleOutgoing) {
      positionStrip(stripShuffleOutgoingRef.current);
      if (reelShuffleIncoming) {
        positionStrip(stripRef.current);
      }
      return;
    }

    if (caseStrip.length === 0) return;
    positionStrip(stripRef.current);
  }, [
    casePhase,
    caseStrip.length,
    idleLayoutKey,
    reelShuffleOutgoing,
    reelShuffleIncoming,
    reelShuffleSlide,
  ]);

  useLayoutEffect(() => {
    if (casePhase !== "spinning") return;
    const strip = stripRef.current;
    const viewport = viewportRef.current;
    if (!strip || !viewport) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const W = viewport.clientWidth;
    const txFinal = W / 2 - landingIndex * REEL_STRIDE - REEL_CARD_PX / 2;
    const extra = 3400 + Math.random() * 700;
    const txStart = txFinal + extra;

    if (reduceMotion) {
      strip.style.transition = "none";
      strip.style.transform = `translateX(${txFinal}px)`;
      const t = window.setTimeout(() => {
        setCasePhase("done");
        setWinOpen(true);
      }, 200);
      return () => window.clearTimeout(t);
    }

    strip.style.transition = "none";
    strip.style.transform = `translateX(${txStart}px)`;
    void strip.offsetHeight;
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        strip.style.transition = `transform ${REEL_SPIN_DURATION_S}s cubic-bezier(0.04, 0.68, 0.1, 1)`;
        strip.style.transform = `translateX(${txFinal}px)`;
      });
    });
    return () => cancelAnimationFrame(id);
  }, [casePhase, stripVersion, landingIndex]);

  const onReelTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (e.propertyName !== "transform") return;
    if (casePhaseRef.current !== "spinning") return;
    setCasePhase("done");
    setWinOpen(true);
  };

  const onShuffleSlideEnd = useCallback((e: TransitionEvent<HTMLDivElement>) => {
    if (e.propertyName !== "transform" || e.target !== e.currentTarget) return;
    const next = reelShufflePendingCommitRef.current;
    if (!next?.length) return;
    reelShufflePendingCommitRef.current = null;
    setCaseStrip(next);
    setIdleLayoutKey((k) => k + 1);
    setReelShuffleOutgoing(null);
    setReelShuffleIncoming(null);
    setReelShuffleSlide(false);
    ensureReelBufferPrefetch();
  }, [ensureReelBufferPrefetch]);

  useLayoutEffect(() => {
    if (!pendingShuffleSnap) return;
    const snap = pendingShuffleSnap;
    setPendingShuffleSnap(null);

    const grid = cardsGridRef.current;
    if (!grid) {
      setCardsShuffleAnimating(false);
      return;
    }
    const els = Array.from(grid.querySelectorAll("[data-picker-card]")) as HTMLElement[];
    if (els.length !== pickOptions.length) {
      setCardsShuffleAnimating(false);
      return;
    }

    const deltas: Record<string, { dx: number; dy: number }> = {};
    let complete = true;
    pickOptions.forEach((row, i) => {
      const el = els[i];
      const pr = snap[row.entry.id];
      if (!el || !pr) {
        complete = false;
        return;
      }
      const nr = el.getBoundingClientRect();
      const pcx = pr.l + pr.w / 2;
      const pcy = pr.t + pr.h / 2;
      const ncx = nr.left + nr.width / 2;
      const ncy = nr.top + nr.height / 2;
      deltas[row.entry.id] = { dx: pcx - ncx, dy: pcy - ncy };
    });

    if (!complete || Object.keys(deltas).length !== pickOptions.length) {
      setCardsShuffleAnimating(false);
      return;
    }

    setDistributeFlip(deltas);
    setDistributeFlipPlay(false);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setDistributeFlipPlay(true));
    });
  }, [pickOptions, pendingShuffleSnap]);

  useEffect(() => {
    if (!distributeFlipPlay || !distributeFlip) return;
    const id = window.setTimeout(() => {
      setDistributeFlip(null);
      setDistributeFlipPlay(false);
      setCardsShuffleAnimating(false);
    }, 520);
    return () => window.clearTimeout(id);
  }, [distributeFlipPlay, distributeFlip]);

  const handleRoll = useCallback(async () => {
    setLoading(true);
    setWinOpen(false);
    setCardRevealWinner(null);
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "random",
          caseReelPoolSize: snapPoolSizeToSelect(
            "case",
            poolSizesByMode.case ?? CASE_REEL_POOL_DEFAULT
          ),
          ...filterPayload(genre, theme, onlyUnplayed),
        }),
      });
      const data = (await res.json()) as RecommendResponse;
      setResult(data);

      if (!data.result || !data.strip?.length) {
        setResult({ mode: "random", result: null, strip: [] });
        setCasePhase("idle");
        void fetchPreviewReel();
        return;
      }

      reelNextStripBufferRef.current = null;
      reelBufferGenRef.current += 1;
      setCaseStrip(data.strip);
      setLandingIndex(data.landingIndex ?? 48);
      setStripVersion((v) => v + 1);
      setCasePhase("spinning");
      void ensureReelBufferPrefetch();
    } finally {
      setLoading(false);
    }
  }, [genre, theme, onlyUnplayed, poolSizesByMode.case, fetchPreviewReel, ensureReelBufferPrefetch]);

  const shuffleCards = useCallback(() => {
    if (cardsFlipped || cardsLoading || pickOptions.length < 2 || cardsShuffleAnimating) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setPickOptions((prev) => shuffleArray(prev));
      setChosenCardIndex(null);
      return;
    }

    const grid = cardsGridRef.current;
    const runFallback = () => {
      setCardsShuffleAnimating(true);
      setCardsDeckVisible(false);
      window.setTimeout(() => {
        setPickOptions((prev) => shuffleArray(prev));
        setChosenCardIndex(null);
        setCardsDeckVisible(true);
        setCardsShuffleDealIn(true);
      }, 220);
      window.setTimeout(() => setCardsShuffleAnimating(false), 520);
    };

    if (!grid) {
      runFallback();
      return;
    }

    const buttons = Array.from(grid.querySelectorAll("[data-picker-card]")) as HTMLElement[];
    if (buttons.length !== pickOptions.length || buttons.length < 2) {
      runFallback();
      return;
    }

    const gridRect = grid.getBoundingClientRect();
    const cx = gridRect.left + gridRect.width / 2;
    const cy = gridRect.top + gridRect.height / 2;
    const transforms: Record<string, { tx: number; ty: number; rot: number }> = {};
    pickOptions.forEach((row, i) => {
      const el = buttons[i];
      if (!el) return;
      const r = el.getBoundingClientRect();
      const ccx = r.left + r.width / 2;
      const ccy = r.top + r.height / 2;
      transforms[row.entry.id] = {
        tx: cx - ccx + (Math.random() - 0.5) * 34,
        ty: cy - ccy + (Math.random() - 0.5) * 28,
        rot: (Math.random() - 0.5) * 28,
      };
    });

    setCardsShuffleAnimating(true);
    setDistributeFlip(null);
    setDistributeFlipPlay(false);
    setCardPileEngaged(false);
    setCardPileTransforms(transforms);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setCardPileEngaged(true));
    });

    window.setTimeout(() => {
      const snap: Record<string, { l: number; t: number; w: number; h: number }> = {};
      const g = cardsGridRef.current;
      const btns = g
        ? (Array.from(g.querySelectorAll("[data-picker-card]")) as HTMLElement[])
        : [];
      if (btns.length !== pickOptions.length) {
        setCardPileEngaged(false);
        setCardPileTransforms(null);
        setPickOptions((prev) => shuffleArray(prev));
        setChosenCardIndex(null);
        setCardsShuffleAnimating(false);
        return;
      }
      pickOptions.forEach((row, i) => {
        const r = btns[i]!.getBoundingClientRect();
        snap[row.entry.id] = { l: r.left, t: r.top, w: r.width, h: r.height };
      });
      setPendingShuffleSnap(snap);
      setCardPileEngaged(false);
      setCardPileTransforms(null);
      setPickOptions((prev) => shuffleArray(prev));
      setChosenCardIndex(null);
    }, 500);
  }, [cardsFlipped, cardsLoading, pickOptions.length, pickOptions, cardsShuffleAnimating]);

  const handleCardPick = useCallback(
    (index: number) => {
      if (mode !== "cards" || cardsFlipped || cardsLoading || !pickOptions[index]) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setChosenCardIndex(index);
      if (reduceMotion) {
        setCardsFlipped(true);
        setCardRevealWinner(pickOptions[index]!);
        setWinOpen(true);
        return;
      }
      window.requestAnimationFrame(() => setCardsFlipped(true));
      window.setTimeout(() => {
        setCardRevealWinner(pickOptions[index]!);
        setWinOpen(true);
      }, 700);
    },
    [mode, cardsFlipped, cardsLoading, pickOptions]
  );

  const dialogWinner =
    cardRevealWinner ?? (mode === "case" ? result?.result ?? null : null);
  const winnerDescriptionBlurb =
    dialogWinner?.entry.game.summary?.trim() ||
    dialogWinner?.entry.game.storyline?.trim() ||
    null;

  const reelBusy = casePhase === "spinning";
  const showReelLoading = mode === "case" && previewLoading && caseStrip.length === 0;
  const caseShuffleBusy = reelShuffleOutgoing !== null;

  const shuffleReel = useCallback(async () => {
    if (mode !== "case" || reelBusy || loading || caseStrip.length === 0) return;
    if (reelShuffleOutgoing !== null) return;

    setCasePhase("idle");
    setWinOpen(false);
    setResult(null);

    const reduceMotion =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      let strip: ScoredEntry[] = reelNextStripBufferRef.current ?? [];
      reelNextStripBufferRef.current = null;
      if (!strip.length) {
        setPreviewLoading(true);
        try {
          strip = await loadReelPreviewStrip();
        } finally {
          setPreviewLoading(false);
        }
      }
      if (strip.length > 0) {
        setCaseStrip(strip);
        setIdleLayoutKey((k) => k + 1);
      } else {
        setCaseStrip([]);
      }
      void ensureReelBufferPrefetch();
      return;
    }

    setReelShuffleOutgoing([...caseStrip]);
    try {
      let incoming: ScoredEntry[] = reelNextStripBufferRef.current ?? [];
      reelNextStripBufferRef.current = null;
      if (!incoming.length) {
        incoming = await loadReelPreviewStrip();
      }
      if (incoming.length === 0) {
        setReelShuffleOutgoing(null);
        setReelShuffleIncoming(null);
        setCaseStrip([]);
        setIdleLayoutKey((k) => k + 1);
        void ensureReelBufferPrefetch();
        return;
      }
      reelShufflePendingCommitRef.current = incoming;
      setReelShuffleIncoming(incoming);
      void ensureReelBufferPrefetch();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      setReelShuffleSlide(true);
    } catch {
      reelShufflePendingCommitRef.current = null;
      setReelShuffleOutgoing(null);
      setReelShuffleIncoming(null);
      setReelShuffleSlide(false);
      void ensureReelBufferPrefetch();
    }
  }, [
    mode,
    reelBusy,
    loading,
    caseStrip,
    reelShuffleOutgoing,
    loadReelPreviewStrip,
    ensureReelBufferPrefetch,
  ]);

  const openAnother = () => {
    setWinOpen(false);
    setCardRevealWinner(null);
    if (mode === "case") void handleRoll();
    else if (mode === "cards") void fetchPickSix();
    else if (isPoolMode(mode)) void fetchPickerPool();
  };

  const commitPoolWinner = useCallback((row: ScoredEntry) => {
    const pool = pickerPoolOptionsRef.current;
    const gid = row.entry.game.id;
    const eid = row.entry.id;
    const fromPool =
      pool.find((o) => String(o.entry.game.id) === String(gid)) ??
      pool.find((o) => String(o.entry.id) === String(eid));

    const firstText = (...xs: (string | null | undefined)[]) => {
      for (const x of xs) {
        const t = (x ?? "").trim();
        if (t.length > 0) return t;
      }
      return null as string | null;
    };

    const merged: ScoredEntry =
      fromPool != null
        ? {
            ...row,
            entry: {
              ...row.entry,
              game: {
                ...fromPool.entry.game,
                ...row.entry.game,
                summary: firstText(row.entry.game.summary, fromPool.entry.game.summary),
                storyline: firstText(row.entry.game.storyline, fromPool.entry.game.storyline),
              },
            },
          }
        : row;
    setCardRevealWinner(merged);
    setWinOpen(true);
  }, []);

  const rareGameIdSet = useMemo(
    () => new Set(pickerPoolMeta?.rareGameIds ?? []),
    [pickerPoolMeta]
  );

  const sidebarAccent = pickerSidebarAccent(mode);

  const { locale } = useLocale();
  const u = useMemo(() => gameOfDayCopy[locale], [locale]);

  return (
    <GotdUiProvider value={u}>
    <div className="relative">
      <div
        className="pointer-events-none absolute -inset-x-6 -top-12 bottom-0 -z-10 hidden sm:block"
        aria-hidden
      >
        {sidebarAccent === "violetPink" ? (
          <>
            <div className="absolute left-[18%] top-0 h-72 w-72 rounded-full bg-fuchsia-500/14 blur-3xl" />
            <div className="absolute bottom-[8%] right-[18%] h-80 w-80 rounded-full bg-purple-500/12 blur-[64px]" />
            <div className="absolute left-[30%] top-[32%] h-64 w-64 -translate-x-1/2 rounded-full bg-pink-500/8 blur-3xl" />
            {/* Radial only — avoids a full-width horizontal band that cuts off with sharp vertical edges */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_30%_44%,hsl(300_36%_12%/0.34),transparent_62%)]" />
          </>
        ) : sidebarAccent === "amber" ? (
          <>
            <div className="absolute left-1/4 top-0 h-64 w-64 rounded-full bg-amber-500/14 blur-3xl" />
            <div className="absolute bottom-0 right-1/4 h-72 w-72 rounded-full bg-orange-500/11 blur-3xl" />
            <div className="absolute left-1/2 top-1/3 h-56 w-56 -translate-x-1/2 rounded-full bg-yellow-500/9 blur-3xl" />
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,hsl(32_42%_7%/0.82)_45%,transparent_100%)]" />
          </>
        ) : sidebarAccent === "emerald" ? (
          <>
            <div className="absolute left-1/4 top-0 h-64 w-64 rounded-full bg-emerald-500/14 blur-3xl" />
            <div className="absolute bottom-0 right-1/4 h-72 w-72 rounded-full bg-teal-500/12 blur-3xl" />
            <div className="absolute left-1/2 top-1/3 h-56 w-56 -translate-x-1/2 rounded-full bg-green-500/10 blur-3xl" />
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,hsl(160_40%_7%/0.85)_45%,transparent_100%)]" />
          </>
        ) : sidebarAccent === "christmasRed" ? (
          <>
            <div className="absolute left-1/4 top-0 h-64 w-64 rounded-full bg-red-600/16 blur-3xl" />
            <div className="absolute bottom-0 right-1/4 h-72 w-72 rounded-full bg-rose-700/14 blur-3xl" />
            <div className="absolute left-1/2 top-1/3 h-56 w-56 -translate-x-1/2 rounded-full bg-red-500/10 blur-3xl" />
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,hsl(350_48%_8%/0.88)_45%,transparent_100%)]" />
          </>
        ) : (
          <>
            <div className="absolute left-1/4 top-0 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
            <div className="absolute bottom-0 right-1/4 h-72 w-72 rounded-full bg-sky-500/8 blur-3xl" />
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,hsl(222_42%_6%/0.9)_45%,transparent_100%)]" />
          </>
        )}
      </div>

      <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(18rem,22rem)_1fr] lg:items-start lg:gap-6 lg:gap-y-0 xl:grid-cols-[minmax(19rem,24rem)_1fr] xl:gap-8 2xl:grid-cols-[minmax(19rem,24rem)_1fr] 2xl:gap-10">
        <aside className="order-2 min-w-0 space-y-4 lg:order-none xl:justify-self-start xl:pr-2">
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border-2 bg-card/85 shadow-xl shadow-black/25 backdrop-blur-md transition-[border-color,box-shadow,ring-color] duration-300",
              sidebarAccent === "primary" &&
                "border-primary/40 ring-1 ring-primary/20 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.45),0_0_48px_-12px_hsl(215_90%_50%/0.18)]",
              sidebarAccent === "amber" &&
                "border-amber-500/35 ring-1 ring-amber-500/20 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.45),0_0_48px_-12px_rgba(245,158,11,0.14)]",
              sidebarAccent === "emerald" &&
                "border-emerald-500/50 ring-1 ring-emerald-400/30 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.45),0_0_48px_-12px_rgba(16,185,129,0.2),0_0_36px_-14px_rgba(20,184,166,0.12)]",
              sidebarAccent === "violetPink" &&
                "border-fuchsia-500/35 ring-1 ring-violet-500/25 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.45),0_0_48px_-12px_rgba(192,38,211,0.16),0_0_40px_-14px_rgba(139,92,246,0.12)]",
              sidebarAccent === "christmasRed" &&
                "border-red-500/40 ring-1 ring-red-500/25 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.45),0_0_48px_-12px_rgba(220,38,38,0.2),0_0_36px_-14px_rgba(220,38,38,0.1)]"
            )}
          >
            <div
              className={cn(
                "relative border-b bg-muted/20 px-6 py-5 sm:px-8 sm:py-6 lg:px-10 lg:py-7",
                sidebarAccent === "emerald" ? "border-emerald-500/25" : "border-border/60"
              )}
            >
              <div className="flex items-start gap-4">
                <div
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-sm transition-colors duration-300",
                    sidebarAccent === "primary" &&
                      "border-primary/40 bg-primary/12 text-primary",
                    sidebarAccent === "amber" &&
                      "border-amber-500/40 bg-amber-500/10 text-amber-500",
                    sidebarAccent === "emerald" &&
                      "border-emerald-500/45 bg-gradient-to-br from-emerald-600/24 to-teal-950/20 text-emerald-200 shadow-[0_0_20px_-4px_rgba(16,185,129,0.32)]",
                    sidebarAccent === "violetPink" &&
                      "border-fuchsia-400/45 bg-gradient-to-br from-violet-500/18 to-fuchsia-500/14 text-fuchsia-300 shadow-[0_0_20px_-4px_rgba(192,38,211,0.25)]",
                    sidebarAccent === "christmasRed" &&
                      "border-red-500/45 bg-gradient-to-br from-red-600/28 to-rose-900/22 text-red-100 shadow-[0_0_20px_-4px_rgba(220,38,38,0.35)]"
                  )}
                >
                  <SlidersHorizontal className="h-6 w-6" aria-hidden />
                </div>
                <div className="min-w-0 pt-0.5">
                  <p className="text-base font-semibold tracking-tight text-foreground">{u.filtersMode}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{u.filtersModeLead}</p>
                </div>
              </div>
            </div>
            <CardContent className="space-y-8 p-6 sm:p-8 lg:px-10 lg:pb-10 lg:pt-8">
          <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
            <div className="space-y-2.5 sm:col-span-1">
              <Label className="text-sm font-medium text-foreground">{u.genre}</Label>
              <Select value={genre} onValueChange={setGenre}>
                <SelectTrigger
                  className={cn(
                    "h-12 rounded-xl border-border/80 bg-background/60 text-base shadow-sm",
                    pickerSidebarSelectTriggerClass(sidebarAccent)
                  )}
                >
                  <SelectValue placeholder={u.anyGenre} />
                </SelectTrigger>
                <SelectContent className={pickerSidebarSelectContentClass(sidebarAccent)}>
                  <SelectItem value="all">{u.anyGenre}</SelectItem>
                  {LIBRARY_GENRE_FILTER_OPTIONS.map((g) => (
                    <SelectItem key={g.value} value={g.value}>
                      {g.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2.5 sm:col-span-1">
              <Label className="text-sm font-medium text-foreground">{u.theme}</Label>
              <Select value={theme} onValueChange={setTheme}>
                <SelectTrigger
                  className={cn(
                    "h-12 rounded-xl border-border/80 bg-background/60 text-base shadow-sm",
                    pickerSidebarSelectTriggerClass(sidebarAccent)
                  )}
                >
                  <SelectValue placeholder={u.anyTheme} />
                </SelectTrigger>
                <SelectContent className={pickerSidebarSelectContentClass(sidebarAccent)}>
                  <SelectItem value="all">{u.anyTheme}</SelectItem>
                  {LIBRARY_THEME_FILTER_OPTIONS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator className="bg-border/60" />

          <div className="space-y-8">
            <div
              className={cn(
                "flex items-center gap-4 rounded-xl border-2 bg-muted/15 px-5 py-4 sm:px-6 sm:py-4",
                pickerSidebarSwitchRowClass(sidebarAccent)
              )}
            >
              <Switch
                id="unplayed"
                checked={onlyUnplayed}
                onCheckedChange={setOnlyUnplayed}
                className={cn(pickerSidebarSwitchClass(sidebarAccent))}
              />
              <Label htmlFor="unplayed" className="cursor-pointer text-base font-medium leading-snug">
                {u.onlyUnplayed}
              </Label>
            </div>

            <div className="space-y-2.5">
              <Label className="text-sm font-medium text-foreground">{u.mode}</Label>
              <Select value={mode} onValueChange={handlePickerModeChange}>
                <SelectTrigger
                  className={cn(
                    "h-12 rounded-xl border-border/80 bg-background/60 text-base shadow-sm",
                    pickerSidebarSelectTriggerClass(sidebarAccent)
                  )}
                  aria-label={u.ariaPickerMode}
                >
                  <SelectValue placeholder={u.chooseMode} />
                </SelectTrigger>
                <SelectContent className={cn("max-h-72", pickerSidebarSelectContentClass(sidebarAccent))}>
                  <SelectItem value="case">{u.modeCase}</SelectItem>
                  <SelectItem value="cards">{u.modeCards}</SelectItem>
                  <SelectItem value="roulette">{u.modeRoulette}</SelectItem>
                  <SelectItem value="surprise">{u.modeSurprise}</SelectItem>
                  <SelectItem value="grid">{u.modeGrid}</SelectItem>
                  <SelectItem value="eliminator">{u.modeEliminator}</SelectItem>
                  <SelectItem value="slot">{u.modeSlot}</SelectItem>
                  <SelectItem value="swipe">{u.modeSwipe}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {showPickerPoolSizeSelect(mode) ? (
              <div className="space-y-2.5">
                <Label htmlFor="picker-pool-size-select" className="text-sm font-medium text-foreground">
                  {mode === "case" ? u.poolSize : mode === "eliminator" ? u.bracketSize : u.swipePoolFetch}
                </Label>
                <Select
                  value={String(
                    snapPoolSizeToSelect(
                      mode,
                      (mode === "case"
                        ? poolSizesByMode.case
                        : mode === "eliminator"
                          ? poolSizesByMode.eliminator
                          : poolSizesByMode.swipe) ??
                        (mode === "case" ? CASE_REEL_POOL_DEFAULT : poolSizeForMode(mode))
                    )
                  )}
                  onValueChange={(v) => {
                    const snapped = snapPoolSizeToSelect(mode, parseInt(v, 10));
                    setPoolSizesByMode((prev) => {
                      const next = { ...prev, [mode]: snapped };
                      try {
                        sessionStorage.setItem(PICKER_POOL_SIZE_STORAGE_KEY, JSON.stringify(next));
                      } catch {
                        //
                      }
                      return next;
                    });
                    if (mode !== "case") void fetchPickerPool(snapped);
                  }}
                >
                  <SelectTrigger
                    id="picker-pool-size-select"
                    className={cn(
                      "h-12 rounded-xl border-border/80 bg-background/60 text-base shadow-sm",
                      pickerSidebarSelectTriggerClass(sidebarAccent)
                    )}
                    aria-label={
                      mode === "case"
                        ? u.poolSize
                        : mode === "eliminator"
                          ? u.bracketSize
                          : u.swipePoolFetchAria
                    }
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={cn("max-h-72", pickerSidebarSelectContentClass(sidebarAccent))}>
                    {pickerPoolSizeSelectValues(mode).map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>

          {mode === "case" ? (
            <Button
              variant="cta"
              onClick={() => {
                reelNextStripBufferRef.current = null;
                reelBufferGenRef.current += 1;
                void fetchPreviewReel();
              }}
              className={cn(
                "h-12 w-full gap-2 rounded-xl text-sm font-semibold shadow-[0_4px_24px_-4px_hsl(215_90%_50%/0.55),inset_0_1px_0_hsla(0,0%,100%,0.18)] hover:shadow-[0_6px_28px_-4px_hsl(215_90%_55%/0.5),inset_0_1px_0_hsla(0,0%,100%,0.22)] disabled:!shadow-none disabled:active:scale-100",
                PICKER_BTN_HOVER_TRANSITION
              )}
              disabled={previewLoading || reelBusy || caseShuffleBusy}
              size="lg"
            >
              {previewLoading ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden />
              ) : (
                <Shuffle className="h-4 w-4 shrink-0" aria-hidden />
              )}
              {u.refreshPool}
            </Button>
          ) : mode === "cards" ? (
            <Button
              variant="default"
              onClick={() => void fetchPickSix()}
              className={cn(
                PICKER_BTN_HOVER_TRANSITION,
                "h-12 w-full gap-2 rounded-xl border border-amber-400/45 !bg-gradient-to-r !from-amber-500 !via-amber-400 !to-amber-500 text-sm font-semibold !text-amber-950 shadow-[0_4px_22px_-4px_rgba(217,119,6,0.5),inset_0_1px_0_rgba(255,255,255,0.35)] hover:!from-amber-500/95 hover:!via-amber-400/95 hover:!to-amber-500/95 hover:!text-amber-950 hover:shadow-[0_6px_28px_-4px_rgba(217,119,6,0.45)] active:scale-[0.99] disabled:opacity-50 disabled:active:scale-100 disabled:shadow-none"
              )}
              disabled={cardsLoading}
              size="lg"
            >
              {cardsLoading ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden />
              ) : (
                <RefreshCw className="h-4 w-4 shrink-0" aria-hidden />
              )}
              {u.newDeal}
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={() => void fetchPickerPool()}
              className={cn(
                "h-12 w-full gap-2 rounded-xl text-sm font-semibold",
                PICKER_BTN_HOVER_TRANSITION,
                pickerSidebarRefreshPoolClass(sidebarAccent)
              )}
              disabled={pickerPoolLoading}
              size="lg"
            >
              {pickerPoolLoading ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden />
              ) : (
                <RefreshCw className="h-4 w-4 shrink-0" aria-hidden />
              )}
              {u.refreshPool}
            </Button>
          )}
            </CardContent>
          </div>
        </aside>

        <div className="order-1 min-w-0 w-full space-y-6 lg:order-none 2xl:w-[calc(100%+1.25rem)] 2xl:max-w-none">
      {mode === "case" && (
        <section className="min-w-0 space-y-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">{u.caseSectionTitle}</h2>
            <p className="mt-1.5 text-base text-muted-foreground">{u.caseSectionLead}</p>
          </div>
          <div className="min-w-0 overflow-hidden rounded-2xl border-2 border-primary/55 bg-[hsl(222_10%_7%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_36px_-10px_rgba(0,0,0,0.55),0_0_0_2px_hsl(215_90%_58%/0.38),0_0_44px_hsl(215_90%_55%/0.28),0_0_88px_hsl(215_85%_50%/0.12)] dark:border-primary/50">
            <div
              ref={viewportRef}
              className="relative h-[300px] w-full min-w-0 overflow-hidden bg-[hsl(222_10%_7%)] sm:h-[318px] md:h-[336px] lg:h-[352px]"
            >
              {/* Gold marker: çubuk kart alt kenarına kadar; ok ucu karta değer, gövde aşağı */}
              <div
                className="pointer-events-none absolute left-1/2 top-0 z-30 flex -translate-x-1/2 flex-col items-center"
                style={{
                  height: `calc(50% + ${REEL_COVER_HALF_H_PX}px + ${REEL_MARKER_ARROW_SLOT_PX}px)`,
                }}
                aria-hidden
              >
                <div className="min-h-0 w-0.5 flex-1 basis-0 rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 shadow-[0_0_18px_rgba(251,191,36,0.95),0_0_6px_rgba(180,83,9,0.8)]" />
                <div
                  className="relative flex w-4 shrink-0 items-start justify-center overflow-visible"
                  style={{ height: REEL_MARKER_ARROW_SLOT_PX }}
                >
                  <div
                    className="absolute left-1/2 top-0 h-0 w-0 -translate-x-1/2 -translate-y-px border-x-[7px] border-b-[9px] border-x-transparent border-b-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.95)]"
                    aria-hidden
                  />
                </div>
              </div>

              {showReelLoading ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                  {u.loadingEllipsis}
                </div>
              ) : reelShuffleOutgoing ? (
                <div className="relative h-full w-full min-h-0 overflow-hidden">
                  {/* Tam viewport katmanları: %200 yükseklik / translate-y-1/2 yuvarlama kaymasını önler */}
                  <div
                    className={cn(
                      "absolute inset-0 z-[1] flex transform-gpu flex-col justify-center backface-hidden py-2 md:py-2.5 motion-reduce:!transition-none",
                      reelShuffleSlide && "-translate-y-full pointer-events-none"
                    )}
                    style={reelShuffleLayerTransitionStyle}
                  >
                    <p className="pointer-events-none absolute left-3 top-2 z-10 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">
                      {u.reelLeaving}
                    </p>
                    <div className="flex min-h-0 w-full items-center">
                      <ReelStripRow
                        strip={reelShuffleOutgoing}
                        rowRef={stripShuffleOutgoingRef}
                        keySalt="leave"
                        landingIndex={landingIndex}
                        casePhase={casePhase}
                      />
                    </div>
                  </div>
                  <div
                    className={cn(
                      "absolute inset-0 z-[2] flex transform-gpu flex-col justify-center backface-hidden py-2 md:py-2.5 motion-reduce:!transition-none",
                      reelShuffleSlide ? "translate-y-0" : "translate-y-full"
                    )}
                    style={reelShuffleLayerTransitionStyle}
                    onTransitionEnd={onShuffleSlideEnd}
                  >
                    <p className="pointer-events-none absolute left-3 top-2 z-10 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300/65">
                      {u.reelArriving}
                    </p>
                    <div className="flex min-h-0 w-full items-center">
                      {reelShuffleIncoming ? (
                        <ReelStripRow
                          strip={reelShuffleIncoming}
                          rowRef={stripRef}
                          keySalt="arrive"
                          landingIndex={landingIndex}
                          casePhase={casePhase}
                        />
                      ) : (
                        <div className="flex w-full items-center justify-center gap-2 text-sm text-white/50">
                          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                          {u.loadingEllipsis}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : caseStrip.length === 0 ? (
                <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
                  {u.noGamesMatch}
                </div>
              ) : (
                <div className="flex h-full min-h-0 items-center py-2 md:py-2.5">
                  <ReelStripRow
                    strip={caseStrip}
                    rowRef={stripRef}
                    onStripTransitionEnd={onReelTransitionEnd}
                    keySalt="idle"
                    landingIndex={landingIndex}
                    casePhase={casePhase}
                  />
                </div>
              )}
            </div>
          </div>
          {caseStrip.length > 0 && !showReelLoading && (
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                className={cn(
                  "h-12 min-w-[8.5rem] shrink-0 gap-2 rounded-xl border border-primary/35 bg-primary/[0.08] text-sm font-semibold hover:border-primary/50 hover:bg-primary/[0.12]",
                  PICKER_BTN_HOVER_TRANSITION
                )}
                disabled={caseShuffleBusy || reelBusy || loading}
                onClick={() => void shuffleReel()}
              >
                {caseShuffleBusy ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                ) : (
                  <Shuffle className="h-4 w-4 shrink-0" aria-hidden />
                )}
                {u.shuffle}
              </Button>
              <Button
                type="button"
                variant="cta"
                size="lg"
                className={cn(
                  "h-12 min-w-[8.5rem] shrink-0 gap-2 rounded-xl text-sm font-semibold shadow-[0_4px_24px_-4px_hsl(215_90%_50%/0.55),inset_0_1px_0_hsla(0,0%,100%,0.18)] hover:shadow-[0_6px_28px_-4px_hsl(215_90%_55%/0.5),inset_0_1px_0_hsla(0,0%,100%,0.22)] disabled:!shadow-none disabled:active:scale-100",
                  PICKER_BTN_HOVER_TRANSITION
                )}
                disabled={loading || reelBusy || caseShuffleBusy}
                onClick={() => void handleRoll()}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                ) : (
                  <RotateCw className="h-4 w-4 shrink-0" aria-hidden />
                )}
                {u.spin}
              </Button>
            </div>
          )}
        </section>
      )}

      {mode === "cards" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">{u.cardsSectionTitle}</h2>
              <p className="mt-1.5 text-base text-muted-foreground">{u.cardsSectionLead}</p>
            </div>
            {pickOptions.length > 1 && !cardsLoading && (
              <button
                type="button"
                className={cn(cardsShuffleButtonClass, "inline-flex items-center justify-center")}
                disabled={
                  cardsFlipped || cardsShuffleAnimating || cardPileEngaged || Boolean(distributeFlip)
                }
                onClick={shuffleCards}
              >
                {cardsShuffleAnimating ? (
                  <Loader2 className="h-[1.05rem] w-[1.05rem] shrink-0 animate-spin" aria-hidden />
                ) : (
                  <Shuffle
                    className="h-[1.05rem] w-[1.05rem] shrink-0 transition-transform duration-500 ease-out group-hover:-rotate-12"
                    aria-hidden
                  />
                )}
                {u.shuffle}
              </button>
            )}
          </div>
          <div className="overflow-hidden rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-slate-950/95 to-slate-900/85 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_36px_-10px_rgba(0,0,0,0.45),0_0_0_2px_rgba(251,191,36,0.4),0_0_44px_rgba(251,191,36,0.22),0_0_88px_rgba(250,204,21,0.1)] dark:border-amber-400/60 sm:p-8">
            <div className="space-y-4">
            {cardsLoading && pickOptions.length === 0 ? (
              <div className="flex min-h-[200px] items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                {u.dealing}
              </div>
            ) : pickOptions.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                {u.noGamesMatch}
              </div>
            ) : (
              <div
                ref={cardsGridRef}
                className={cn(
                  "grid min-h-[260px] grid-cols-2 gap-3 transition-[transform,opacity,filter] duration-recommend-grid ease-in-out motion-reduce:transition-none sm:min-h-[280px] sm:grid-cols-5 sm:gap-4 md:gap-5",
                  !cardsDeckVisible && "pointer-events-none scale-[0.9] opacity-0 blur-[10px]",
                  cardsShuffleDealIn && cardsDeckVisible && "picker-deck-deal-in motion-reduce:animate-none"
                )}
                onAnimationEnd={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (String(e.animationName || "").includes("picker-deck-deal-in")) {
                    setCardsShuffleDealIn(false);
                  }
                }}
              >
                {pickOptions.map((row, i) => {
                  const pile = cardPileTransforms?.[row.entry.id];
                  const pileOn = Boolean(cardPileEngaged && pile);
                  const fly = distributeFlip?.[row.entry.id];
                  let transform: string | undefined;
                  let transition: string | undefined;
                  let zIndex: number | undefined;
                  if (pileOn && pile) {
                    transform = `translate(${pile.tx}px, ${pile.ty}px) rotate(${pile.rot}deg) scale(0.89)`;
                    transition = "transform 0.48s cubic-bezier(0.33, 1.18, 0.48, 1)";
                    zIndex = 48 - i;
                  } else if (fly) {
                    if (!distributeFlipPlay) {
                      transform = `translate(${fly.dx}px, ${fly.dy}px)`;
                      transition = "none";
                    } else {
                      transform = "translate(0px, 0px)";
                      transition = "transform 0.5s cubic-bezier(0.33, 1, 0.65, 1)";
                    }
                    zIndex = 44;
                  }
                  return (
                  <button
                    key={`card-${i}-${row.entry.id}`}
                    data-picker-card
                    type="button"
                    disabled={
                      cardsFlipped ||
                      cardsLoading ||
                      cardsShuffleAnimating ||
                      cardPileEngaged ||
                      Boolean(distributeFlip) ||
                      !cardsDeckVisible
                    }
                    onClick={() => handleCardPick(i)}
                    className={cn(
                      "group relative aspect-[3/4] w-full max-w-[min(100%,11rem)] justify-self-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:pointer-events-none sm:max-w-none sm:justify-self-stretch",
                      chosenCardIndex === i &&
                        cardsFlipped &&
                        "ring-2 ring-amber-400 ring-offset-2 ring-offset-background shadow-[0_0_16px_rgba(251,191,36,0.35)]"
                    )}
                    style={{
                      perspective: "1000px",
                      transform,
                      zIndex,
                      transition,
                    }}
                  >
                    <div
                      className="relative h-full w-full transition-transform duration-700 ease-out [transform-style:preserve-3d] motion-reduce:transition-none"
                      style={{
                        transform: cardsFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                      }}
                    >
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-amber-500/35 bg-gradient-to-br from-slate-900 via-slate-800 to-primary/25 p-4 text-center shadow-inner [backface-visibility:hidden] sm:gap-3 sm:p-5">
                        <Gamepad2
                          className="h-9 w-9 shrink-0 text-amber-300 sm:h-10 sm:w-10 [filter:drop-shadow(0_0_10px_rgba(251,191,36,0.55))_drop-shadow(0_2px_6px_rgba(180,83,9,0.35))]"
                          aria-hidden
                        />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/80 sm:text-xs">
                          CrossLib
                        </span>
                      </div>
                      <div
                        className="absolute inset-0 overflow-hidden rounded-2xl border-2 border-white/20 shadow-md [backface-visibility:hidden]"
                        style={{ transform: "rotateY(180deg)" }}
                      >
                        {row.entry.game.coverUrl ? (
                          <Image
                            src={row.entry.game.coverUrl}
                            alt={row.entry.game.name}
                            fill
                            className="object-cover"
                            sizes="(max-width:640px) 42vw, (max-width:1024px) 28vw, 18vw"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-muted p-2 text-center text-xs">
                            {row.entry.game.name}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                  );
                })}
              </div>
            )}
            </div>
          </div>
        </section>
      )}

      {mode === "roulette" && (
        <section className="min-w-0" aria-labelledby="picker-roulette-title">
          <h2 id="picker-roulette-title" className="text-sm font-semibold uppercase tracking-wide text-foreground">
            {u.rouletteTitle}
          </h2>
          {/* space-y-* kaldırıldı: çocuğa verilen mt, WheelPicker’daki -mt’yi ezip geçiyordu */}
          <div className="mt-3 sm:mt-2 md:mt-2 lg:mt-1.5">
            <WheelPicker
              key={pickerSessionKey}
              options={pickerPoolOptions}
              loading={pickerPoolLoading}
              onWinner={commitPoolWinner}
            />
          </div>
        </section>
      )}

      {mode === "surprise" && (
        <section className="min-w-0 space-y-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-red-100/95">{u.surpriseTitle}</h2>
            <p className="mt-1.5 text-base text-red-200/75">{u.surpriseSectionLead}</p>
          </div>
          <div className="overflow-hidden rounded-2xl border-2 border-red-500/45 bg-gradient-to-b from-red-950/95 via-rose-950/92 to-red-950/95 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_12px_40px_-8px_rgba(0,0,0,0.55),0_0_0_1px_rgba(251,191,36,0.12)] sm:p-6">
            <SurpriseBoxPicker
              key={pickerSessionKey}
              options={pickerPoolOptions}
              loading={pickerPoolLoading}
              onWinner={commitPoolWinner}
            />
          </div>
        </section>
      )}

      {mode === "grid" && (
        <section className="min-w-0 space-y-4">
          <div>
            <h2 lang="en" className="text-sm font-semibold uppercase tracking-wide text-foreground">{u.gridTitle}</h2>
            <p className="mt-1.5 text-base text-muted-foreground">{u.gridSectionLead}</p>
          </div>
          <div className="overflow-hidden rounded-2xl border-2 border-emerald-500/40 bg-card/60 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_0_40px_-12px_rgba(16,185,129,0.12)]">
            <GridPicker
              key={pickerSessionKey}
              options={pickerPoolOptions}
              loading={pickerPoolLoading}
              onWinner={commitPoolWinner}
            />
          </div>
        </section>
      )}

      {mode === "eliminator" && (
        <section className="min-w-0 space-y-4">
          <div>
            <h2 lang="en" className="text-sm font-semibold uppercase tracking-wide text-foreground">
              {u.eliminatorTitle}
            </h2>
            <p className="mt-1.5 text-base text-muted-foreground">{u.elimSectionLead}</p>
          </div>
          <div className="overflow-hidden rounded-2xl border-2 border-amber-500/45 bg-gradient-to-b from-slate-950/95 to-slate-900/85 p-4 shadow-inner">
            <EliminatorPicker
              key={pickerSessionKey}
              options={pickerPoolOptions}
              loading={pickerPoolLoading}
              onWinner={commitPoolWinner}
              bracketSize={snapPoolSizeToSelect(
                "eliminator",
                poolSizesByMode.eliminator ?? poolSizeForMode("eliminator")
              )}
            />
          </div>
        </section>
      )}

      {mode === "slot" && (
        <section className="min-w-0 space-y-4">
          <div>
            <h2 lang="en" className="text-sm font-semibold uppercase tracking-wide text-red-100/95">{u.slotTitle}</h2>
            <p className="mt-1.5 text-base text-red-200/75">{u.slotSectionLead}</p>
          </div>
          <div className="overflow-hidden rounded-2xl border-2 border-red-500/45 bg-gradient-to-b from-red-950/95 via-rose-950/92 to-red-950/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_12px_40px_-8px_rgba(0,0,0,0.55),0_0_0_1px_rgba(251,191,36,0.12)] sm:p-5">
            <SlotPicker
              key={pickerSessionKey}
              options={pickerPoolOptions}
              loading={pickerPoolLoading}
              onWinner={commitPoolWinner}
            />
          </div>
        </section>
      )}

      {mode === "swipe" && (
        <section className="min-w-0 space-y-4">
          <div>
            <h2 lang="en" className="text-sm font-semibold uppercase tracking-wide text-foreground">{u.swipeTitle}</h2>
            <p className="mt-1.5 text-base text-muted-foreground">{u.swipeSectionLead}</p>
          </div>
          <div className="overflow-visible rounded-2xl border-2 border-primary/40 bg-card/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_0_40px_-12px_hsl(215_90%_50%/0.14)] sm:p-5">
            <SwipePicker
              key={pickerSessionKey}
              options={pickerPoolOptions}
              loading={pickerPoolLoading}
              onWinner={commitPoolWinner}
              onRefreshPool={() => void fetchPickerPool()}
            />
          </div>
        </section>
      )}

        </div>
      </div>

      {portalReady && winOpen && dialogWinner
        ? createPortal(
            <div className="pointer-events-none fixed inset-0 z-[205]" aria-hidden>
              <PickerCelebration scale={1.18} />
            </div>,
            document.body
          )
        : null}

      <Dialog open={winOpen} onOpenChange={setWinOpen}>
        <DialogContent className="z-[210] max-h-[min(92vh,900px)] w-[min(calc(100vw-1.5rem),42rem)] max-w-none gap-0 overflow-hidden border-2 border-amber-400/80 bg-card/98 p-0 shadow-[0_25px_55px_-12px_rgba(0,0,0,0.45),0_0_0_2px_rgba(251,191,36,0.55),0_0_52px_rgba(251,191,36,0.32),0_0_96px_rgba(250,204,21,0.14)] backdrop-blur-xl sm:rounded-2xl dark:border-amber-400/65 dark:shadow-[0_25px_55px_-12px_rgba(0,0,0,0.55),0_0_0_2px_rgba(252,211,77,0.45),0_0_56px_rgba(251,191,36,0.28),0_0_100px_rgba(250,204,21,0.12)]">
          {dialogWinner ? (
            <div className="relative max-h-[min(92vh,900px)] overflow-y-auto p-6 sm:p-10">
              <div className="relative z-10 flex flex-col gap-6">
              <DialogHeader className="sr-only">
                <DialogTitle>{dialogWinner.entry.game.name}</DialogTitle>
                <DialogDescription>
                  {mode === "cards"
                    ? u.dialogCardPick
                    : mode === "case"
                      ? u.dialogReelPick
                      : u.dialogYourPick}{" "}
                  {dialogWinner.entry.game.name}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                <div className="relative h-56 w-40 shrink-0 overflow-hidden rounded-xl border-2 border-amber-400/45 shadow-[0_0_24px_rgba(251,191,36,0.22)] sm:h-64 sm:w-44">
                  {dialogWinner.entry.game.coverUrl ? (
                    <Image
                      src={dialogWinner.entry.game.coverUrl}
                      alt={dialogWinner.entry.game.name}
                      fill
                      className="object-cover"
                      sizes="176px"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-muted p-3 text-center text-sm">
                      {dialogWinner.entry.game.name}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
                  <p className="text-2xl font-bold leading-tight sm:text-3xl">{dialogWinner.entry.game.name}</p>
                  <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                    <span
                      className="rounded-full px-2.5 py-1 text-xs font-medium text-white"
                      style={{
                        backgroundColor:
                          PLATFORM_META[dialogWinner.entry.platform as Platform]?.color ?? "#888",
                      }}
                    >
                      {PLATFORM_META[dialogWinner.entry.platform as Platform]?.label}
                    </span>
                    {dialogWinner.entry.game.genres.slice(0, 3).map((g) => (
                      <Badge key={g} variant="secondary" className="text-xs">
                        {g}
                      </Badge>
                    ))}
                  </div>
                  {winnerDescriptionBlurb ? (
                    <p className="max-w-prose text-pretty text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                      {winnerDescriptionBlurb}
                    </p>
                  ) : (
                    <p className="text-sm italic text-muted-foreground">{u.noDescription}</p>
                  )}
                  {dialogWinner.entry.playtimeMinutes > 0 ? (
                    <p className="text-xs text-muted-foreground/85">
                      {formatPlaytime(dialogWinner.entry.playtimeMinutes)} {u.dialogPlayedInLibrary}
                    </p>
                  ) : null}
                </div>
              </div>

              <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end sm:gap-3">
                <Button
                  variant="outline"
                  onClick={() => setWinOpen(false)}
                  className={cn("w-full sm:w-auto", PICKER_BTN_HOVER_TRANSITION)}
                >
                  {u.dialogClose}
                </Button>
                <Link href={`/library/${dialogWinner.entry.game.id}`} className="w-full sm:w-auto">
                  <Button className={cn("w-full min-w-[10rem]", PICKER_BTN_HOVER_TRANSITION)}>
                    {u.dialogViewLibrary}
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  className={cn("w-full gap-2 sm:w-auto", PICKER_BTN_HOVER_TRANSITION)}
                  onClick={openAnother}
                >
                  <RefreshCw className="h-4 w-4" />
                  {mode === "cards" ? u.dealAgain : isPoolMode(mode) ? u.playAgain : u.openAnother}
                </Button>
              </DialogFooter>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
    </GotdUiProvider>
  );
}
