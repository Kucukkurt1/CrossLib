/**
 * Epic `GET /id/api/redirect?clientId=…&responseType=code` returns JSON.
 * Often `authorizationCode` is set; sometimes the code only lives on `redirectUrl` as `?code=…`
 * (or Epic returns nulls until the browser session fully completes login).
 */
export function extractEpicCodeFromJsonText(jsonText: string): string | null {
  const s = jsonText.trim();
  if (!s.startsWith("{")) return null;
  try {
    const o = JSON.parse(s) as Record<string, unknown>;
    for (const key of ["authorizationCode", "authorization_code"] as const) {
      const v = o[key];
      if (typeof v === "string" && v.length > 0) return v.trim();
    }
    const ex = o.exchangeCode;
    if (typeof ex === "string" && ex.length > 0) return ex.trim();

    const ru = o.redirectUrl;
    if (typeof ru === "string" && ru.length > 0) {
      try {
        const u = new URL(ru, "https://www.epicgames.com");
        const code =
          u.searchParams.get("code") ??
          u.searchParams.get("authorizationCode") ??
          u.searchParams.get("authorization_code");
        if (code?.length) return code.trim();
      } catch {
        /* ignore invalid redirectUrl */
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** If the paste is Epic JSON, pull a usable code; otherwise return trimmed raw (bare code paste). */
export function normalizeEpicAuthCodeInput(raw: string): string {
  const s = raw.trim();
  if (!s) return s;
  const fromJson = extractEpicCodeFromJsonText(s);
  return fromJson ?? s;
}
