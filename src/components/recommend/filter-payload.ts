export function filterPayload(genre: string, theme: string, onlyUnplayed: boolean) {
  return {
    genres: genre !== "all" ? [genre] : undefined,
    themes: theme !== "all" ? [theme] : undefined,
    onlyUnplayed: onlyUnplayed || undefined,
  };
}
