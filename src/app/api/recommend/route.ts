import { NextRequest, NextResponse } from "next/server";
import { getAuthUserId } from "@/server/session";
import { db } from "@/server/db";
import {
  randomPickWithCaseStrip,
  idleReelStrip,
  recommendPickSix,
  recommendPickerPool,
} from "@/lib/recommend";
import { clampPickerPoolSize } from "@/components/recommend/picker-types";
import type { Platform } from "@prisma/client";

export async function POST(req: NextRequest) {
  const userId = await getAuthUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    genres?: string[];
    gameModes?: string[];
    themes?: string[];
    platform?: Platform;
    onlyUnplayed?: boolean;
    maxPlaytimeHours?: number;
    mode?: "random" | "pickSix" | "pool";
    reelPreview?: boolean;
    poolSize?: number;
    caseReelPoolSize?: number;
  };

  const prefs = await db.userPreferences.findUnique({
    where: { userId },
    select: { pickerIncludeNeverPlayed: true },
  });
  let includeNeverPlayed = prefs?.pickerIncludeNeverPlayed ?? true;
  if (body.onlyUnplayed) includeNeverPlayed = true;

  const filters = {
    userId,
    genres: body.genres,
    gameModes: body.gameModes,
    themes: body.themes,
    platform: body.platform,
    onlyUnplayed: body.onlyUnplayed,
    maxPlaytimeHours: body.maxPlaytimeHours,
    includeNeverPlayed,
    ...(body.caseReelPoolSize != null
      ? { caseReelPoolSize: clampPickerPoolSize(body.caseReelPoolSize) }
      : {}),
  };

  if (body.mode === "pickSix") {
    const options = await recommendPickSix(filters);
    return NextResponse.json({ mode: "pickSix", options });
  }

  if (body.mode === "pool") {
    const poolSize = clampPickerPoolSize(body.poolSize);
    const { options, meta } = await recommendPickerPool(filters, poolSize);
    return NextResponse.json({ mode: "pool", options, meta });
  }

  if (body.mode === "random" && body.reelPreview) {
    const strip = await idleReelStrip(filters);
    return NextResponse.json({
      mode: "random",
      reelPreview: true,
      strip: strip ?? [],
    });
  }

  if (body.mode === "random") {
    const data = await randomPickWithCaseStrip(filters);
    if (!data) {
      return NextResponse.json({
        mode: "random",
        result: null,
        strip: [],
        landingIndex: 0,
      });
    }
    return NextResponse.json({
      mode: "random",
      result: data.result,
      strip: data.strip,
      landingIndex: data.landingIndex,
    });
  }

  return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
}
