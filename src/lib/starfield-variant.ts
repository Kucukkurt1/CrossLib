/** Kept for optional `UserPreferences.starfieldVariant` API validation. */
export type StarFieldVariant = "warp" | "twinkle" | "parallax" | "static";

export type StarfieldCanvasVariant = Exclude<StarFieldVariant, "static">;

export function isStarFieldVariant(s: string): s is StarFieldVariant {
  return s === "warp" || s === "twinkle" || s === "parallax" || s === "static";
}

/** `static` maps to warp on canvas (legacy / minimal). */
export function normalizeStarfieldForCanvas(v: StarFieldVariant): StarfieldCanvasVariant {
  if (v === "twinkle" || v === "parallax") return v;
  return "warp";
}

/** Persisted setting: only the three selectable styles (warp replaces legacy `static`). */
export function coerceStarfieldSetting(s: string): StarFieldVariant {
  if (s === "twinkle" || s === "parallax") return s;
  return "warp";
}

/** Visual order in Settings (labels from i18n `starfieldLabel`). */
export const STARFIEL_VARIANT_ORDER: readonly StarfieldCanvasVariant[] = ["warp", "twinkle", "parallax"];
