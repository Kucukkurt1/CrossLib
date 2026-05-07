export const DASHBOARD_WELCOME_STORAGE_KEY = "crosslib-dashboard-welcome";

function callbackPath(callbackUrl: string): string {
  const t = callbackUrl.trim();
  if (!t) return "";
  if (t.startsWith("/") && !t.startsWith("//")) {
    return (t.split("?")[0] ?? "").split("#")[0] ?? "";
  }
  try {
    return new URL(t).pathname;
  } catch {
    return "";
  }
}

/** Call before hard-navigating to dashboard after sign-up / sign-in to enable the welcome splash + softer reveal. */
export function markDashboardWelcomeTransition(callbackUrl: string): void {
  if (typeof window === "undefined") return;
  const path = callbackPath(callbackUrl);
  if (path === "/dashboard" || path.startsWith("/dashboard/")) {
    sessionStorage.setItem(DASHBOARD_WELCOME_STORAGE_KEY, "1");
  }
}
