import { db } from "@/server/db";
import type { Game } from "@prisma/client";
import { mergeGameStubIntoCanonical } from "@/lib/game-merge";

interface TwitchTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

interface IgdbGameRaw {
  id: number;
  name: string;
  slug: string;
  cover?: { url: string };
  summary?: string;
  storyline?: string;
  first_release_date?: number;
  rating?: number;
  game_modes?: { name: string }[];
  genres?: { name: string }[];
  themes?: { name: string }[];
  platforms?: { name: string }[];
  screenshots?: { url: string }[];
  involved_companies?: { company: { name: string }; developer: boolean; publisher: boolean }[];
  time_to_beat?: { hastily?: number; normally?: number; completely?: number };
}

interface IgdbExternalGameRaw {
  game?: number;
  uid?: string;
  url?: string;
}

type IgdbGameData = Omit<Game, "createdAt" | "updatedAt" | "pcRequirements">;

// ─── Twitch token cache (in-process) ─────────────────────────────────────────

let cachedToken: string | null = null;
let tokenExpiry = 0;

async function getTwitchToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET env variables missing");
  }

  const url = new URL("https://id.twitch.tv/oauth2/token");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("client_secret", clientSecret);
  url.searchParams.set("grant_type", "client_credentials");

  const res = await fetch(url.toString(), { method: "POST", next: { revalidate: 0 } });
  if (!res.ok) throw new Error(`Twitch token request failed: ${res.status}`);

  const data = (await res.json()) as TwitchTokenResponse;
  cachedToken = data.access_token;
  // Refresh 5 minutes before real expiry
  tokenExpiry = Date.now() + (data.expires_in - 300) * 1000;
  return cachedToken;
}

// ─── Rate-limit token bucket (4 req/s for IGDB) ──────────────────────────────

const queue: Array<() => void> = [];
let lastCall = 0;
const MIN_INTERVAL = 75; // ~13 req/s (IGDB allows 800/min)

function throttledFetch(url: string, init: RequestInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const now = Date.now();
      const wait = Math.max(0, lastCall + MIN_INTERVAL - now);
      lastCall = now + wait;
      setTimeout(async () => {
        try {
          const res = await fetch(url, init);
          resolve(res);
        } catch (e) {
          reject(e);
        }
        if (queue.length > 0) {
          const next = queue.shift();
          next?.();
        }
      }, wait);
    };
    queue.push(attempt);
    if (queue.length === 1) {
      const first = queue.shift();
      first?.();
    }
  });
}

// ─── Core IGDB query helper ───────────────────────────────────────────────────

async function igdbQuery<T>(endpoint: string, body: string): Promise<T[]> {
  const token = await getTwitchToken();
  const clientId = process.env.TWITCH_CLIENT_ID!;

  const res = await throttledFetch(`https://api.igdb.com/v4/${endpoint}`, {
    method: "POST",
    headers: {
      "Client-ID": clientId,
      Authorization: `Bearer ${token}`,
      "Content-Type": "text/plain",
    },
    body,
    next: { revalidate: 0 },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`IGDB ${endpoint} error ${res.status}: ${text}`);
  }
  return res.json() as Promise<T[]>;
}

// ─── Field list used in every game query ─────────────────────────────────────

const GAME_FIELDS = `
  fields id, name, slug, cover.url, summary, storyline, first_release_date,
         rating, game_modes.name, genres.name, themes.name, platforms.name,
         screenshots.url, involved_companies.company.name,
         involved_companies.developer, involved_companies.publisher;
`.trim();

// ─── Transform raw IGDB game to Prisma-ready Game object ─────────────────────

