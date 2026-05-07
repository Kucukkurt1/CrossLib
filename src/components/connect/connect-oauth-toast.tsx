"use client";

import { useEffect, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { toastPlatformConnected } from "@/lib/platform-connect-toast";

/**
 * /connect?epic=connected | epic=error&msg=... — from Epic OAuth callback redirect.
 */
export function ConnectOauthToasts() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    const epic = sp.get("epic");
    if (!epic) return;
    done.current = true;

    if (epic === "connected") {
      toastPlatformConnected(
        "EPIC",
        "Epic Games connected. Run Sync on the dashboard to import your library."
      );
    } else if (epic === "error") {
      const msg = sp.get("msg");
      toast.error(msg || "Epic connect failed. Try pasting a code, or set NEXT_PUBLIC_APP_URL to this site’s URL.");
    }

    router.replace(pathname, { scroll: false });
  }, [sp, router, pathname]);

  return null;
}
