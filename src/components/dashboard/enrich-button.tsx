"use client";

import { useState } from "react";
import { Sparkles, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function EnrichButton() {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleEnrich() {
    setLoading(true);
    setDone(false);
    try {
      const res = await fetch("/api/platforms/enrich", { method: "POST" });
      const data = (await res.json()) as { message?: string; enriched?: number; failed?: number; error?: string; failedGames?: string[] };
      if (!res.ok) {
        toast.error(data.error ?? "Enrichment failed");
      } else {
        setDone(true);
        toast.success(data.message ?? `${data.enriched} games enriched`);
        if (data.failedGames?.length) {
          console.log("Not found on IGDB:", data.failedGames);
        }
        setTimeout(() => window.location.reload(), 1500);
      }
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-2"
      onClick={handleEnrich}
      disabled={loading || done}
    >
      {loading ? (
        <><Loader2 className="h-4 w-4 animate-spin" /> Enriching...</>
      ) : done ? (
        <><Check className="h-4 w-4 text-green-500" /> Done!</>
      ) : (
        <><Sparkles className="h-4 w-4" /> Enrich with IGDB</>
      )}
    </Button>
  );
}
