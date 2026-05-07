import { db } from "@/server/db";
import { encryptOrNull, decryptOrNull } from "@/lib/crypto";
import { syncRawGames } from "@/lib/sync";
import { EPIC_CLIENT_ID } from "./epic-launcher-constants";
import type { PlatformAccount } from "@prisma/client";
import type { ConnectInput, PlatformAdapter, RawLibraryGame, SyncResult } from "./types";

// ─────────────────────────────────────────────────────────────────────────────
// Epic Games endpoints
// ─────────────────────────────────────────────────────────────────────────────

const EPIC_LAUNCHER_SECRET = "daafbccc737745039dffe53d94fc76cf";
const EPIC_AUTH_BASE = "https://account-public-service-prod03.ol.epicgames.com";
/** Legendary / Playnite use `use1a.on` — `live.use.epicgames.com` often returns empty or errors. */
const EPIC_LIBRARY_BASE = "https://library-service.live.use1a.on.epicgames.com";
const EPIC_CATALOG_BASE = "https://catalog-public-service-prod06.ol.epicgames.com";

/** Match Epic Games Launcher so library + catalog accept the token (403 otherwise in some regions). */
const EPIC_LAUNCHER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 EpicGamesLauncher/14.6.2-24350103+++Portal+Release-Live";

/** Comma-separated `id=` query; larger chunks = fewer round-trips (keep below ~4k URL length). */
const EPIC_CATALOG_ID_CHUNK = 80;

