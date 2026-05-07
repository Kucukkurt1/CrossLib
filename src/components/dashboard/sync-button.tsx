"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { Platform } from "@prisma/client";
import { isManualLibraryPlatform } from "@/lib/platforms";

interface Props {
  accountId: string;
  platform: Platform;
}

export function SyncButton({ accountId, platform }: Props) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const manualSource = isManualLibraryPlatform(platform);

  async function handleSync() {
    setLoading(true);
    try {
      const res = await fetch(`/api/platforms/${platform.toLowerCase()}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId }),
      });
      const data = (await res.json()) as { result?: { added: number; updated: number; errors: string[] }; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Sync failed");
      } else {
        const r = data.result!;
        if (manualSource) {
          toast.success(
            `Sync complete: ${r.updated} ${r.updated === 1 ? "entry" : "entries"} tied to this source. No store API — add games from Library or Settings → CSV.`
          );
        } else {
          toast.success(
            `Sync complete: ${r.added} added, ${r.updated} updated${r.errors.length ? ` (${r.errors.length} errors)` : ""}`
          );
        }
        router.refresh();
      }
    } catch {
      toast.error("Network error during sync");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleSync}
      disabled={loading}
      className="gap-1.5"
      title={
        manualSource
          ? "Ties existing library rows to this source. Does not download a catalog from the store."
          : "Pull the latest game list from the platform"
      }
    >
      <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
      Sync
    </Button>
  );
}
