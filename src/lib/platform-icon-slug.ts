import type { Platform } from "@prisma/client";

/**
 * simple-icons slugs for https://cdn.simpleicons.org/{slug}/{color}
 */
export const PLATFORM_SIMPLE_ICON_SLUG: Record<Platform, string | null> = {
  STEAM: "steam",
  EPIC: "epicgames",
  // xbox, amazon, microsoft store: use /public/platform-logos/*.svg in Connect (not generic Simple Icons marks)
  XBOX: "xbox",
  GOG: "gogdotcom",
  PSN: "playstation",
  MICROSOFT_STORE: null,
  AMAZON: "amazon",
  EA: "ea",
  UBISOFT: "ubisoft",
  OTHER: null,
};

export const PLATFORM_LOGO_INACTIVE_HEX = "64748b";

export const PLATFORM_LOGO_HEX_OVERRIDE: Partial<Record<Platform, string>> = {
  EPIC: "E0E0E0",
};

export function platformLogoHex(
  platform: Platform,
  brandColor: string,
  connected: boolean
): string {
  if (!connected) return PLATFORM_LOGO_INACTIVE_HEX;
  const o = PLATFORM_LOGO_HEX_OVERRIDE[platform];
  if (o) return o;
  return brandColor.replace("#", "");
}

/** Coloured / grey icon — visible on dark UI (unlike raw black SVGs from npm). */
export function simpleIconCdnUrl(slug: string, colorHex6: string): string {
  return `https://cdn.simpleicons.org/${slug}/${colorHex6}`;
}

/** Unpkg raw SVG (fallback if CDN 404) — will be styled for contrast in the component. */
export function simpleIconUnpkgUrl(slug: string): string {
  return `https://unpkg.com/simple-icons@11.10.0/icons/${slug}.svg`;
}
