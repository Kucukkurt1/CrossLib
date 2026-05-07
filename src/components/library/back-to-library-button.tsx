"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * "Back to Library" navigation control.
 *
 * Going through `router.back()` (instead of a hardcoded `/library` link) keeps
 * the previous library state intact: search text, platform filter, page number
 * etc. all live in the URL on the library page, and `router.back()` simply
 * restores that exact URL from history.
 *
 * If the user landed on the detail page directly (no prior history — e.g.
 * shared link, refresh after a hard reload), we fall back to a plain
 * `/library` push so the button always does something useful.
 */
export function BackToLibraryButton() {
  const router = useRouter();
  const [hasHistory, setHasHistory] = useState(false);

  useEffect(() => {
    setHasHistory(window.history.length > 1);
  }, []);

  const onClick = () => {
    if (hasHistory) router.back();
    else router.push("/library");
  };

  return (
    <Button variant="ghost" size="sm" className="gap-2 mb-6 -ml-2" onClick={onClick}>
      <ArrowLeft className="h-4 w-4" />
      Back to Library
    </Button>
  );
}
