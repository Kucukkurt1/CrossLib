import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Locale } from "@/lib/i18n";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPlaytime(minutes: number): string {
  if (!minutes || minutes <= 0) return "0m";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 100) {
    const remainder = minutes % 60;
    return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
  }
  return `${hours}h`;
}

export function formatRelativeDate(
  date: Date | string | null | undefined,
  locale: Locale = "en"
): string {
  if (!date) return locale === "tr" ? "hiç" : "never";
  const d = typeof date === "string" ? new Date(date) : date;
  const diffMs = Date.now() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (locale === "tr") {
    if (diffDays < 1) return "bugün";
    if (diffDays === 1) return "dün";
    if (diffDays < 30) return `${diffDays} gün önce`;
    const months = Math.floor(diffDays / 30);
    if (diffDays < 365) return months <= 1 ? "yaklaşık 1 ay önce" : `${months} ay önce`;
    const years = Math.floor(diffDays / 365);
    return years <= 1 ? "yaklaşık 1 yıl önce" : `${years} yıl önce`;
  }
  if (diffDays < 1) return "today";
  if (diffDays === 1) return "yesterday";
  if (diffDays < 30) return `${diffDays} days ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
  return `${Math.floor(diffDays / 365)} years ago`;
}

/** Absolute date/time in an IANA timezone (default Europe/Istanbul). */
export function formatDateTimeInTimeZone(
  date: Date | string | null | undefined,
  timeZone: string = "Europe/Istanbul",
  locale: string = "tr-TR"
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

/**
 * IGDB (and others) often return protocol-relative URLs (`//host/...`).
 * `next/image` requires an absolute URL with `https:` or `http:`.
 */
export function absoluteImageUrl(url: string | null | undefined): string | null {
  if (url == null || typeof url !== "string") return null;
  const u = url.trim();
  if (!u) return null;
  if (u.startsWith("//")) return `https:${u}`;
  return u;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Safe JSON parse for fetch responses — avoids crash when body is empty or non-JSON (e.g. HTML error pages). */
export async function parseResponseJson<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}
