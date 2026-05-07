import { NextRequest, NextResponse } from "next/server";
import { getAuthSession } from "@/server/auth";
import { db } from "@/server/db";
import { isStarFieldVariant } from "@/lib/starfield-variant";
import { isLocale } from "@/lib/i18n";
import type { Platform } from "@prisma/client";
import { PLATFORM_META } from "@/lib/platforms";

function sanitizeStatsPlatforms(raw: unknown): Platform[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const set = new Set(Object.keys(PLATFORM_META) as Platform[]);
  return raw.filter((p): p is Platform => typeof p === "string" && set.has(p as Platform));
}

export async function GET() {
  const session = await getAuthSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [prefs, user] = await Promise.all([
    db.userPreferences.findUnique({ where: { userId: session.user.id } }),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, email: true, image: true, createdAt: true },
    }),
  ]);

  return NextResponse.json({ prefs, user });
}

export async function PATCH(req: NextRequest) {
  const session = await getAuthSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    name?: string;
    defaultGameModes?: string[];
    starfieldVariant?: string;
    statsPlaytimePlatforms?: Platform[];
    pickerIncludeNeverPlayed?: boolean;
    locale?: string;
  };

  const localePatch = body.locale !== undefined && isLocale(body.locale) ? { locale: body.locale } : {};
  const statsPlatformsPatch =
    body.statsPlaytimePlatforms !== undefined
      ? { statsPlaytimePlatforms: sanitizeStatsPlatforms(body.statsPlaytimePlatforms) ?? [] }
      : {};

  const starfieldPatch =
    body.starfieldVariant !== undefined && isStarFieldVariant(body.starfieldVariant)
      ? { starfieldVariant: body.starfieldVariant }
      : {};

  const pickerPatch =
    body.pickerIncludeNeverPlayed !== undefined
      ? { pickerIncludeNeverPlayed: body.pickerIncludeNeverPlayed }
      : {};

  const [user, prefs] = await Promise.all([
    body.name !== undefined
      ? db.user.update({ where: { id: session.user.id }, data: { name: body.name } })
      : Promise.resolve(null),
    db.userPreferences.upsert({
      where: { userId: session.user.id },
      update: {
        ...(body.defaultGameModes ? { defaultGameModes: body.defaultGameModes } : {}),
        ...statsPlatformsPatch,
        ...starfieldPatch,
        ...pickerPatch,
        ...localePatch,
      },
      create: {
        userId: session.user.id,
        preferLessPlayed: true,
        pickerIncludeNeverPlayed: body.pickerIncludeNeverPlayed ?? true,
        defaultGameModes: body.defaultGameModes ?? [],
        hiddenGameIds: [],
        statsPlaytimePlatforms: statsPlatformsPatch.statsPlaytimePlatforms ?? [],
        locale: body.locale && isLocale(body.locale) ? body.locale : "en",
        ...starfieldPatch,
      },
    }),
  ]);

  return NextResponse.json({ success: true, user, prefs });
}
