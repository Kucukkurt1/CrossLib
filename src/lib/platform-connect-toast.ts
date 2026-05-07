import { toast } from "sonner";

const WINDOW_MS = 10_000;

type Kind = "connect" | "disconnect";

const buckets = new Map<string, Partial<Record<Kind, number>>>();

function showThrottled(platformKey: string, kind: Kind, message: string) {
  const now = Date.now();
  const b = buckets.get(platformKey) ?? {};
  const last = b[kind] ?? 0;
  if (now - last < WINDOW_MS) return;
  buckets.set(platformKey, { ...b, [kind]: now });
  toast.success(message);
}

/** At most one success toast per platform per 10s for connect. */
export function toastPlatformConnected(platformKey: string, message: string) {
  showThrottled(platformKey, "connect", message);
}

/** At most one success toast per platform per 10s for disconnect. */
export function toastPlatformDisconnected(platformKey: string, message: string) {
  showThrottled(platformKey, "disconnect", message);
}
