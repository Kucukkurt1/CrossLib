import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAuthUserId } from "@/server/session";
import { assertPlatformAccountOwnedByUser, PlatformAccountScopeError } from "@/server/platform-scope";
import { getAdapter, PLATFORM_META } from "@/lib/platforms";
import { EPIC_OAUTH_STATE_COOKIE, getEpicOauthCallbackUrl } from "@/lib/platforms/epic-oauth";
import { removeDisconnectedBannerPlatform } from "@/lib/stats-disconnected-banner";
import { runSyncForPlatformAccount } from "@/lib/sync-platform-account";

function withClearEpicStateCookie(res: NextResponse) {
  res.cookies.set(EPIC_OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

function errRedirect(request: Request, message: string) {
  const origin = new URL(request.url).origin;
  const u = new URL("/connect", origin);
  u.searchParams.set("epic", "error");
  u.searchParams.set("msg", message.slice(0, 200));
  return withClearEpicStateCookie(NextResponse.redirect(u, 302));
}

function okRedirect(request: Request) {
  const origin = new URL(request.url).origin;
  const u = new URL("/connect", origin);
  u.searchParams.set("epic", "connected");
  return withClearEpicStateCookie(NextResponse.redirect(u, 302));
}

/**
 * GET — Epic returns here after login (with `code` or `authorizationCode` in the query
 * if `redirectUrl` is accepted for the launcher client).
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const oErr = url.searchParams.get("error");
  const errDesc = url.searchParams.get("error_description");
  if (oErr) {
    const msg = errDesc ? `${oErr}: ${errDesc}` : oErr;
    return errRedirect(request, msg);
  }

  const code =
    url.searchParams.get("code") ??
    url.searchParams.get("authorizationCode") ??
    url.searchParams.get("authorization_code");

  if (!code) {
    return errRedirect(
      request,
      "No authorization code. Try “Sign in with Epic” from Connect, or paste a code (Heroic style)."
    );
  }

  const stateQs = url.searchParams.get("state");
  const jar = await cookies();
  const stateCookie = jar.get(EPIC_OAUTH_STATE_COOKIE)?.value;

  if (!stateCookie) {
    return errRedirect(
      request,
      "Missing OAuth session. Open Connect, use “Sign in with Epic” there first, or paste a code."
    );
  }
  if (stateQs && stateCookie !== stateQs) {
    return errRedirect(
      request,
      "State mismatch. Start Epic sign-in from Connect again, or use paste code."
    );
  }

  const userId = await getAuthUserId();
  if (!userId) {
    return errRedirect(request, "No user. Sign in to CrossLib and try again.");
  }

  if (!PLATFORM_META.EPIC) {
    return errRedirect(request, "Epic not configured");
  }

  const redirectUri = getEpicOauthCallbackUrl(request);
  try {
    const adapter = getAdapter("EPIC");
    const account = await adapter.connect({ userId, data: { authCode: code, redirectUri } });
    assertPlatformAccountOwnedByUser(account, userId);
    await removeDisconnectedBannerPlatform(userId, "EPIC");
    await runSyncForPlatformAccount(account);
  } catch (e) {
    if (e instanceof PlatformAccountScopeError) {
      return errRedirect(request, e.message);
    }
    const m = e instanceof Error ? e.message : "Connect failed";
    return errRedirect(request, m);
  }

  return okRedirect(request);
}
