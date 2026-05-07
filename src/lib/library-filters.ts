/**
 * Library filter options aligned with IGDB `genres.name`, `themes.name`, and `game_modes.name`
 * as stored on `Game` after enrichment (see `src/lib/igdb.ts`).
 */

export const LIBRARY_GENRE_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "Role-playing (RPG)", label: "Role-playing (RPG)" },
  { value: "Shooter", label: "Shooter" },
  { value: "Adventure", label: "Adventure" },
  { value: "Indie", label: "Indie" },
  { value: "Puzzle", label: "Puzzle" },
  { value: "Strategy", label: "Strategy" },
  { value: "Simulator", label: "Simulator" },
  { value: "Platform", label: "Platformer" },
  { value: "Fighting", label: "Fighting" },
  { value: "Racing", label: "Racing" },
  { value: "Sport", label: "Sports" },
  { value: "Card & Board Game", label: "Card & board" },
  { value: "Arcade", label: "Arcade" },
  { value: "MOBA", label: "MOBA" },
  { value: "Point-and-click", label: "Point-and-click" },
  { value: "Real Time Strategy (RTS)", label: "RTS" },
  { value: "Turn-based strategy (TBS)", label: "Turn-based (TBS)" },
  { value: "Tactical", label: "Tactical" },
  { value: "Hack and slash/Beat 'em up", label: "Hack & slash" },
  { value: "Visual Novel", label: "Visual novel" },
];

/** UI labels that used to send wrong IGDB strings — map to canonical genre name. */
const LEGACY_GENRE_ALIASES: Record<string, string> = {
  Simulation: "Simulator",
  Platformer: "Platform",
  Sports: "Sport",
};

export function normalizeLibraryGenreParam(genre: string | null): string | undefined {
  if (!genre || genre === "all") return undefined;
  return LEGACY_GENRE_ALIASES[genre] ?? genre;
}

/** Same mapping for client state / Select value so legacy URLs still match an option. */
export function coerceLibraryGenreState(genre: string): string {
  if (!genre || genre === "all") return "all";
  return LEGACY_GENRE_ALIASES[genre] ?? genre;
}

/**
 * Common IGDB theme names (`themes.name`). Horror / survival are themes, not genres.
 */
export const LIBRARY_THEME_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "Horror", label: "Horror" },
  { value: "Survival", label: "Survival" },
  { value: "Science fiction", label: "Science fiction" },
  { value: "Fantasy", label: "Fantasy" },
  { value: "Historical", label: "Historical" },
  { value: "Stealth", label: "Stealth" },
  { value: "Thriller", label: "Thriller" },
  { value: "Comedy", label: "Comedy" },
  { value: "Drama", label: "Drama" },
  { value: "Non-fiction", label: "Non-fiction" },
  { value: "Open world", label: "Open world" },
  { value: "Sandbox", label: "Sandbox" },
  { value: "Warfare", label: "Warfare" },
  { value: "Mystery", label: "Mystery" },
  { value: "Romance", label: "Romance" },
];

/** IGDB `game_modes.name` values commonly seen in API responses. */
export const LIBRARY_GAME_MODE_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "Single player", label: "Single player" },
  { value: "Multiplayer", label: "Multiplayer" },
  { value: "Co-operative", label: "Co-op" },
  { value: "Split screen", label: "Split screen" },
  { value: "Massively Multiplayer Online (MMO)", label: "MMO" },
  { value: "Battle Royale", label: "Battle royale" },
];
