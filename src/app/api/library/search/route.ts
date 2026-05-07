import { NextRequest, NextResponse } from "next/server";
import { searchIgdbGames } from "@/lib/igdb";
import { absoluteImageUrl } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q") ?? "";
  if (query.length < 2) return NextResponse.json({ games: [] });

  try {
    const games = await searchIgdbGames(query, 20);
    return NextResponse.json({
      games: games.map((g) => ({
        igdbId: g.id,
        name: g.name,
        slug: g.slug,
        coverUrl: absoluteImageUrl(g.cover?.url?.replace("t_thumb", "t_cover_small") ?? null),
        releaseYear: g.first_release_date ? new Date(g.first_release_date * 1000).getFullYear() : null,
        genres: (g.genres ?? []).map((x) => x.name),
      })),
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "IGDB error" }, { status: 502 });
  }
}
