import { NextRequest, NextResponse } from "next/server";
import { getAuthUserId } from "@/server/session";
import { assertPlatformAccountOwnedByUser, PlatformAccountScopeError } from "@/server/platform-scope";
import { getAdapter, PLATFORM_META } from "@/lib/platforms";
import { db } from "@/server/db";
import { syncLocalManualAccount } from "@/lib/manual-platform-sync";
import { removeDisconnectedBannerPlatform } from "@/lib/stats-disconnected-banner";
import { normalizeEpicAuthCodeInput } from "@/lib/platforms/epic-auth-code-parse";
import { normalizeGogAuthCodeInput } from "@/lib/platforms/gog-auth-code-parse";
import { runSyncForPlatformAccount } from "@/lib/sync-platform-account";
import type { Platform } from "@prisma/client";

/** Stable externalId for “linked” manual platforms (no API) — one row per user+platform. */
const MANUAL_EXTERNAL_ID = "crosslib-manual";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { platform } = await params;
  const platformKey = platform.toUpperCase() as Platform;
  const meta = PLATFORM_META[platformKey];

  if (!meta) return NextResponse.json({ error: "Unknown platform" }, { status: 400 });

  if (meta.connectType === "manual") {
    let body: { displayName?: string };
    try {
      body = (await req.json()) as { displayName?: string };
    } catch {
      body = {};
    }
    const name =
      typeof body.displayName === "string" && body.displayName.trim() !== ""
        ? body.displayName.trim()
        : meta.label;

    // One manual row per user+platform; drop legacy rows (e.g. old Xbox OpenXBL accounts).
    await db.platformAccount.deleteMany({
      where: {
        userId,
        platform: platformKey,
        externalId: { not: MANUAL_EXTERNAL_ID },
      },
    });

    const account = await db.platformAccount.upsert({
      where: {
        userId_platform_externalId: {
          userId,
          platform: platformKey,
          externalId: MANUAL_EXTERNAL_ID,
        },
      },
      create: {
        userId,
        platform: platformKey,
        externalId: MANUAL_EXTERNAL_ID,
        displayName: name,
      },
      update: { displayName: name },
    });
    assertPlatformAccountOwnedByUser(account, userId);
    const linked = await syncLocalManualAccount(account);
    await removeDisconnectedBannerPlatform(userId, platformKey);
    const fresh = await db.platformAccount.findUniqueOrThrow({ where: { id: account.id } });
    assertPlatformAccountOwnedByUser(fresh, userId);
    return NextResponse.json({
      success: true,
      account: {
        id: fresh.id,
        platform: fresh.platform,
        displayName: fresh.displayName,
        syncStatus: fresh.syncStatus,
        linkedEntries: linked.updated,
      },
    });
  }

  let data: Record<string, string>;
  try {
    data = (await req.json()) as Record<string, string>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (platformKey === "EPIC" && typeof data.authCode === "string" && data.authCode.trim() !== "") {
    data = { ...data, authCode: normalizeEpicAuthCodeInput(data.authCode) };
  }

  if (platformKey === "GOG" && typeof data.authCode === "string" && data.authCode.trim() !== "") {
    data = { ...data, authCode: normalizeGogAuthCodeInput(data.authCode) };
  }

  try {
    const adapter = getAdapter(platformKey);
    const account = await adapter.connect({ userId, data });
    assertPlatformAccountOwnedByUser(account, userId);
    await removeDisconnectedBannerPlatform(userId, platformKey);
    const syncOutcome = await runSyncForPlatformAccount(account);
    const fresh = await db.platformAccount.findUniqueOrThrow({ where: { id: account.id } });
    assertPlatformAccountOwnedByUser(fresh, userId);
    return NextResponse.json({
      success: true,
      account: {
        id: fresh.id,
        platform: fresh.platform,
        displayName: fresh.displayName,
        syncStatus: fresh.syncStatus,
      },
      ...(syncOutcome.ok ? { sync: syncOutcome.result } : { syncError: syncOutcome.error }),
    });
  } catch (err) {
    if (err instanceof PlatformAccountScopeError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Connection failed";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
