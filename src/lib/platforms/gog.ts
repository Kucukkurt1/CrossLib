import { db } from "@/server/db";
import { encryptOrNull, decryptOrNull } from "@/lib/crypto";
import { syncRawGames } from "@/lib/sync";
import type { PlatformAccount } from "@prisma/client";
import type { ConnectInput, PlatformAdapter, RawLibraryGame, SyncResult } from "./types";
import { normalizeGogAuthCodeInput } from "./gog-auth-code-parse";

// GOG unofficial endpoints — kırılabilir, hata toleranslı

const GOG_AUTH = "https://auth.gog.com";
const GOG_EMBED = "https://embed.gog.com";

interface GogTokenResponse {
  access_token: string;
  refresh_token: string;
  user_id: string;
  expires_in: number;
}

interface GogProduct {
  id: number;
  title: string;
  image: string;
}

interface GogProductsResponse {
  products?: GogProduct[];
  page?: number;
  totalPages?: number;
}

/** https://embed.gog.com/userData.json — embed session; includes public `username`. */
interface GogUserData {
  username?: string;
  userId?: string;
}

async function exchangeCode(code: string): Promise<GogTokenResponse> {
  const params = new URLSearchParams({
    client_id: "46899977096215655",
    client_secret: "9d85c43b1482497dbbce61f6e4aa173a433796eeae2ca8c5f6129f2dc4de46d9",
    grant_type: "authorization_code",
    code,
    redirect_uri: "https://embed.gog.com/on_login_success?origin=client",
  });

  const res = await fetch(`${GOG_AUTH}/token?${params.toString()}`);
  if (!res.ok) throw new Error(`GOG token exchange failed: ${res.status}`);
  return res.json() as Promise<GogTokenResponse>;
}

async function refreshToken(token: string): Promise<GogTokenResponse> {
  const params = new URLSearchParams({
    client_id: "46899977096215655",
    client_secret: "9d85c43b1482497dbbce61f6e4aa173a433796eeae2ca8c5f6129f2dc4de46d9",
    grant_type: "refresh_token",
    refresh_token: token,
  });

  const res = await fetch(`${GOG_AUTH}/token?${params.toString()}`);
  if (!res.ok) throw new Error(`GOG refresh token failed: ${res.status}`);
  return res.json() as Promise<GogTokenResponse>;
}

async function fetchAllProducts(accessToken: string): Promise<GogProduct[]> {
  const products: GogProduct[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= 50) {
    const res = await fetch(
      `${GOG_EMBED}/account/getFilteredProducts?mediaType=1&page=${page}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) throw new Error(`GOG getFilteredProducts failed: ${res.status}`);
    const data = (await res.json()) as GogProductsResponse;
    products.push(...(data.products ?? []));
    totalPages = data.totalPages ?? 1;
    page++;
  }

  return products;
}

async function fetchGogUsername(accessToken: string): Promise<string | null> {
  const res = await fetch(`${GOG_EMBED}/userData.json`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as GogUserData;
  const name = data.username?.trim();
  return name || null;
}

export const GogAdapter: PlatformAdapter = {
  async connect(input: ConnectInput): Promise<PlatformAccount> {
    const { userId, data } = input;
    const code = normalizeGogAuthCodeInput(data.authCode?.trim() ?? "");
    if (!code) throw new Error("GOG auth code is required.");

    const tokens = await exchangeCode(code);
    const username = await fetchGogUsername(tokens.access_token);
    const displayName = username ?? "GOG";

    return db.platformAccount.upsert({
      where: {
        userId_platform_externalId: { userId, platform: "GOG", externalId: tokens.user_id },
      },
      update: {
        accessToken: encryptOrNull(tokens.access_token),
        refreshToken: encryptOrNull(tokens.refresh_token),
        displayName,
        syncStatus: "IDLE",
      },
      create: {
        userId,
        platform: "GOG",
        externalId: tokens.user_id,
        displayName,
        accessToken: encryptOrNull(tokens.access_token),
        refreshToken: encryptOrNull(tokens.refresh_token),
        syncStatus: "IDLE",
      },
    });
  },

  async syncLibrary(account: PlatformAccount): Promise<SyncResult> {
    await db.platformAccount.update({ where: { id: account.id }, data: { syncStatus: "SYNCING" } });

    let accessToken = decryptOrNull(account.accessToken);
    const storedRefreshToken = decryptOrNull(account.refreshToken);

    if (!accessToken && storedRefreshToken) {
      try {
        const tokens = await refreshToken(storedRefreshToken);
        accessToken = tokens.access_token;
        await db.platformAccount.update({
          where: { id: account.id },
          data: {
            accessToken: encryptOrNull(tokens.access_token),
            refreshToken: encryptOrNull(tokens.refresh_token),
          },
        });
      } catch {
        throw new Error("GOG session expired. Please reconnect your account.");
      }
    }

    if (!accessToken) throw new Error("GOG access token missing. Please reconnect.");

    const username = await fetchGogUsername(accessToken);
    if (username) {
      await db.platformAccount.update({
        where: { id: account.id },
        data: { displayName: username },
      });
    }

    const products = await fetchAllProducts(accessToken);

    const rawGames: RawLibraryGame[] = products.map((p) => ({
      platformGameId: String(p.id),
      name: p.title,
      playtimeMinutes: 0,
    }));

    return syncRawGames(account, rawGames);
  },

  async refreshAuth(account: PlatformAccount): Promise<void> {
    const storedRefreshToken = decryptOrNull(account.refreshToken);
    if (!storedRefreshToken) throw new Error("No GOG refresh token available.");
    const tokens = await refreshToken(storedRefreshToken);
    await db.platformAccount.update({
      where: { id: account.id },
      data: {
        accessToken: encryptOrNull(tokens.access_token),
        refreshToken: encryptOrNull(tokens.refresh_token),
      },
    });
  },
};
