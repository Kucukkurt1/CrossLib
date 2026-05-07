import { db } from "@/server/db";
import type { Platform } from "@prisma/client";

export interface RecommendFilters {
  userId: string;
  genres?: string[];
  gameModes?: string[];
  /** IGDB `themes.name` — same as library filter. */
  themes?: string[];
  platform?: Platform;
  onlyUnplayed?: boolean;
  onlyStarted?: boolean;
  maxPlaytimeHours?: number;
  count?: number;
  /** Case reel: cap unique titles used for weighted pick + strip (clamped 4–80 on API). */
  caseReelPoolSize?: number;
  /**
   * When false, zero-playtime library rows are excluded from the picker pool (settings).
   * Ignored when `onlyUnplayed` is true (that filter requires unplayed games).
   */
  includeNeverPlayed?: boolean;
}

export interface RecommendResult {
  entry: {
    id: string;
    playtimeMinutes: number;
    lastPlayedAt: Date | null;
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

export async function recommend(
  filters: RecommendFilters & { findManyTake?: number }
): Promise<RecommendResult[]> {
  const {
    userId,
    genres,
    gameModes,
    themes,
    platform,
    onlyUnplayed,
    onlyStarted,
    maxPlaytimeHours,
    count = 5,
    findManyTake = 500,
    includeNeverPlayed = true,
  } = filters;

  const excludeNeverPlayed = includeNeverPlayed === false;

  const entries = await db.libraryEntry.findMany({
    where: {
      userId,
      hidden: false,
      ...(platform ? { platform } : {}),
      ...(onlyUnplayed ? { playtimeMinutes: 0 } : {}),
      ...(excludeNeverPlayed && !onlyUnplayed ? { playtimeMinutes: { gt: 0 } } : {}),
      ...(onlyStarted ? { playtimeMinutes: { gt: 0 } } : {}),
      ...(maxPlaytimeHours !== undefined
        ? { playtimeMinutes: { lte: maxPlaytimeHours * 60 } }
        : {}),
      game: {
        ...(genres && genres.length > 0 ? { genres: { hasSome: genres } } : {}),
        ...(gameModes && gameModes.length > 0 ? { gameModes: { hasSome: gameModes } } : {}),
        ...(themes && themes.length > 0 ? { themes: { hasSome: themes } } : {}),
      },
    },
    include: {
      game: {
        select: {
          id: true,
          name: true,
          slug: true,
          coverUrl: true,
          summary: true,
          storyline: true,
          genres: true,
          themes: true,
          gameModes: true,
          avgMainStoryMinutes: true,
          rating: true,
        },
      },
    },
    take: findManyTake,
  });

  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

  const scored: RecommendResult[] = entries.map((entry) => {
    let score = 50;

    if (entry.playtimeMinutes === 0) score += 30;
    else if (entry.playtimeMinutes < 60) score += 15;
    if (entry.lastPlayedAt && now - entry.lastPlayedAt.getTime() < thirtyDaysMs) score -= 20;
    if (entry.game.rating) score += (entry.game.rating / 100) * 20;
    score += Math.random() * 15;

    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, count);
}

/** Pick one game at random from filtered results, weighted by score */
export async function randomPick(filters: RecommendFilters): Promise<RecommendResult | null> {
  const results = await recommend({ ...filters, count: 50 });
  if (results.length === 0) return null;

  const totalWeight = results.reduce((s, r) => s + r.score, 0);
  let rand = Math.random() * totalWeight;
  for (const r of results) {
    rand -= r.score;
    if (rand <= 0) return r;
  }
  return results[0];
}

/** Horizontal case-opening reel: length slots, winner lands at `landingIndex` (0-based). */
const CASE_STRIP_LENGTH = 60;
const CASE_LANDING_INDEX = 48;
/** No same `game.id` within this many consecutive strip slots (matches ~5 visible tiles). */
const CASE_REEL_NEAR_WINDOW = 5;

/** One library row per game (same title on Steam + GOG → single tile). */
function dedupeResultsByGameId(results: RecommendResult[]): RecommendResult[] {
  const byGame = new Map<string, RecommendResult>();
  for (const r of results) {
    const gid = r.entry.game.id;
    const prev = byGame.get(gid);
    if (!prev || r.score > prev.score) byGame.set(gid, r);
  }
  return Array.from(byGame.values());
}

function shuffleInPlace<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
}

function conflictingGameIdsNear(
  strip: (RecommendResult | null)[],
  index: number,
  window: number
): Set<string> {
  const avoid = new Set<string>();
  const lo = Math.max(0, index - (window - 1));
  const hi = Math.min(strip.length - 1, index + (window - 1));
  for (let j = lo; j <= hi; j++) {
    if (j === index) continue;
    const c = strip[j];
    if (c) avoid.add(c.entry.game.id);
  }
  return avoid;
}

function pickFromPoolAvoiding(
  working: RecommendResult[],
  avoid: Set<string>,
  neighborId: string | null
): RecommendResult {
  if (working.length === 0) {
    throw new Error("pickFromPoolAvoiding: empty working pool");
  }
  let choices = working.filter((r) => !avoid.has(r.entry.game.id));
  if (choices.length === 0 && neighborId) {
    choices = working.filter((r) => r.entry.game.id !== neighborId);
  }
  if (choices.length === 0) choices = working;
  return choices[Math.floor(Math.random() * choices.length)]!;
}

/**
 * `length` reel slots with `winner` at `landingIndex`. Uses distinct non-winner titles when possible;
 * when the library is smaller than the reel, repeats from the pool (same rule as `pickUniquePool`).
 */
function buildUniqueCaseStrip(
  uniquePool: RecommendResult[],
  winner: RecommendResult,
  length: number,
  landingIndex: number
): RecommendResult[] {
  const winGid = winner.entry.game.id;
  const others = uniquePool.filter((r) => r.entry.game.id !== winGid);
  /** When the library is a single title, `others` is empty — still fill the reel by reusing the winner. */
  const fillerSource = others.length > 0 ? others : [winner];
  shuffleInPlace(others.length > 0 ? others : fillerSource);
  const need = length - 1;

  if (others.length < need) {
    const strip: (RecommendResult | null)[] = Array(length).fill(null);
    strip[landingIndex] = winner;
    const W = CASE_REEL_NEAR_WINDOW;
    for (let i = landingIndex - 1; i >= 0; i--) {
      const avoid = conflictingGameIdsNear(strip, i, W);
      const neighbor = strip[i + 1];
      strip[i] = pickFromPoolAvoiding(fillerSource, avoid, neighbor?.entry.game.id ?? null);
    }
    for (let i = landingIndex + 1; i < length; i++) {
      const avoid = conflictingGameIdsNear(strip, i, W);
      const neighbor = strip[i - 1];
      strip[i] = pickFromPoolAvoiding(fillerSource, avoid, neighbor?.entry.game.id ?? null);
    }
    return strip as RecommendResult[];
  }

  const fillerList = others.length > 0 ? others : fillerSource;
  const fillers = fillerList.slice(0, need);
  const strip: RecommendResult[] = [];
  let f = 0;
  for (let i = 0; i < length; i++) {
    if (i === landingIndex) strip.push(winner);
    else strip.push(fillers[f++] ?? winner);
  }
  return strip;
}

const REEL_POOL_COUNT = 800;
const REEL_FIND_MANY_TAKE = 1600;

function clampCaseReelPoolSize(n: number | undefined): number | undefined {
  if (n == null || !Number.isFinite(n)) return undefined;
  return Math.min(80, Math.max(4, Math.floor(n)));
}

function applyCaseReelCap(pool: RecommendResult[], cap: number | undefined): RecommendResult[] {
  if (cap == null) return pool;
  return pool.slice(0, Math.min(cap, pool.length));
}

/** Idle reel: 60 distinct games (shuffled), then shown as preview strip. */
export async function idleReelStrip(filters: RecommendFilters): Promise<RecommendResult[] | null> {
  const raw = await recommend({
    ...filters,
    count: REEL_POOL_COUNT,
    findManyTake: REEL_FIND_MANY_TAKE,
  });
  if (raw.length === 0) return null;
  const unique = dedupeResultsByGameId(raw);
  if (unique.length === 0) return null;
  shuffleInPlace(unique);
  const working = applyCaseReelCap(unique, clampCaseReelPoolSize(filters.caseReelPoolSize));
  if (working.length >= CASE_STRIP_LENGTH) {
    return working.slice(0, CASE_STRIP_LENGTH);
  }
  const strip: RecommendResult[] = [];
  const W = CASE_REEL_NEAR_WINDOW;
  for (let i = 0; i < CASE_STRIP_LENGTH; i++) {
    const avoid = new Set<string>();
    const start = Math.max(0, strip.length - (W - 1));
    for (let j = start; j < strip.length; j++) {
      avoid.add(strip[j]!.entry.game.id);
    }
    let choices = working.filter((r) => !avoid.has(r.entry.game.id));
    if (choices.length === 0) {
      const last = strip[strip.length - 1];
      choices = working.filter((r) => !last || r.entry.game.id !== last.entry.game.id);
    }
    if (choices.length === 0) choices = working;
    strip.push(choices[Math.floor(Math.random() * choices.length)]!);
  }
  return strip;
}

/** Weighted random pick plus decoy strip for CS-style reel UI. */
export async function randomPickWithCaseStrip(filters: RecommendFilters): Promise<{
  result: RecommendResult;
  strip: RecommendResult[];
  landingIndex: number;
} | null> {
  let raw = await recommend({
    ...filters,
    count: REEL_POOL_COUNT,
    findManyTake: REEL_FIND_MANY_TAKE,
  });
  let uniquePool = dedupeResultsByGameId(raw);
  if (uniquePool.length === 0) return null;

  if (uniquePool.length < CASE_STRIP_LENGTH) {
    raw = await recommend({
      ...filters,
      count: Math.min(REEL_POOL_COUNT * 2, 2000),
      findManyTake: 2500,
    });
    uniquePool = dedupeResultsByGameId(raw);
    if (uniquePool.length === 0) return null;
  }

  shuffleInPlace(uniquePool);
  uniquePool = applyCaseReelCap(uniquePool, clampCaseReelPoolSize(filters.caseReelPoolSize));
  if (uniquePool.length === 0) return null;

  const totalWeight = uniquePool.reduce((s, r) => s + r.score, 0);
  let rand = Math.random() * totalWeight;
  let winner = uniquePool[0]!;
  for (const r of uniquePool) {
    rand -= r.score;
    if (rand <= 0) {
      winner = r;
      break;
    }
  }

  const strip = buildUniqueCaseStrip(uniquePool, winner, CASE_STRIP_LENGTH, CASE_LANDING_INDEX);
  return { result: winner, strip, landingIndex: CASE_LANDING_INDEX };
}

const PICK_CARD_TABLE_COUNT = 10;

/** Up to ten unique titles from the filtered pool (shuffled). */
export async function recommendPickSix(filters: RecommendFilters): Promise<RecommendResult[]> {
  const pool = await recommend({ ...filters, count: 120 });
  if (pool.length === 0) return [];
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const seen = new Set<string>();
  const out: RecommendResult[] = [];
  for (const r of shuffled) {
    const gid = r.entry.game.id;
    if (seen.has(gid)) continue;
    seen.add(gid);
    out.push(r);
    if (out.length >= PICK_CARD_TABLE_COUNT) break;
  }
  return out;
}

const DEFAULT_POOL_FIND_MANY = 1200;
const DEFAULT_POOL_RECOMMEND_COUNT = 500;

/**
 * Shuffled pool up to `target` rows. If there are at least `target` unique games (by `game.id`), returns
 * that many unique rows — no duplicates. If the library is smaller, pads by sampling existing titles so
 * the pool reaches `target` (duplicates only as filler).
 */
export async function pickUniquePool(
  filters: RecommendFilters,
  opts: { target: number; findManyTake?: number; recommendCount?: number }
): Promise<RecommendResult[]> {
  const {
    target,
    findManyTake = DEFAULT_POOL_FIND_MANY,
    recommendCount = DEFAULT_POOL_RECOMMEND_COUNT,
  } = opts;

  let raw = await recommend({ ...filters, count: recommendCount, findManyTake });
  let unique = dedupeResultsByGameId(raw);
  shuffleInPlace(unique);

  if (unique.length >= target) {
    return unique.slice(0, target);
  }

  raw = await recommend({
    ...filters,
    count: Math.min(recommendCount * 2, 2000),
    findManyTake: Math.min(findManyTake + 400, 2500),
  });
  unique = dedupeResultsByGameId(raw);
  shuffleInPlace(unique);

  if (unique.length >= target) {
    return unique.slice(0, target);
  }

  if (unique.length === 0) {
    return [];
  }

  const out: RecommendResult[] = [...unique];
  while (out.length < target) {
    const prev = out[out.length - 1];
    let choices = unique.filter((r) => !prev || r.entry.game.id !== prev.entry.game.id);
    if (choices.length === 0) choices = unique;
    out.push(choices[Math.floor(Math.random() * choices.length)]!);
  }
  return out.slice(0, target);
}

export interface PickerPoolMeta {
  /** `game.id` values treated as “rare” for grid / UX (top ~25% by score in this pool). */
  rareGameIds: string[];
}

/** First genre slug/name bucket for match-3 style grid; stable empty bucket. */
export function pickerPrimaryKind(r: RecommendResult): string {
  const g = r.entry.game.genres[0];
  return g && g.length > 0 ? g : "__none__";
}

function computeRareGameIds(pool: RecommendResult[]): string[] {
  if (pool.length === 0) return [];
  const sorted = [...pool].sort((a, b) => b.score - a.score);
  const cut = Math.max(1, Math.ceil(sorted.length * 0.25));
  return sorted.slice(0, cut).map((r) => r.entry.game.id);
}

export async function recommendPickerPool(
  filters: RecommendFilters,
  poolSize: number
): Promise<{ options: RecommendResult[]; meta: PickerPoolMeta }> {
  const options = await pickUniquePool(filters, { target: poolSize });
  return { options, meta: { rareGameIds: computeRareGameIds(options) } };
}
