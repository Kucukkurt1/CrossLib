"use client";

import { useState } from "react";
import { Gamepad2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Platform } from "@prisma/client";
import {
  PLATFORM_SIMPLE_ICON_SLUG,
  platformLogoHex,
  simpleIconCdnUrl,
  simpleIconUnpkgUrl,
} from "@/lib/platform-icon-slug";
import { PLATFORM_META } from "@/lib/platforms";

type Meta = (typeof PLATFORM_META)[Platform];

const logoBox = {
  default: { wrap: "h-14 w-14", img: "h-14 w-14" },
  sm: { wrap: "h-11 w-11", img: "h-9 w-9" },
} as const;

export function ConnectPlatformLogo({
  platform,
  meta,
  connected,
  className,
  size = "default",
}: {
  platform: Platform;
  meta: Meta;
  connected: boolean;
  className?: string;
  size?: "default" | "sm";
}) {
  const { wrap: boxClass, img: imgClass } = logoBox[size];
  const slug = PLATFORM_SIMPLE_ICON_SLUG[platform];
  const [useFallback, setUseFallback] = useState(false);
  const hex = platformLogoHex(platform, meta.color, connected);
  /** XBOX, AMAZON, MICROSOFT_STORE: use local /public brand SVGs (not generic or wrong simple-icons marks). */
  const useLocalBrandLogos =
    platform === "XBOX" || platform === "AMAZON" || platform === "MICROSOFT_STORE";

  if (useLocalBrandLogos) {
    const localSrc =
      platform === "XBOX"
        ? "/platform-logos/xbox.svg"
        : platform === "AMAZON"
          ? "/platform-logos/amazon-games.svg"
          : "/platform-logos/microsoft-store.svg";
    return (
      <div className={cn("relative flex items-center justify-center", boxClass, className)}>
        <img
          src={localSrc}
          alt=""
          className={cn(
            imgClass,
            "object-contain transition-all duration-500",
            connected ? "opacity-100" : "opacity-50"
          )}
          style={
            connected
              ? { filter: `drop-shadow(0 0 12px ${meta.color}90)` }
              : { filter: "saturate(0.5) opacity(0.9)" }
          }
          loading="lazy"
        />
      </div>
    );
  }

  if (slug) {
    const useUnpkg = useFallback;
    const src = useUnpkg ? simpleIconUnpkgUrl(slug) : simpleIconCdnUrl(slug, hex);

    return (
      <div className={cn("relative flex items-center justify-center", className)}>
        <img
          src={src}
          alt=""
          className={cn(imgClass, "object-contain transition-all duration-500")}
          onError={(e) => {
            e.currentTarget.onerror = null;
            if (!useFallback) setUseFallback(true);
          }}
          style={
            useUnpkg
              ? connected
                ? { filter: `drop-shadow(0 0 12px ${meta.color}90) brightness(0) invert(1)` }
                : { filter: "brightness(0) invert(0.55) opacity(0.75)" }
              : connected
                ? { filter: `drop-shadow(0 0 12px ${meta.color}90)` }
                : { opacity: 0.5, filter: "grayscale(1) contrast(0.9)" }
          }
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-2xl border-2 border-dashed transition-all duration-300",
        boxClass,
        connected
          ? "border-sky-400/80 bg-sky-500/10 text-sky-200 shadow-[0_0_24px_-6px_rgba(56,189,248,0.55)]"
          : "border-muted-foreground/25 bg-muted/20 text-muted-foreground opacity-60",
        className
      )}
    >
      <Gamepad2 className={size === "sm" ? "h-5 w-5" : "h-7 w-7"} />
    </div>
  );
}
