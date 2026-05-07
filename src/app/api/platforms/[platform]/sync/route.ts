import { NextRequest, NextResponse } from "next/server";
import { getAuthUserId } from "@/server/session";
import { assertPlatformAccountOwnedByUser, PlatformAccountScopeError } from "@/server/platform-scope";
import { runSyncForPlatformAccount } from "@/lib/sync-platform-account";
import { db } from "@/server/db";
import type { Platform } from "@prisma/client";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { platform } = await params;
  const platformKey = platform.toUpperCase() as Platform;
  const body = (await req.json().catch(() => ({}))) as { accountId?: string };

  const account = await db.platformAccount.findFirst({
    where: {
      userId,
      platform: platformKey,
      ...(body.accountId ? { id: body.accountId } : {}),
    },
  });

  if (!account) {
    return NextResponse.json({ error: "Platform account not found. Connect it first." }, { status: 404 });
  }

  try {
    assertPlatformAccountOwnedByUser(account, userId);
  } catch (e) {
    if (e instanceof PlatformAccountScopeError) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }
    throw e;
  }

  const outcome = await runSyncForPlatformAccount(account);
  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: 500 });
  }
  return NextResponse.json({ success: true, result: outcome.result });
}
