"use client";

import { useState } from "react";
import { Gamepad2 } from "lucide-react";

interface GameCoverProps {
  src: string | null | undefined;
  alt: string;
  steamAppId?: string | null;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

function buildFallbacks(src: string | null | undefined, steamAppId: string | null | undefined): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  const add = (url: string) => {
    if (!seen.has(url)) { seen.add(url); urls.push(url); }
  };

  if (src) add(src);

  if (steamAppId) {
    // Portrait formats (best for 3:4 cards)
    add(`https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/library_600x900.jpg`);
    add(`https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/library_600x900_2x.jpg`);
    // Landscape fallback (always exists for games with store pages)
    add(`https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/header.jpg`);
    add(`https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/capsule_616x353.jpg`);
  }

  return urls;
}

export function GameCover({ src, alt, steamAppId, className, priority }: GameCoverProps) {
  const fallbacks = buildFallbacks(src, steamAppId);
  const [idx, setIdx] = useState(0);

  const current = fallbacks[idx];

  if (!current) {
    return (
      <div className={`absolute inset-0 flex flex-col items-center justify-center bg-muted gap-1 ${className ?? ""}`}>
        <Gamepad2 className="h-8 w-8 text-muted-foreground/30" />
        <span className="text-[10px] text-muted-foreground/50 px-2 text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={current}
      src={current}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setIdx((i) => i + 1)}
      className={`absolute inset-0 w-full h-full object-cover ${className ?? ""}`}
    />
  );
}
