import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "crypto";
import {
  buildEpicOauthStartUrl,
  getEpicOauthCallbackUrl,
  EPIC_OAUTH_STATE_COOKIE,
  EPIC_OAUTH_MAX_AGE_SEC,
} from "@/lib/platforms/epic-oauth";

const ERR_MSG =
  "Epic bu adrese donus izni vermiyor. dev.epicgames.com da kendi uygulamini acip EPIC_OAUTH_CLIENT_ID ve EPIC_OAUTH_CLIENT_SECRET ekle; Redirect URI olarak bu site + /api/platforms/epic/oauth/callback yaz. Normal kullanim: Connect te JSON yontemini kullan.";

/**
 * GET — yalnızca `EPIC_OAUTH_CLIENT_ID` + `EPIC_OAUTH_CLIENT_SECRET` (kendi Epic uygulaman) tanımlıyken
 * anlamlı. Aksi halde public launcher `redirectUrl=localhost` kabul edilmez.
 */
export async function GET(request: NextRequest) {
  const clientId = process.env.EPIC_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.EPIC_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    const u = new URL("/connect", new URL(request.url).origin);
    u.searchParams.set("epic", "error");
    u.searchParams.set("msg", ERR_MSG);
    return NextResponse.redirect(u, 302);
  }

  const state = randomBytes(24).toString("hex");
  const callbackUrl = getEpicOauthCallbackUrl(request);
  const epicUrl = buildEpicOauthStartUrl(callbackUrl, state, clientId);

  const res = NextResponse.redirect(epicUrl, 302);
  res.cookies.set(EPIC_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: EPIC_OAUTH_MAX_AGE_SEC,
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}
