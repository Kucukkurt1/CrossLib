/**
 * GOG client redirect: `https://embed.gog.com/on_login_success?origin=client&code=…`
 * Kullanıcı tam adresi yapıştırabilir; yalnızca `code` değeri token uç noktasına gider.
 */
function safeDecodeURIComponent(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function codeFromSearchParams(params: URLSearchParams): string | null {
  const code = params.get("code");
  if (code && code.length > 0) return code.trim();
  return null;
}

export function normalizeGogAuthCodeInput(raw: string): string {
  const collapsed = raw.replace(/[\r\n]+/g, "").trim();
  if (!collapsed) return collapsed;

  if (collapsed.startsWith("?")) {
    const c = codeFromSearchParams(new URLSearchParams(collapsed.slice(1)));
    if (c) return safeDecodeURIComponent(c);
  }

  if (/^https?:\/\//i.test(collapsed)) {
    try {
      const u = new URL(collapsed);
      const c = codeFromSearchParams(u.searchParams);
      if (c) return safeDecodeURIComponent(c);
    } catch {
      /* fall through */
    }
  }

  if (/embed\.gog\.com/i.test(collapsed) || /on_login_success/i.test(collapsed)) {
    try {
      const href = collapsed.includes("://") ? collapsed : `https://${collapsed.replace(/^\/+/, "")}`;
      const u = new URL(href);
      const c = codeFromSearchParams(u.searchParams);
      if (c) return safeDecodeURIComponent(c);
    } catch {
      /* fall through */
    }
  }

  if (/^code\s*=/i.test(collapsed)) {
    const rest = collapsed.replace(/^code\s*=\s*/i, "");
    const code = rest.split("&")[0]?.trim();
    if (code) return safeDecodeURIComponent(code);
  }

  return collapsed;
}
