/** Cookie set before redirect to Epic; must match on callback. */
export const EPIC_OAUTH_STATE_COOKIE = "cl_epic_oauth";
export const EPIC_OAUTH_MAX_AGE_SEC = 600;

export const EPIC_OAUTH_CALLBACK_PATH = "/api/platforms/epic/oauth/callback";

/**
 * EAS web: `https://www.epicgames.com/id/authorize` + açık `scope`.
 * Resmî Account Services kapsamları (basic_profile, friends_list, presence, …) profil/sosyal
 * içindir; Epic’in `library-service` `/library/api/public/items` uç noktası launcher izinleri
 * (`library:public:items` vb.) ister. Web OAuth ile alınan token bu yüzden senkron sırasında
 * 403 `missing_permission` verebilir — o durumda kullanıcı launcher JSON / auth code akışını
 * kullanmalıdır.
 * `friends_list` yalnızca `EPIC_EAS_FRIENDS_SCOPE=1` + portaldan Friends açıkken eklenir;
 * aksi halde (veya EAS’te Friends kapalıyken) URL’e hiç girmesin — yoksa Epic `scope`’ta
 * basic_profile+friends_list birleştirip `client_not_authorized` verebiliyor.
 * @see https://dev.epicgames.com/docs/epic-account-services/getting-started
 */
export function getEpicOauthScopeFromEnv(): string {
  const raw = process.env.EPIC_OAUTH_SCOPES?.trim();
  const allowFriends =
    process.env.EPIC_EAS_FRIENDS_SCOPE === "1" ||
    process.env.EPIC_EAS_FRIENDS_SCOPE === "true";
  const tokens = (raw
    ? raw.replace(/,/g, " ").replace(/\s+/g, " ").trim().split(" ")
    : ["basic_profile"]
  ).filter(Boolean) as string[];

  const out = new Set<string>();
  for (const t of tokens) {
    if (t === "friends_list" && !allowFriends) continue;
    out.add(t);
  }
  if (!out.has("basic_profile")) out.add("basic_profile");

  return [...out].join(" ");
}

/** `NEXT_PUBLIC_APP_URL` varsa o kök; yoksa bu isteğin origin’i (authorize + token aynı olmalı). */
export function getEpicOauthCallbackUrl(request: Request): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "").trim();
  const origin = fromEnv || new URL(request.url).origin;
  return `${origin}${EPIC_OAUTH_CALLBACK_PATH}`;
}

/** Kod yapıştırma akışı (callback yok); env yoksa localhost. */
export function getEpicOauthCallbackUrlFallback(): string {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "").trim() || "http://localhost:3000";
  return `${base}${EPIC_OAUTH_CALLBACK_PATH}`;
}

/**
 * `client_id`, `redirect_uri`, `state`, `scope` — Epic Account Services (Linked Clients + Permissions).
 * Eski `/id/api/redirect` launcher API’si uygulama izinlerini toplu isteyebiliyordu.
 */
export function buildEpicOauthStartUrl(
  absoluteCallbackUrl: string,
  state: string,
  clientId: string
): string {
  const u = new URL("https://www.epicgames.com/id/authorize");
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("redirect_uri", absoluteCallbackUrl);
  u.searchParams.set("state", state);
  u.searchParams.set("scope", getEpicOauthScopeFromEnv());
  return u.toString();
}

export function getAppOriginFromRequestOrEnv(request: Request): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  return new URL(request.url).origin;
}