function epicAuthorizedInit(accessToken: string): RequestInit {
  return {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "User-Agent": EPIC_LAUNCHER_USER_AGENT,
      Accept: "application/json",
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface EpicTokenResponse {
  access_token: string;
  refresh_token: string;
  account_id: string;
  displayName: string;
  expires_in: number;
}

interface EpicLibraryRecord {
  catalogItemId: string;
  namespace: string;
  /** Internal launcher id — Legendary skips rows without this. */
  appName?: string;
  sandboxType?: string;
  /**
   * Storefront product name as set by Epic — e.g. `"Hades"`, `"Absolute Drift"`.
   * Often the only human-readable title we get on entitlements where the bulk
   * catalog API returns nothing (older legacy namespaces like `"min"`).
   */
  sandboxName?: string;
  productId?: string;
  /** Present when `includeMetadata=true` — aligns with launcher manifest `AppCategories` / `TechnicalType`. */
  metadata?: Record<string, unknown> | string;
  title?: string;
  displayName?: string;
  appCategories?: string[];
  technicalType?: string;
}

interface EpicLibraryPage {
  records?: EpicLibraryRecord[];
  responseMetadata?: { nextCursor?: string | null };
}

interface EpicCatalogItemRaw {
  title?: string;
  displayName?: string;
  categories?: { path?: string }[];
  /** False/undefined for storefront-listed games; true for unlisted codename entitlements. */
  unsearchable?: boolean;
  /** Empty array on never-released codename entitlements; populated for shipped games. */
  releaseInfo?: Array<{
    id?: string;
    appId?: string;
    platform?: string[];
    dateAdded?: string;
  }>;
  developer?: string;
  developerDisplayName?: string;
  /** `BASE_GAME`, `DLC`, `OFFER`, etc. */
  itemType?: string;
  /** Long marketing description — empty for codename rows that never reached storefront. */
  description?: string;
  longDescription?: string;
  /** ISO timestamp the catalog item was created. */
  creationDate?: string;
  /** Real Store products always carry one or more storefront images. */
  keyImages?: Array<{ type?: string; url?: string }>;
}

interface CatalogEntry {
  title: string;
  /** Lower-cased category paths from catalog (`games`, `addons/launchable`, ...). */
  paths: string[];
  unsearchable: boolean;
  hasReleaseInfo: boolean;
  hasDescription: boolean;
  hasKeyImages: boolean;
  itemType: string | undefined;
  developer: string | undefined;
  /** Best portrait/landscape cover URL from `keyImages`, used for library cards. */
  coverUrl: string | undefined;
}

// Preferred order for Epic `keyImages.type`. Portrait formats first because the
// library renders 3:4 cards; landscape formats are kept as a fallback. The
// `bulk/items` catalog endpoint we call most often returns `DieselGameBoxTall`
// and `DieselGameBox`; the `OfferImage*` and `DieselStoreFront*` variants
// come back from the storefront-facing endpoint and are kept in the list for
// future-proofing.
const EPIC_COVER_TYPE_PRIORITY = [
  "DieselGameBoxTall",
  "OfferImageTall",
  "DieselStoreFrontTall",
  "Thumbnail",
  "VaultClosed",
  "DieselGameBox",
  "OfferImageWide",
  "DieselStoreFrontWide",
] as const;

function pickEpicCoverUrl(keyImages: EpicCatalogItemRaw["keyImages"]): string | undefined {
  if (!Array.isArray(keyImages) || keyImages.length === 0) return undefined;
  for (const t of EPIC_COVER_TYPE_PRIORITY) {
    const match = keyImages.find((k) => k?.type === t && typeof k.url === "string" && k.url.trim());
    if (match?.url) return match.url.trim();
  }
  // Last-resort: any image we got with a URL.
  const any = keyImages.find((k) => typeof k?.url === "string" && k.url.trim());
  return any?.url?.trim();
}

// ─────────────────────────────────────────────────────────────────────────────
// Token exchange / refresh
// ─────────────────────────────────────────────────────────────────────────────

/** Web OAuth callback supplies redirectUri; JSON paste flow does not — codes are launcher-issued. */
function useCustomEpicOAuthExchange(redirectUri: string | undefined): boolean {
  return Boolean(
    process.env.EPIC_OAUTH_CLIENT_ID?.trim() &&
      process.env.EPIC_OAUTH_CLIENT_SECRET?.trim() &&
      redirectUri?.trim()
  );
}

function epicTokenExchangeCredentials(redirectUri: string | undefined): { id: string; secret: string } {
  if (useCustomEpicOAuthExchange(redirectUri)) {
    return {
      id: process.env.EPIC_OAUTH_CLIENT_ID!.trim(),
      secret: process.env.EPIC_OAUTH_CLIENT_SECRET!.trim(),
    };
  }
  return { id: EPIC_CLIENT_ID, secret: EPIC_LAUNCHER_SECRET };
}

function getEpicTokenSourceFromMetadata(account: PlatformAccount): "launcher" | "custom" {
  const m = account.metadata as { epicTokenSource?: string } | null | undefined;
  return m?.epicTokenSource === "custom" ? "custom" : "launcher";
}

function refreshCredentialsForSource(source: "launcher" | "custom"): { id: string; secret: string } {
  const canCustom =
    source === "custom" &&
    Boolean(process.env.EPIC_OAUTH_CLIENT_ID?.trim() && process.env.EPIC_OAUTH_CLIENT_SECRET?.trim());
  if (canCustom) {
    return {
      id: process.env.EPIC_OAUTH_CLIENT_ID!.trim(),
      secret: process.env.EPIC_OAUTH_CLIENT_SECRET!.trim(),
    };
  }
  return { id: EPIC_CLIENT_ID, secret: EPIC_LAUNCHER_SECRET };
}

async function exchangeCode(
  authCode: string,
  redirectUri: string | undefined
): Promise<EpicTokenResponse> {
  const { id, secret } = epicTokenExchangeCredentials(redirectUri);
  const credentials = Buffer.from(`${id}:${secret}`).toString("base64");
  const body = new URLSearchParams({ grant_type: "authorization_code", code: authCode });
  if (useCustomEpicOAuthExchange(redirectUri)) {
    body.set("redirect_uri", redirectUri!.trim());
  }
  const res = await fetch(`${EPIC_AUTH_BASE}/account/api/oauth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Epic token exchange failed (${res.status}): ${text}`);
  }
  return res.json() as Promise<EpicTokenResponse>;
}

async function refreshAccessToken(token: string, source: "launcher" | "custom"): Promise<EpicTokenResponse> {
  const { id, secret } = refreshCredentialsForSource(source);
  const credentials = Buffer.from(`${id}:${secret}`).toString("base64");
  const res = await fetch(`${EPIC_AUTH_BASE}/account/api/oauth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: token }),
  });
  if (!res.ok) throw new Error(`Epic token refresh failed (${res.status})`);
  return res.json() as Promise<EpicTokenResponse>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Fetch library + catalog
// ─────────────────────────────────────────────────────────────────────────────

async function fetchEpicLibrary(accessToken: string): Promise<EpicLibraryRecord[]> {
  const records: EpicLibraryRecord[] = [];
  let cursor: string | null | undefined;

  do {
    const u = new URL(`${EPIC_LIBRARY_BASE}/library/api/public/items`);
    u.searchParams.set("includeMetadata", "true");
    u.searchParams.set("platform", "Windows");
    if (cursor) u.searchParams.set("cursor", cursor);

    const res = await fetch(u.toString(), epicAuthorizedInit(accessToken));
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const head = text.slice(0, 280);
      const missingLib =
        text.includes("missing_permission") &&
        (text.includes("library:public:items") || text.includes("library%3Apublic%3Aitems"));
      const hint = missingLib
        ? " — Hesap “Epic ile bağlan” (Web OAuth / Account Services) ile bağlıysa, token genelde kütüphane izni içermez. Connect’te Epic’i kesip “Open Epic — get JSON” ile launcher kodu (veya eski yapıştırma akışı) kullan; kütüphane senkronu için launcher sınıfı yetki gerekir."
        : "";
      throw new Error(`Epic library fetch failed (${res.status}): ${head}${hint}`);
    }

    const data = (await res.json()) as EpicLibraryPage;
    records.push(...(data.records ?? []));
    cursor = data.responseMetadata?.nextCursor ?? null;
  } while (cursor);

  return records;
}

/** Catalog bulk keys may differ in case from library-service ids. */
function catalogKey(namespace: string, catalogItemId: string): string {
  return `${namespace.trim().toLowerCase()}:${catalogItemId.trim().toLowerCase()}`;
}

/** Parallel catalog fetches; Epic generally tolerates 8+; retry on 429 is per-chunk. */
const EPIC_CATALOG_CONCURRENCY = 8;

async function fetchEpicCatalog(
  records: EpicLibraryRecord[],
  accessToken: string
): Promise<Map<string, CatalogEntry>> {
  const map = new Map<string, CatalogEntry>();
  if (records.length === 0) return map;

  const sandboxIds = [...new Set(records.map((r) => r.namespace))];

  // Build the full chunk task list across every namespace before scheduling so
  // we can run up to N chunks concurrently regardless of namespace boundaries.
  const tasks: Array<() => Promise<void>> = [];
  for (const ns of sandboxIds) {
    const items = records.filter((r) => r.namespace === ns);
    const uniqueIds = [...new Set(items.map((i) => i.catalogItemId))];
    for (let i = 0; i < uniqueIds.length; i += EPIC_CATALOG_ID_CHUNK) {
      const chunk = uniqueIds.slice(i, i + EPIC_CATALOG_ID_CHUNK);
      tasks.push(async () => {
        try {
          const u = new URL(
            `${EPIC_CATALOG_BASE}/catalog/api/shared/namespace/${encodeURIComponent(ns)}/bulk/items`
          );
          u.searchParams.set("id", chunk.join(","));
          u.searchParams.set("country", "US");
          u.searchParams.set("locale", "en-US");

          const init = epicAuthorizedInit(accessToken);
          let res = await fetch(u.toString(), init);
          if (!res.ok) {
            await new Promise((r) => setTimeout(r, 350));
            res = await fetch(u.toString(), init);
          }
          if (!res.ok) return;

          const data = (await res.json()) as Record<string, EpicCatalogItemRaw>;
          for (const [id, raw] of Object.entries(data)) {
            if (!raw || typeof raw !== "object") continue;
            const title = (raw.title ?? raw.displayName ?? "").trim();
            const paths = Array.isArray(raw.categories)
              ? raw.categories
                  .map((c) => (typeof c?.path === "string" ? c.path.toLowerCase().trim() : ""))
                  .filter(Boolean)
              : [];
            const hasReleaseInfo =
              Array.isArray(raw.releaseInfo) && raw.releaseInfo.length > 0;
            const hasKeyImages =
              Array.isArray(raw.keyImages) && raw.keyImages.length > 0;
            const desc = ((raw.description ?? "") + (raw.longDescription ?? "")).trim();
            map.set(catalogKey(ns, id), {
              title,
              paths,
              unsearchable: Boolean(raw.unsearchable),
              hasReleaseInfo,
              hasDescription: desc.length > 0,
              hasKeyImages,
              itemType: typeof raw.itemType === "string" ? raw.itemType : undefined,
              developer:
                typeof raw.developerDisplayName === "string" && raw.developerDisplayName.trim()
                  ? raw.developerDisplayName.trim()
                  : typeof raw.developer === "string" && raw.developer.trim()
                    ? raw.developer.trim()
                    : undefined,
              coverUrl: pickEpicCoverUrl(raw.keyImages),
            });
          }
        } catch {
          // ignore broken chunk, library row will still import
        }
      });
    }
  }

  // Pool of N workers consuming a shared task queue.
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(EPIC_CATALOG_CONCURRENCY, tasks.length) }, async () => {
      while (true) {
        const idx = next++;
        if (idx >= tasks.length) return;
        await tasks[idx]();
      }
    })
  );

  return map;
}

// ─────────────────────────────────────────────────────────────────────────────
// Filtering — mirror Epic launcher "Türler"
//
// Epic launcher classifies each library row using its `AppCategories` (manifest)
// or `TechnicalType` field. The **Türler** sidebar shows:
//   Oyunlar       — has `games` (or no engines/software/digitalextras/mods tag)
//   Motorlar      — has `engines`
//   Yazılım       — has `software`
//   Dijital Ekstralar — has `digitalextras`
//   Mods          — has `mods`
//
// Goal: import everything in **Oyunlar**.
//
// We detect the row's category from these sources, in order:
//   1. record.appCategories
//   2. record.metadata.appCategories / categories / AppCategories
//   3. record.technicalType / record.metadata.technicalType
//   4. catalog.categories[].path
// ─────────────────────────────────────────────────────────────────────────────

function categoryStringsFromAny(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    const out: string[] = [];
    for (const x of value) {
      if (typeof x === "string" && x.trim()) {
        out.push(x.toLowerCase().trim());
      } else if (
        x &&
        typeof x === "object" &&
        "path" in x &&
        typeof (x as { path: unknown }).path === "string"
      ) {
        const p = (x as { path: string }).path.toLowerCase().trim();
        if (p) out.push(p);
      }
    }
    return out;
  }
  if (typeof value === "string" && value.trim()) {
    return value
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}

function parseRecordMetadata(r: EpicLibraryRecord): Record<string, unknown> | undefined {
  const m = r.metadata;
  if (!m) return undefined;
  if (typeof m === "string") {
    try {
      return JSON.parse(m) as Record<string, unknown>;
    } catch {
      return undefined;
    }
  }
  if (typeof m === "object" && !Array.isArray(m)) return m;
  return undefined;
}

function categorySegmentsForRow(r: EpicLibraryRecord, cat: CatalogEntry | undefined): Set<string> {
  const segs = new Set<string>();
  const add = (paths: string[]): void => {
    for (const p of paths) {
      for (const s of p.split("/")) {
        const x = s.trim().toLowerCase();
        if (x) segs.add(x);
      }
    }
  };

  add(categoryStringsFromAny(r.appCategories));
  add(categoryStringsFromAny(r.technicalType));

  const meta = parseRecordMetadata(r);
  if (meta) {
    add(categoryStringsFromAny(meta.appCategories));
    add(categoryStringsFromAny(meta.AppCategories));
    add(categoryStringsFromAny(meta.categories));
    add(categoryStringsFromAny(meta.technicalType));
    add(categoryStringsFromAny(meta.TechnicalType));
  }

  if (cat) add(cat.paths);

  return segs;
}

/**
 * Non-game category segments seen on Epic's catalog response.
 *
 *   Türler sidebar in launcher: Motorlar / Yazılım / Dijital Ekstralar / Mods.
 *   UE Marketplace surfaces under `assets/...` or `applications/marketplace`.
 *   Standalone DLC entries surface under `addons/...`.
 *
 * `marketplace` here matches the second segment of `applications/marketplace`
 * which is a strong UE asset signal — store games never contain that path.
 */
const NON_GAME_SEGMENTS = new Set([
  "engines",
  "software",
  "digitalextras",
  "mods",
  "addons",
  "assets",
  "assetmegabundles",
  "asset",
  "code",
  "code-plugins",
  "codeplugins",
  "blueprint",
  "blueprints",
  "templates",
  "soundeffects",
  "music",
  "props",
  "materials",
  "characters",
  "environments",
  "fxs",
  "fx",
  "weapons",
  "vehicles",
  "manufacturer",
  "marketplace",
]);

/**
 * UE marketplace assets escape `namespace === "ue"` when granted as free monthly content;
 * their displayed names always carry an Unreal Engine version stamp or asset-style suffix.
 */

/** `_4.25` / `_5.0` / ` 4.27` style UE engine version stamp. */
const UE_VERSION_SUFFIX_RE = /[_\s-]\d+\.\d+$/;

/** `_5`, `-12` style single-number version tail (AutomotiveBeachScene_5). */
const UE_SHORT_VERSION_SUFFIX_RE = /[_-]\d+$/;

const UE_ASSET_SUFFIX_RE =
  /(?:SDK|Plugin|Pack|Bundle|System|Manager|Extension|Renderer|Component|Tool|Toolkit|Library|Helper|Utility|Builder|Generator|Spawner|Editor|Loader|Locker|Inventory|Animation|Locomotion|Foliage|Terrain|Material|Mesh|Shader|Particle|Effect|Sound|Audio|UI|GUI|VFX|Camera|Object|Character|Glass|Village|Ai|AI|Sky|Water)V?\d*$/i;

/**
 * Multi-word CamelCase, no spaces, optional trailing digits.
 * Matches `ArchVisPolish2`, `AutomotiveBeachScene`, `AdvancedGlassPack`,
 * `AgoraStaticMeshThumbnailRenderer`, but NOT `BioShock` / `WarFrame`
 * (only 2 words) — Epic store games virtually always display with spaces
 * once they reach 3 word stems.
 */
const UE_MULTIWORD_CAMEL_RE = /^(?:[A-Z][a-z]+){3,}\d*$/;

/**
 * 2-word CamelCase + compressed UE version like `AutomotiveMats426` (= UE 4.26).
 * Requires ≥3 trailing digits so real games like `BioShock2` survive.
 */
const UE_COMPRESSED_VERSION_RE = /^(?:[A-Z][a-z]+){2,}\d{3,}$/;

/**
 * All-caps acronym + lowercase `v` + digits: `ARTv1`, `MATSv2`.
 * Distinct from real CamelCase games — proper games never carry a lowercase
 * `v<digit>` build tag in their store name.
 */
const UE_ACRONYM_BUILD_RE = /^[A-Z]{2,}v\d+$/;

/**
 * Epic's new Fab marketplace surfaces every asset as a row whose `sandboxName`
 * is the literal template string `fab-listing-live` (regardless of the actual
 * asset). Drop those outright — store games never carry that title.
 *
 * Other observed template/seller stub titles that always indicate non-game
 * marketplace bookkeeping rows (seen in `keptByOpaqueAppName` samples):
 *   - bare `live` (Fab placeholder)
 *   - bare seller IDs published as `<word> Production` / `<word> production`
 *     (e.g. `yorkie Production`, `Antinouns production`).
 */
const FAB_TEMPLATE_TITLES = new Set(["fab-listing-live", "live"]);

/**
 * Marketplace seller-name stubs always end with the literal word `Production`
 * or `production` and have no other context — `Yorkie Production`, `Antinouns
 * Production`. Real game titles never use that exact suffix as a standalone
 * descriptor, so the regex is safe.
 */
const SELLER_PRODUCTION_RE = /\b[Pp]roduction\s*$/;

function nameLooksLikeUeAsset(name: string, cat: CatalogEntry | undefined): boolean {
  const t = name.trim();
  if (!t) return false;
  if (FAB_TEMPLATE_TITLES.has(t.toLowerCase())) return true;
  if (SELLER_PRODUCTION_RE.test(t)) return true;
  if (UE_VERSION_SUFFIX_RE.test(t)) return true;

  if (cat) {
    for (const p of cat.paths) {
      if (p === "assets" || p.startsWith("assets/")) return true;
      if (p === "assetmegabundles" || p.startsWith("assetmegabundles/")) return true;
      if (p.includes("unreal")) return true;
    }
  }

  if (/\s/.test(t)) return false;

  // `_5`, `-12` single-number version tail (AutomotiveBeachScene_5).
  if (UE_SHORT_VERSION_SUFFIX_RE.test(t)) return true;

  // Two-word CamelCase with explicit asset suffix word (AdvancedGlassPack, AchievementSystem).
  if (t.length >= 8 && UE_ASSET_SUFFIX_RE.test(t)) return true;

  // Three+ word CamelCase compound (ArchVisPolish2, AutomotiveBeachScene).
  if (UE_MULTIWORD_CAMEL_RE.test(t)) return true;

  // 2-word CamelCase + 3+ digit compressed UE version (AutomotiveMats426).
  if (UE_COMPRESSED_VERSION_RE.test(t)) return true;

  // All-caps acronym + lowercase v + digit (ARTv1, MATSv2).
  if (UE_ACRONYM_BUILD_RE.test(t)) return true;

  // Trailing version letter like AdvancedLocomotionV1 / ActorLockerV2.
  if (/[A-Z][a-z]+V\d+$/.test(t)) return true;

  return false;
}

/**
 * True ⇔ launcher would put this row under "Oyunlar".
 *
 * Strategy (validated against debug payload of `Absolute Drift` vs `AutomotiveWinter`):
 *
 *   Real Epic Store games  → `appName` is an opaque 32-char hex UUID
 *                            (`19927295d6e3467887d4e830d8c85963`).
 *   UE Marketplace assets  → `appName` is the human-readable title itself
 *                            (`AutomotiveWinter`, `Boga`, `ControlRigSamplesUE51`).
 *
 * The opaque-appName test is the strongest discriminator we have. Catalog
 * `games` tag is a secondary signal that confirms but is not always present
 * for games shipped with DLC bundles, beta branches, or older entitlements.
 *
 * Rules in order:
 *   1. Reject when an explicit non-game segment is present
 *      (`assets`, `marketplace`, `engines`, `digitalextras`, `addons`, `software`,
 *      `mods`, `code-plugins`, ...). Catches soundtracks, editors, OST, DLC.
 *   2. If `appName` is an opaque hex UUID → real Epic store entitlement, keep
 *      unless the resolved title still has the shape of a UE asset name.
 *   3. Otherwise — `appName` is human-readable — only keep when catalog
 *      explicitly tagged `games` (rare edge case).
 */
function rowIsLauncherOyunlar(
  r: EpicLibraryRecord,
  cat: CatalogEntry | undefined,
  resolvedName: string
): boolean {
  // Fab marketplace bookkeeping rows (`fab-listing-live`, bare `live`,
  // `<seller> Production`) regularly leak into the catalog with the `games`
  // category path attached, so the segs-based shortcut below can't be trusted
  // as a positive override. Reject them on name shape first.
  const trimmedName = resolvedName.trim();
  if (FAB_TEMPLATE_TITLES.has(trimmedName.toLowerCase())) return false;
  if (SELLER_PRODUCTION_RE.test(trimmedName)) return false;

  const segs = categorySegmentsForRow(r, cat);

  // Positive override: catalog explicitly tags this row as a game.
  // Many bundles / "Anthology" / "Complete Edition" entries co-tag with
  // `[games, addons]` because they ship DLC alongside the base game; we must
  // honor `games` over the `addons` reject below.
  if (segs.has("games")) return true;

  for (const s of segs) {
    if (NON_GAME_SEGMENTS.has(s)) return false;
  }

  // Real Epic store entitlement signals (validated against debug payloads):
  //   - `appName` is an opaque 32-char hex UUID (Hades, Absolute Drift), OR
  //   - `productId` is opaque AND `sandboxName` is a separate human-readable
  //     storefront brand (Civ VI: appName=`KingletGatheringStorm`,
  //     sandboxName=`Sid Meier's Civilization VI`, productId opaque hex).
  // UE marketplace assets fail BOTH: appName is human-readable and either
  // sandboxName matches appName or productId isn't a hex UUID.
  const appNameOpaque = looksLikeOpaqueEpicId(r.appName ?? "");
  const productIdOpaque = looksLikeOpaqueEpicId(r.productId ?? "");
  const sandboxBrand = (r.sandboxName ?? "").trim();
  const sandboxIsStorefrontBrand =
    sandboxBrand.length > 0 && sandboxBrand !== r.appName?.trim();

  if (appNameOpaque || (productIdOpaque && sandboxIsStorefrontBrand)) {
    return !nameLooksLikeUeAsset(resolvedName, cat);
  }

  return false;
}

/** Legendary: skip Unreal Marketplace, PRIVATE sandboxes, rows with no appName. */
function isUsableLibraryEntitlement(r: EpicLibraryRecord): boolean {
  if (!r.catalogItemId?.trim() || !r.namespace?.trim()) return false;
  if (r.namespace === "ue") return false;
  if (r.sandboxType === "PRIVATE") return false;
  const app = r.appName?.trim();
  if (!app || app === "1") return false;
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// Title resolution
// ─────────────────────────────────────────────────────────────────────────────

/** UUID-ish ids, all-hex revision labels, internal asset names — never use as titles. */
function looksLikeOpaqueEpicId(s: string): boolean {
  const x = s.trim();
  if (x.length < 12) return false;
  if (/^[0-9a-f]{32}$/i.test(x)) return true;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)) return true;
  if (/^[0-9a-f]+v\d+$/i.test(x)) return true;
  if (!/\s/.test(x) && /[0-9a-f]{8,}v\d+$/i.test(x)) return true;
  return false;
}

function resolveTitle(r: EpicLibraryRecord, cat: CatalogEntry | undefined): string {
  const sandboxName = r.sandboxName?.trim() ?? "";
  const catalogTitle = cat?.title?.trim() ?? "";

  // Older free-game entitlements (Torchlight II, Undying, MORDHAU, Sonic
  // Mania, A Plague Tale, ...) ship with a sandbox project codename —
  // `Alabaster`, `Dublin`, `Lion`, `Amethyst`, `MtWilliamson`, ... — and
  // the launcher's library API surfaces that codename as `sandboxName`.
  // The Epic Store catalog still carries the real storefront title for
  // these rows, so when `sandboxName` is a compact codename-shaped token
  // (no whitespace: single word OR CamelCase compound) and the catalog
  // returned a DIFFERENT title, prefer the catalog title.
  //
  // Single-word real games like Sifu / Limbo / Hades / Hydra are safe:
  //   - Sifu / Limbo: catalog title equals sandbox → override is a no-op.
  //   - Hades / Hydra: namespace is too short for catalog, catalog title
  //     is empty, override doesn't fire.
  //
  // Multi-word sandbox names like `Mafia I` / `Watch Dogs 1` /
  // `Thimbleweed Park` / `HITMAN – The Complete First Season` aren't
  // codenames; we keep them rather than risk catalog drift (`Mafia I` →
  // `Mafia: Definitive Edition`, `Thimbleweed Park` → `Delores: A
  // Thimbleweed Park mini-adventure`).
  const sandboxIsCompactCodename = sandboxName.length > 0 && !/\s/.test(sandboxName);
  const catalogTitleDiffers =
    catalogTitle.length > 0 && catalogTitle.toLowerCase() !== sandboxName.toLowerCase();
  if (sandboxIsCompactCodename && catalogTitleDiffers && !looksLikeOpaqueEpicId(catalogTitle)) {
    return catalogTitle;
  }

  const candidates: string[] = [];
  const meta = parseRecordMetadata(r);
  for (const v of [
    r.displayName,
    r.title,
    // Library API often only fills `sandboxName` for older entitlements
    // whose namespace is too short for the bulk-catalog endpoint to answer.
    r.sandboxName,
    meta?.displayName,
    meta?.DisplayName,
    meta?.title,
    meta?.productName,
    meta?.productTitle,
    meta?.friendlyName,
    meta?.localizedTitle,
    meta?.vaultTitleText,
    cat?.title,
    r.appName,
  ]) {
    if (typeof v === "string" && v.trim()) candidates.push(v.trim());
  }

  for (const c of candidates) {
    if (!looksLikeOpaqueEpicId(c)) return c;
  }
  return "";
}

// ─────────────────────────────────────────────────────────────────────────────
// Adapter
// ─────────────────────────────────────────────────────────────────────────────

export const EpicAdapter: PlatformAdapter = {
  async connect(input: ConnectInput): Promise<PlatformAccount> {
    const { userId, data } = input;
    const authCode = data.authCode?.trim();
    if (!authCode) throw new Error("Epic Games auth code is required.");
    const redirectUri = data.redirectUri?.trim();

    const tokens = await exchangeCode(authCode, redirectUri);
    const tokenSource: "launcher" | "custom" = useCustomEpicOAuthExchange(redirectUri)
      ? "custom"
      : "launcher";

    const existing = await db.platformAccount.findUnique({
      where: {
        userId_platform_externalId: {
          userId,
          platform: "EPIC",
          externalId: tokens.account_id,
        },
      },
      select: { metadata: true },
    });
    const prevMeta =
      existing?.metadata && typeof existing.metadata === "object" && !Array.isArray(existing.metadata)
        ? (existing.metadata as Record<string, unknown>)
        : {};
    const metadata = { ...prevMeta, epicTokenSource: tokenSource };

    return db.platformAccount.upsert({
      where: {
        userId_platform_externalId: {
          userId,
          platform: "EPIC",
          externalId: tokens.account_id,
        },
      },
      update: {
        displayName: tokens.displayName,
        accessToken: encryptOrNull(tokens.access_token),
        refreshToken: encryptOrNull(tokens.refresh_token),
        syncStatus: "IDLE",
        metadata,
      },
      create: {
        userId,
        platform: "EPIC",
        externalId: tokens.account_id,
        displayName: tokens.displayName,
        accessToken: encryptOrNull(tokens.access_token),
        refreshToken: encryptOrNull(tokens.refresh_token),
        syncStatus: "IDLE",
        metadata,
      },
    });
  },

  async syncLibrary(account: PlatformAccount): Promise<SyncResult> {
    await db.platformAccount.update({ where: { id: account.id }, data: { syncStatus: "SYNCING" } });

    let accessToken = decryptOrNull(account.accessToken);
    const storedRefreshToken = decryptOrNull(account.refreshToken);

    if (!accessToken && storedRefreshToken) {
      try {
        const tokens = await refreshAccessToken(
          storedRefreshToken,
          getEpicTokenSourceFromMetadata(account)
        );
        accessToken = tokens.access_token;
        await db.platformAccount.update({
          where: { id: account.id },
          data: {
            accessToken: encryptOrNull(tokens.access_token),
            refreshToken: encryptOrNull(tokens.refresh_token),
          },
        });
      } catch {
        throw new Error("Epic session expired. Please reconnect your account.");
      }
    }
    if (!accessToken) throw new Error("Epic access token missing. Please reconnect.");

    const records = await fetchEpicLibrary(accessToken);
    const usable = records.filter(isUsableLibraryEntitlement);
    const catalog = await fetchEpicCatalog(usable, accessToken);

    // Bookkeeping for entries that failed isUsableLibraryEntitlement so we can
    // see if any real games slip through the pre-filter (e.g. private sandbox
    // entitlements granted via promotional bundles).
    const droppedAtUsableReasons = {
      missingIds: 0,
      ueNamespace: 0,
      privateSandbox: 0,
      missingAppName: 0,
    };
    const droppedAtUsableSamples: Array<{
      name: string;
      namespace: string;
      catalogItemId: string;
      appName: string | undefined;
      sandboxName: string | undefined;
      sandboxType: string | undefined;
      reason: string;
    }> = [];
    for (const r of records) {
      if (isUsableLibraryEntitlement(r)) continue;
      let reason: string;
      if (!r.catalogItemId?.trim() || !r.namespace?.trim()) {
        droppedAtUsableReasons.missingIds++;
        reason = "missing-ids";
      } else if (r.namespace === "ue") {
        droppedAtUsableReasons.ueNamespace++;
        reason = "ue-namespace";
      } else if (r.sandboxType === "PRIVATE") {
        droppedAtUsableReasons.privateSandbox++;
        reason = "private-sandbox";
      } else {
        droppedAtUsableReasons.missingAppName++;
        reason = "missing-appname";
      }
      // Skip ue namespace entries (3000+ of them, all UE marketplace).
      if (reason === "ue-namespace") continue;
      const titleGuess =
        r.displayName?.trim() ||
        r.title?.trim() ||
        r.sandboxName?.trim() ||
        r.appName?.trim() ||
        "";
      droppedAtUsableSamples.push({
        name: titleGuess,
        namespace: r.namespace,
        catalogItemId: r.catalogItemId,
        appName: r.appName,
        sandboxName: r.sandboxName,
        sandboxType: r.sandboxType,
        reason,
      });
    }

    /** Set EPIC_DEBUG_NAME=<substring> to dump matching rows from BOTH the raw
     *  library response AND the post-filter pipeline so we can see whether a
     *  missing game is dropped by `isUsableLibraryEntitlement`, by catalog, or
     *  by `rowIsLauncherOyunlar`. */
    const debugMatch = process.env.EPIC_DEBUG_NAME?.trim().toLowerCase();
    if (debugMatch) {
      const matchesRaw = records.filter((r) => {
        const hay = [
          r.appName,
          r.title,
          r.displayName,
          (r as { sandboxName?: string }).sandboxName,
        ]
          .filter((v): v is string => typeof v === "string")
          .map((v) => v.toLowerCase());
        return hay.some((h) => h.includes(debugMatch));
      });
      console.log(
        `[epic-debug] ${matchesRaw.length} raw library row(s) match "${debugMatch}"`
      );
      for (const r of matchesRaw) {
        const passesUsable = isUsableLibraryEntitlement(r);
        const cat = catalog.get(catalogKey(r.namespace, r.catalogItemId));
        const segs = categorySegmentsForRow(r, cat);
        console.log("[epic-debug]", {
          recordRaw: r,
          recordMetadataParsed: parseRecordMetadata(r),
          catalogEntry: cat,
          aggregatedSegments: [...segs],
          passesUsableEntitlement: passesUsable,
          rowIsGame: passesUsable ? rowIsLauncherOyunlar(r, cat, resolveTitle(r, cat)) : null,
        });
      }
    }

    const rawGames: RawLibraryGame[] = [];
    const seen = new Set<string>();
    /**
     * Multi-row games (Civ VI: 10 DLC rows; Hades: base + soundtrack) all share
     * the same `productId` + `sandboxName`. We keep the first qualifying row
     * per product so the user sees one "Civilization VI" instead of ten.
     */
    const seenProducts = new Set<string>();

    type KeptDiag = {
      name: string;
      namespace: string;
      catalogItemId: string;
      appName: string | undefined;
      productId: string | undefined;
      sandboxName: string | undefined;
      sandboxType: string | undefined;
      technicalType: string | undefined;
      appCategories: string[] | undefined;
      catalogPaths: string[];
      catalogTitle: string | undefined;
      catalogUnsearchable: boolean | undefined;
      catalogHasReleaseInfo: boolean | undefined;
      catalogHasDescription: boolean | undefined;
      catalogHasKeyImages: boolean | undefined;
      catalogItemType: string | undefined;
      catalogDeveloper: string | undefined;
      metadataKeys: string[];
      rawMetadata: Record<string, unknown> | undefined;
    };
    type DroppedDiag = KeptDiag & { reason: string; segments: string[] };
    const buildKeptDiag = (
      r: EpicLibraryRecord,
      cat: CatalogEntry | undefined,
      name: string
    ): KeptDiag => {
      const meta = parseRecordMetadata(r);
      return {
        name,
        namespace: r.namespace,
        catalogItemId: r.catalogItemId,
        appName: r.appName,
        productId: r.productId,
        sandboxName: r.sandboxName,
        sandboxType: r.sandboxType,
        technicalType: r.technicalType,
        appCategories: r.appCategories,
        catalogPaths: cat?.paths ?? [],
        catalogTitle: cat?.title,
        catalogUnsearchable: cat?.unsearchable,
        catalogHasReleaseInfo: cat?.hasReleaseInfo,
        catalogHasDescription: cat?.hasDescription,
        catalogHasKeyImages: cat?.hasKeyImages,
        catalogItemType: cat?.itemType,
        catalogDeveloper: cat?.developer,
        metadataKeys: meta ? Object.keys(meta) : [],
        rawMetadata: meta,
      };
    };
    type Tally = {
      total: number;
      droppedAtUsable: number;
      droppedNoTitle: number;
      droppedByFilter: number;
      droppedByProductDedup: number;
      kept: number;
      keptByCatalogGames: number;
      keptByOpaqueAppName: number;
      keptByProductIdRule: number;
      keptHumanAppNameWithGames: number;
      keptByCatalogGamesDiag: KeptDiag[];
      keptByOpaqueAppNameDiag: KeptDiag[];
      keptByProductIdRuleDiag: KeptDiag[];
      droppedDiag: DroppedDiag[];
      sampleDropped: string[];
    };
    const tally: Tally = {
      total: records.length,
      droppedAtUsable: records.length - usable.length,
      droppedNoTitle: 0,
      droppedByFilter: 0,
      droppedByProductDedup: 0,
      kept: 0,
      keptByCatalogGames: 0,
      keptByOpaqueAppName: 0,
      keptByProductIdRule: 0,
      keptHumanAppNameWithGames: 0,
      keptByCatalogGamesDiag: [],
      keptByOpaqueAppNameDiag: [],
      keptByProductIdRuleDiag: [],
      droppedDiag: [],
      sampleDropped: [],
    };

    for (const r of usable) {
      const cat = catalog.get(catalogKey(r.namespace, r.catalogItemId));
      const name = resolveTitle(r, cat);
      if (!name) {
        tally.droppedNoTitle++;
        continue;
      }

      if (!rowIsLauncherOyunlar(r, cat, name)) {
        tally.droppedByFilter++;
        if (tally.sampleDropped.length < 30) tally.sampleDropped.push(name);
        const segsForDiag = categorySegmentsForRow(r, cat);
        const trimmed = name.trim();
        let reason: string;
        if (FAB_TEMPLATE_TITLES.has(trimmed.toLowerCase())) {
          reason = "fab-template-title";
        } else if (SELLER_PRODUCTION_RE.test(trimmed)) {
          reason = "seller-production-suffix";
        } else {
          let nonGameSeg: string | undefined;
          for (const s of segsForDiag) {
            if (NON_GAME_SEGMENTS.has(s)) {
              nonGameSeg = s;
              break;
            }
          }
          if (nonGameSeg) {
            reason = `non-game-segment:${nonGameSeg}`;
          } else {
            const appNameOpaque = looksLikeOpaqueEpicId(r.appName ?? "");
            const productIdOpaque = looksLikeOpaqueEpicId(r.productId ?? "");
            const sandboxBrand = (r.sandboxName ?? "").trim();
            const sandboxIsStorefrontBrand =
              sandboxBrand.length > 0 && sandboxBrand !== r.appName?.trim();
            if (appNameOpaque || (productIdOpaque && sandboxIsStorefrontBrand)) {
              reason = "ue-asset-name-shape";
            } else {
              reason = "no-positive-signal";
            }
          }
        }
        tally.droppedDiag.push({
          ...buildKeptDiag(r, cat, name),
          segments: [...segsForDiag],
          reason,
        });
        continue;
      }

      // Collapse "10 DLC rows under one base game" — Epic exposes Civ VI's
      // 9 expansions + base each as their own catalogItemId, but all share
      // `productId` + `sandboxName`. Without this dedup the user would see
      // 10 identical "Sid Meier's Civilization VI" entries.
      const productKey =
        r.productId?.trim() && r.sandboxName?.trim()
          ? `${r.sandboxName.trim().toLowerCase()}::${r.productId.trim().toLowerCase()}`
          : null;
      if (productKey) {
        if (seenProducts.has(productKey)) {
          tally.droppedByProductDedup++;
          continue;
        }
        seenProducts.add(productKey);
      }

      const platformGameId = `${r.namespace.trim()}:${r.catalogItemId.trim()}`;
      if (seen.has(platformGameId)) continue;
      seen.add(platformGameId);

      const segs = categorySegmentsForRow(r, cat);
      const appNameOpaque = looksLikeOpaqueEpicId(r.appName ?? "");
      const diag: KeptDiag = buildKeptDiag(r, cat, name);
      if (segs.has("games")) {
        tally.keptByCatalogGames++;
        tally.keptByCatalogGamesDiag.push(diag);
      } else if (appNameOpaque) {
        tally.keptByOpaqueAppName++;
        tally.keptByOpaqueAppNameDiag.push(diag);
      } else {
        // Caught by the new productId-opaque + sandboxName rule (Civ VI / FM24
        // pattern).
        tally.keptByProductIdRule++;
        tally.keptByProductIdRuleDiag.push(diag);
        tally.keptHumanAppNameWithGames++;
      }

      tally.kept++;
      rawGames.push({
        platformGameId,
        name,
        playtimeMinutes: 0,
        coverUrl: cat?.coverUrl ?? null,
      });
    }

    const tallySummary = {
      total: tally.total,
      droppedAtUsable: tally.droppedAtUsable,
      droppedNoTitle: tally.droppedNoTitle,
      droppedByFilter: tally.droppedByFilter,
      droppedByProductDedup: tally.droppedByProductDedup,
      kept: tally.kept,
      keptByCatalogGames: tally.keptByCatalogGames,
      keptByOpaqueAppName: tally.keptByOpaqueAppName,
      keptByProductIdRule: tally.keptByProductIdRule,
      sampleDropped: tally.sampleDropped,
    };
    console.log("[epic-tally]", JSON.stringify(tallySummary, null, 2));

    // Optional diagnostic dump to disk. Off by default — set
    // `EPIC_DEBUG_DUMP=1` in `.env` only when you actively need to inspect
    // every kept/dropped row (e.g. when investigating a filtering bug).
    //
    // The `require` is wrapped in `Function(...)` so webpack's static analyzer
    // can't see "fs"/"path" as bundle dependencies. This file ultimately gets
    // pulled into client bundles via `PLATFORM_META` re-exports; without the
    // wrapper, Next.js emits a `Module not found: 'fs'` warning on every
    // build. The fallback to `eval` keeps it working under bundlers that
    // refuse to construct a `Function` at runtime.
    if (process.env.EPIC_DEBUG_DUMP === "1") {
      try {
        const dynRequire = ((): NodeRequire => {
          try {
            return new Function("m", "return require(m)") as unknown as NodeRequire;
          } catch {
            // eslint-disable-next-line no-eval
            return ((m: string) => (0, eval)("require")(m)) as unknown as NodeRequire;
          }
        })();
        const fs = (dynRequire("fs") as typeof import("fs")).promises;
        const pathMod = dynRequire("path") as typeof import("path");

        const debugDir = pathMod.join(process.cwd(), "tmp");
        await fs.mkdir(debugDir, { recursive: true });
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        const fileBase = `epic-sync-${account.id}-${stamp}`;
        const fullDump = {
          accountId: account.id,
          externalId: account.externalId,
          when: new Date().toISOString(),
          summary: tallySummary,
          droppedAtUsable: {
            reasons: droppedAtUsableReasons,
            // Only entries whose namespace !== "ue" — those would flood the
            // dump with thousands of UE marketplace assets we already know to
            // ignore.
            nonUeSamples: droppedAtUsableSamples,
          },
          keptByCatalogGames: tally.keptByCatalogGamesDiag,
          keptByOpaqueAppName: tally.keptByOpaqueAppNameDiag,
          keptByProductIdRule: tally.keptByProductIdRuleDiag,
          dropped: tally.droppedDiag,
        };
        const fullPath = pathMod.join(debugDir, `${fileBase}.json`);
        await fs.writeFile(fullPath, JSON.stringify(fullDump, null, 2), "utf8");
        await fs.writeFile(
          pathMod.join(debugDir, `epic-sync-latest.json`),
          JSON.stringify(fullDump, null, 2),
          "utf8"
        );
        console.log(`[epic-debug-dump] wrote ${fullPath}`);
      } catch (err) {
        console.warn("[epic-debug-dump] failed to write diagnostic file", err);
      }
    }

    return syncRawGames(account, rawGames);
  },

  async refreshAuth(account: PlatformAccount): Promise<void> {
    const storedRefreshToken = decryptOrNull(account.refreshToken);
    if (!storedRefreshToken) throw new Error("No Epic refresh token.");
    const tokens = await refreshAccessToken(
      storedRefreshToken,
      getEpicTokenSourceFromMetadata(account)
    );
    await db.platformAccount.update({
      where: { id: account.id },
      data: {
        accessToken: encryptOrNull(tokens.access_token),
        refreshToken: encryptOrNull(tokens.refresh_token),
      },
    });
  },
};
