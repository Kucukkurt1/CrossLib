import type { Platform } from "@prisma/client";
import type { PlatformAdapter } from "./types";
import { SteamAdapter } from "./steam";
import { GogAdapter } from "./gog";
import { EpicAdapter } from "./epic";

/** Exported for sync route: platforms with no adapter use local-only “sync” (link + OK). */
export const PLATFORM_ADAPTERS: Partial<Record<Platform, PlatformAdapter>> = {
  STEAM: SteamAdapter,
  GOG: GogAdapter,
  EPIC: EpicAdapter,
  // PSN / XBOX / MICROSOFT_STORE / AMAZON / EA / UBISOFT / OTHER — manual only, no adapter
};

export function getAdapter(platform: Platform): PlatformAdapter {
  const adapter = PLATFORM_ADAPTERS[platform];
  if (!adapter) throw new Error(`No adapter for platform: ${platform}`);
  return adapter;
}

// Human-readable platform metadata
export const PLATFORM_META: Record<
  Platform,
  { label: string; color: string; loginUrl?: string; connectType: "id" | "authcode" | "oauth" | "manual" }
> = {
  STEAM: { label: "Steam", color: "#5EB4FF", connectType: "id" },
  XBOX: { label: "Xbox", color: "#107C10", connectType: "manual" },
  GOG: {
    label: "GOG",
    color: "#86328A",
    connectType: "authcode",
    loginUrl: "https://auth.gog.com/auth?client_id=46899977096215655&redirect_uri=https%3A%2F%2Fembed.gog.com%2Fon_login_success%3Forigin%3Dclient&response_type=code&layout=client2",
  },
  EPIC: {
    label: "Epic Games",
    // Brand blue for Connect / dashboard; library list + grid swatch uses `libraryGameCardPlatformSwatchColor`.
    color: "#3B6CFF",
    connectType: "authcode",
    loginUrl: "https://www.epicgames.com/id/api/redirect?clientId=34a02cf8f4414e29b15921876da36f9a&responseType=code",
  },
  PSN: { label: "PlayStation", color: "#003087", connectType: "manual" },
  MICROSOFT_STORE: {
    label: "Microsoft Store",
    color: "#7FBA00",
    connectType: "manual",
  },
  AMAZON: { label: "Amazon Games", color: "#FF9900", connectType: "manual" },
  EA: { label: "EA App", color: "#FF4747", connectType: "manual" },
  UBISOFT: { label: "Ubisoft Connect", color: "#0070d9", connectType: "manual" },
  OTHER: { label: "Other", color: "#888888", connectType: "manual" },
};

/**
 * Connected-platform cards on the dashboard: Steam → Epic → GOG → Microsoft Store, then consoles/third-party launchers, Other last.
 */
export const DASHBOARD_CONNECTED_PLATFORM_ORDER: readonly Platform[] = [
  "STEAM",
  "EPIC",
  "GOG",
  "MICROSOFT_STORE",
  "XBOX",
  "PSN",
  "AMAZON",
  "EA",
  "UBISOFT",
  "OTHER",
] as const;

const DASHBOARD_PLATFORM_ORDER_RANK = new Map<Platform, number>(
  DASHBOARD_CONNECTED_PLATFORM_ORDER.map((p, i) => [p, i])
);

export function comparePlatformsDashboardOrder(a: Platform, b: Platform): number {
  const ra = DASHBOARD_PLATFORM_ORDER_RANK.get(a) ?? 999;
  const rb = DASHBOARD_PLATFORM_ORDER_RANK.get(b) ?? 999;
  return ra === rb ? a.localeCompare(b) : ra - rb;
}

/** Dot / pill on library game cards — Epic’s brand blue is loud on covers; use a near-black gray there only. */
export function libraryGameCardPlatformSwatchColor(platform: Platform): string {
  if (platform === "EPIC") return "#2a2a2d";
  return PLATFORM_META[platform].color;
}

/** No remote store catalog — games are added in Library or via Settings → CSV; dashboard sync only ties rows locally. */
export function isManualLibraryPlatform(platform: Platform): boolean {
  return PLATFORM_META[platform].connectType === "manual";
}

/** Default stats scope: Steam reports playtime reliably; Epic does not surface it here; GOG varies — user overrides in Settings. */
export const DEFAULT_STATS_PLAYTIME_PLATFORMS: Platform[] = ["STEAM"];

export function resolveStatsPlaytimePlatforms(stored: string[] | null | undefined): Platform[] {
  const keys = new Set(Object.keys(PLATFORM_META) as Platform[]);
  const filtered = (stored ?? []).filter((p): p is Platform => keys.has(p as Platform));
  return filtered.length > 0 ? filtered : DEFAULT_STATS_PLAYTIME_PLATFORMS;
}

export type { PlatformAdapter };
export type { ConnectInput, SyncResult, RawLibraryGame } from "./types";