function transformGame(raw: IgdbGameRaw): IgdbGameData {
  const developers = (raw.involved_companies ?? [])
    .filter((ic) => ic.developer)
    .map((ic) => ic.company.name);
  const publishers = (raw.involved_companies ?? [])
    .filter((ic) => ic.publisher)
    .map((ic) => ic.company.name);

  // Prefer "normally" then "hastily" for main story; "completely" for completionist
  const avgMainStoryMinutes = raw.time_to_beat?.normally
    ? Math.round(raw.time_to_beat.normally / 60)
    : raw.time_to_beat?.hastily
    ? Math.round(raw.time_to_beat.hastily / 60)
    : null;

  const avgCompletionistMinutes = raw.time_to_beat?.completely
    ? Math.round(raw.time_to_beat.completely / 60)
    : null;

  return {
    id: `igdb-${raw.id}`,
    igdbId: raw.id,
    name: raw.name,
    slug: raw.slug,
    coverUrl: raw.cover?.url
      ? `https:${raw.cover.url.replace("t_thumb", "t_cover_big")}`
      : null,
    summary: raw.summary ?? null,
    storyline: raw.storyline ?? null,
    releaseDate: raw.first_release_date ? new Date(raw.first_release_date * 1000) : null,
    rating: raw.rating ?? null,
    avgMainStoryMinutes,
    avgCompletionistMinutes,
    genres: (raw.genres ?? []).map((g) => g.name),
    themes: (raw.themes ?? []).map((t) => t.name),
    gameModes: (raw.game_modes ?? []).map((m) => m.name),
    platforms: (raw.platforms ?? []).map((p) => p.name),
    screenshots: (raw.screenshots ?? []).map((s) =>
      s.url.startsWith("//") ? `https:${s.url.replace("t_thumb", "t_screenshot_big")}` : s.url.replace("t_thumb", "t_screenshot_big")
    ),
    developers,
    publishers,
  };
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** Search IGDB for games by name — returns up to `limit` results */
export async function searchIgdbGames(query: string, limit = 10): Promise<IgdbGameRaw[]> {
  const clean = query.replace(/"/g, "");

  // Broad search first. IGDB's default category is not always materialized, so
  // category filters can exclude valid games like "Among Trees".
  const results = await igdbQuery<IgdbGameRaw>(
    "games",
    `search "${clean}";
     ${GAME_FIELDS}
     limit ${limit};`
  );
  if (results.length > 0) return results;

  // Last-resort: expand short year abbreviations like "FM 26" → "FM 2026"
  const expanded = clean.replace(/\b(2\d)\b/, "20$1");
  if (expanded !== clean) {
    const byYear = await igdbQuery<IgdbGameRaw>(
      "games",
      `search "${expanded}";
       ${GAME_FIELDS}
       limit ${limit};`
    );
    if (byYear.length > 0) return byYear;
  }

  return [];
}

export const IGDB_CATALOG_SEARCH_LIMIT = 25;

/**
 * Normalizes a title for equality checks (punctuation, articles, case).
 * IGDB search order is not the same as “best title match” — the query
 * "Among Us" can rank "The Wolf Among Us" first; we only accept a row whose
 * title actually matches the catalog name.
 */
function normalizeIgdbTitleForMatch(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[™®©·]/g, "")
    .replace(/[:\u2013\u2014]/g, " ")
    .replace(/[''`]/g, "")
    .replace(/[^a-z0-9\s-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingArticle(s: string): string {
  return s.replace(/^(a|an|the)\s+/i, "").trim();
}

/**
 * Picks the IGDB row whose **name** matches the store/catalog title.
 * Returns null if the search list has no safe match (avoids wrong-game enrichment).
 */
export function pickIgdbNameMatch(localName: string, results: IgdbGameRaw[]): IgdbGameRaw | null {
  if (results.length === 0 || !localName?.trim()) return null;
  const n = normalizeIgdbTitleForMatch(localName);
  if (!n) return null;
  for (const r of results) {
    if (normalizeIgdbTitleForMatch(r.name) === n) return r;
  }
  const nStrip = stripLeadingArticle(n);
  for (const r of results) {
    if (stripLeadingArticle(normalizeIgdbTitleForMatch(r.name)) === nStrip) return r;
  }
  return null;
}

/**
 * Name match first; then **slug prefix** (e.g. store slug `among-us-epic-…` → IGDB `among-us`).
 */
export function pickIgdbSearchMatch(
  local: { name: string; slug?: string | null },
  results: IgdbGameRaw[]
): IgdbGameRaw | null {
  const byName = pickIgdbNameMatch(local.name, results);
  if (byName) return byName;
  const slug = local.slug?.trim();
  if (!slug || results.length === 0) return null;
  const low = slug.toLowerCase();
  for (const r of results) {
    if (!r.slug || r.slug.length < 2) continue;
    const rs = r.slug.toLowerCase();
    if (low === rs || low.startsWith(`${rs}-`)) return r;
  }
  return null;
}

/** Fetch a single IGDB game by its numeric id */
export async function fetchIgdbGame(igdbId: number): Promise<IgdbGameRaw | null> {
  const results = await igdbQuery<IgdbGameRaw>(
    "games",
    `${GAME_FIELDS}
     where id = ${igdbId};
     limit 1;`
  );
  return results[0] ?? null;
}

export async function fetchIgdbGameBySteamAppId(appId: string): Promise<IgdbGameRaw | null> {
  const matches = await igdbQuery<IgdbExternalGameRaw>(
    "external_games",
    `fields game, uid, url;
     where uid = "${appId}";
     limit 10;`
  );
  const steamMatch = matches.find((match) => match.url?.includes("store.steampowered.com/app/")) ?? matches[0];
  if (!steamMatch?.game) return null;
  return fetchIgdbGame(steamMatch.game);
}

/** Fetch multiple IGDB games by their numeric ids */
export async function fetchIgdbGames(igdbIds: number[]): Promise<IgdbGameRaw[]> {
  if (igdbIds.length === 0) return [];
  return igdbQuery<IgdbGameRaw>(
    "games",
    `${GAME_FIELDS}
     where id = (${igdbIds.join(",")});
     limit ${igdbIds.length};`
  );
}

/**
 * Upsert a game into the database from IGDB data.
 * Returns the persisted Game record.
 */
export async function upsertGameFromIgdb(igdbId: number): Promise<Game | null> {
  const raw = await fetchIgdbGame(igdbId);
  if (!raw) return null;
  return upsertGameFromRaw(raw);
}

export async function upsertGameFromRaw(raw: IgdbGameRaw): Promise<Game> {
  const data = transformGame(raw);
  const { id, ...rest } = data;
  return db.game.upsert({
    where: { igdbId: raw.id },
    update: rest,
    create: data,
  });
}

export async function enrichExistingGameFromRaw(
  gameId: string,
  raw: IgdbGameRaw,
  currentCoverUrl?: string | null
): Promise<Game> {
  const data = transformGame(raw);
  const existingIgdbGame = await db.game.findUnique({
    where: { igdbId: raw.id },
    select: { id: true, coverUrl: true },
  });

  if (existingIgdbGame && existingIgdbGame.id !== gameId) {
    await mergeGameStubIntoCanonical(gameId, existingIgdbGame.id);
    return db.game.update({
      where: { id: existingIgdbGame.id },
      data: {
        igdbId: raw.id,
        name: data.name,
        coverUrl: data.coverUrl ?? existingIgdbGame.coverUrl ?? currentCoverUrl ?? null,
        summary: data.summary,
        storyline: data.storyline,
        releaseDate: data.releaseDate,
        rating: data.rating,
        avgMainStoryMinutes: data.avgMainStoryMinutes,
        avgCompletionistMinutes: data.avgCompletionistMinutes,
        genres: data.genres,
        themes: data.themes,
        gameModes: data.gameModes,
        platforms: data.platforms,
        screenshots: data.screenshots,
        developers: data.developers,
        publishers: data.publishers,
      },
    });
  }

  return db.game.update({
    where: { id: gameId },
    data: {
      igdbId: raw.id,
      name: data.name,
      coverUrl: data.coverUrl ?? currentCoverUrl ?? null,
      summary: data.summary,
      storyline: data.storyline,
      releaseDate: data.releaseDate,
      rating: data.rating,
      avgMainStoryMinutes: data.avgMainStoryMinutes,
      avgCompletionistMinutes: data.avgCompletionistMinutes,
      genres: data.genres,
      themes: data.themes,
      gameModes: data.gameModes,
      platforms: data.platforms,
      screenshots: data.screenshots,
      developers: data.developers,
      publishers: data.publishers,
    },
  });
}

/**
 * Search IGDB and upsert all results, returning the persisted Game records.
 */
export async function searchAndUpsertGames(query: string, limit = 10): Promise<Game[]> {
  const raws = await searchIgdbGames(query, limit);
  return Promise.all(raws.map(upsertGameFromRaw));
}

export type { IgdbGameRaw };
