import { db } from "@/server/db";
import { syncRawGames } from "@/lib/sync";
import type { PlatformAccount } from "@prisma/client";
import type { ConnectInput, PlatformAdapter, RawLibraryGame, SyncResult } from "./types";

const STEAM_API = "https://api.steampowered.com";

interface SteamOwnedGame {
  appid: number;
  name?: string;
  playtime_forever: number;
  rtime_last_played?: number;
  img_icon_url?: string;
}

async function resolveVanityUrl(vanity: string): Promise<string | null> {
  const key = process.env.STEAM_WEB_API_KEY;
  const url = `${STEAM_API}/ISteamUser/ResolveVanityURL/v1/?key=${key}&vanityurl=${encodeURIComponent(vanity)}`;
  const res = await fetch(url);
  const data = (await res.json()) as { response: { success: number; steamid?: string } };
  if (data.response.success === 1) return data.response.steamid ?? null;
  return null;
}

async function getPlayerSummary(steamId: string): Promise<{ personaname: string; avatarfull: string } | null> {
  const key = process.env.STEAM_WEB_API_KEY;
  const url = `${STEAM_API}/ISteamUser/GetPlayerSummaries/v2/?key=${key}&steamids=${steamId}`;
  const res = await fetch(url);
  const data = (await res.json()) as {
    response: { players: { personaname: string; avatarfull: string }[] };
  };
  return data.response.players[0] ?? null;
}

async function getOwnedGames(steamId: string): Promise<SteamOwnedGame[]> {
  const key = process.env.STEAM_WEB_API_KEY;
  const url =
    `${STEAM_API}/IPlayerService/GetOwnedGames/v1/?key=${key}` +
    `&steamid=${steamId}&include_appinfo=1&include_played_free_games=1`;
  const res = await fetch(url);
  const data = (await res.json()) as { response: { games?: SteamOwnedGame[] } };
  return data.response.games ?? [];
}

function parseSteamInput(raw: string): { type: "id"; steamId: string } | { type: "vanity"; name: string } {
  const s = raw.trim();
  // Full URL: steamcommunity.com/profiles/76561198xxxxxxxxx
  const profileMatch = s.match(/steamcommunity\.com\/profiles\/(\d{17})/);
  if (profileMatch) return { type: "id", steamId: profileMatch[1] };
  // Full URL: steamcommunity.com/id/vanityname
  const vanityMatch = s.match(/steamcommunity\.com\/id\/([^/]+)/);
  if (vanityMatch) return { type: "vanity", name: vanityMatch[1] };
  // Raw 17-digit ID
  if (/^\d{17}$/.test(s)) return { type: "id", steamId: s };
  // Assume vanity name
  return { type: "vanity", name: s };
}

/** Filter out non-game Steam apps (betas, test servers, tools, soundtracks, etc.) */
function isActualGame(name: string): boolean {
  if (!name || name.startsWith("App ")) return false;
  const lower = name.toLowerCase();
  const NON_GAME_SUFFIXES = [
    " - staging branch",
    " - public test",
    " public test",
    " playtest",
    " dedicated server",
    " dedicated server (beta)",
    " server",
    " sdk",
    " soundtrack",
    " ost",
    " - soundtrack",
    " - ost",
    " - beta",
    " open beta",
    " closed beta",
    " beta test",
    " test server",
    " test client",
    " beta",          // catches "Magicka 2: Spell Balance Beta" etc.
    " alpha",
    " demo",
  ];
  for (const suffix of NON_GAME_SUFFIXES) {
    if (lower.endsWith(suffix)) return false;
  }
  // Patterns anywhere in name
  const NON_GAME_PATTERNS = [
    /\bdedicated server\b/i,
    /\bsoundtrack\b/i,
    /\bplaytest\b/i,
    /staging branch/i,
    /public test/i,
    /\bsdk\b/i,
    /migrated to another steam page/i,
    /^steamworks/i,
    /\btools?\b.*edition/i,
  ];
  for (const pattern of NON_GAME_PATTERNS) {
    if (pattern.test(name)) return false;
  }
  return true;
}

function getSteamCoverUrl(appid: string): string {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/library_600x900.jpg`;
}

export const SteamAdapter: PlatformAdapter = {
  async connect(input: ConnectInput): Promise<PlatformAccount> {
    const { userId, data } = input;
    const parsed = parseSteamInput(data.steamId ?? "");

    let steamId: string;
    if (parsed.type === "id") {
      steamId = parsed.steamId;
    } else {
      const resolved = await resolveVanityUrl(parsed.name);
      if (!resolved) throw new Error("Steam profile not found. Check the ID or vanity URL.");
      steamId = resolved;
    }

    const player = await getPlayerSummary(steamId);
    if (!player) throw new Error("Steam profile is private or doesn't exist.");

    return db.platformAccount.upsert({
      where: {
        userId_platform_externalId: {
          userId,
          platform: "STEAM",
          externalId: steamId,
        },
      },
      update: { displayName: player.personaname, syncStatus: "IDLE" },
      create: {
        userId,
        platform: "STEAM",
        externalId: steamId,
        displayName: player.personaname,
        syncStatus: "IDLE",
      },
    });
  },

  async syncLibrary(account: PlatformAccount): Promise<SyncResult> {
    await db.platformAccount.update({
      where: { id: account.id },
      data: { syncStatus: "SYNCING" },
    });

    const steamId = account.externalId!;
    const ownedGames = await getOwnedGames(steamId);

    const filtered = ownedGames.filter((g) => isActualGame(g.name ?? ""));

    const rawGames: RawLibraryGame[] = filtered.map((g) => ({
      platformGameId: String(g.appid),
      name: g.name ?? `App ${g.appid}`,
      playtimeMinutes: g.playtime_forever ?? 0,
      lastPlayedAt: g.rtime_last_played ? new Date(g.rtime_last_played * 1000) : null,
      coverUrl: getSteamCoverUrl(String(g.appid)),
    }));

    return syncRawGames(account, rawGames);
  },
};
