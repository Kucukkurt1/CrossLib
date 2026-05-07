"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { Gamepad2, Layers, Loader2, Plus, Search, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { PLATFORM_META } from "@/lib/platforms";
import { absoluteImageUrl, cn } from "@/lib/utils";
import type { Platform } from "@prisma/client";

const searchInputClass =
  "h-12 rounded-xl border-border/50 bg-background/50 pl-10 pr-10 text-[15px] shadow-[inset_0_1px_2px_hsl(0,0%,0%,0.15)] backdrop-blur-md transition-all placeholder:text-muted-foreground/70 focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/20";

const platformSelectClass =
  "h-12 w-full rounded-xl border-2 border-primary/35 bg-background/90 text-base font-semibold shadow-md shadow-black/20 transition-all hover:border-primary/50 hover:bg-background focus:ring-2 focus:ring-primary/25 data-[state=open]:border-primary/55 data-[state=open]:ring-2 data-[state=open]:ring-primary/20";

interface SearchResult {
  igdbId: number;
  name: string;
  slug: string;
  coverUrl: string | null;
  releaseYear: number | null;
  genres: string[];
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: () => void;
  /** Only platforms the user has linked in Connect — manual adds are scoped to these. */
  connectedPlatforms: Platform[];
}

function genreLine(r: SearchResult): string {
  if (!r.genres.length) return "";
  return r.genres.slice(0, 2).join(" · ");
}

const MAX_QUEUE = 80;

export function AddGameDialog({ open, onOpenChange, onAdded, connectedPlatforms }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [queue, setQueue] = useState<SearchResult[]>([]);
  const [platform, setPlatform] = useState<Platform>(() => connectedPlatforms[0] ?? "OTHER");
  const [adding, setAdding] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const queueListRef = useRef<HTMLDivElement>(null);

  const reset = useCallback(() => {
    setQuery("");
    setResults([]);
    setQueue([]);
  }, []);

  useEffect(() => {
    if (!open) {
      debounceRef.current = null;
      reset();
      return;
    }
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [open, reset]);

  useEffect(() => {
    if (connectedPlatforms.length === 0) return;
    setPlatform((prev) => (connectedPlatforms.includes(prev) ? prev : connectedPlatforms[0]!));
  }, [connectedPlatforms]);

  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.length < 2) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/library/search?q=${encodeURIComponent(query)}`);
        const data = (await res.json()) as { games: SearchResult[] };
        setResults(data.games ?? []);
      } finally {
        setSearching(false);
      }
    }, 400);
  }, [query, open]);

  const addToQueue = (r: SearchResult) => {
    if (queue.length >= MAX_QUEUE) {
      toast.error(`Add at most ${MAX_QUEUE} games at once.`);
      return;
    }
    if (queue.some((q) => q.igdbId === r.igdbId)) {
      toast.message("Already in the list", { description: r.name });
      return;
    }
    setQueue((q) => [...q, r]);
  };

  const removeFromQueue = (igdbId: number) => {
    setQueue((q) => q.filter((x) => x.igdbId !== igdbId));
  };

  async function handleAddAll() {
    if (queue.length === 0) return;
    setAdding(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: queue.map((r) => ({ igdbId: r.igdbId, platform })),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        results?: { added: number; failed: { igdbId: number; error: string }[]; truncated?: boolean };
      };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to add games");
        return;
      }
      const { added, failed, truncated } = data.results ?? { added: 0, failed: [] };
      if (truncated) {
        toast.message("List trimmed", { description: `Only the first ${MAX_QUEUE} rows were sent.` });
      }
      if (added > 0) {
        toast.success(`${added} game${added === 1 ? "" : "s"} added to your library`);
      }
      if (failed.length > 0) {
        toast.error(`${failed.length} could not be added`, {
          description: failed.slice(0, 3).map((f) => `#${f.igdbId}: ${f.error}`).join(" · "),
        });
      }
      onAdded();
      onOpenChange(false);
      reset();
    } finally {
      setAdding(false);
    }
  }

  const canSearch = query.length >= 2;
  const showEmptyHint = query.length < 2;
  const showNoHits = canSearch && !searching && results.length === 0;
  const canSubmit = connectedPlatforms.length > 0 && queue.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex h-[min(90vh,880px)] w-full max-w-4xl flex-col gap-0 overflow-hidden p-0",
          "border-border/40 bg-card sm:rounded-xl"
        )}
      >
        <div className="shrink-0 border-b border-border/30 px-5 pb-3 pt-4 sm:px-6 sm:pt-5">
          <DialogHeader className="space-y-1.5 text-left">
            <DialogTitle className="text-base font-semibold sm:text-lg">Add games</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Search, tap rows to add them to the list, pick one platform, then send all at once.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden border-b border-border/20 lg:grid-cols-2">
          {/* Arama + sonuçlar */}
          <div className="flex min-h-0 flex-col border-border/20 px-4 py-3 sm:px-5 sm:py-4 lg:border-r">
            <div className="group relative shrink-0">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary/80"
                strokeWidth={2}
              />
              <Input
                ref={searchInputRef}
                id="add-game-search"
                placeholder="Search (at least 2 letters)…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={searchInputClass}
                autoComplete="off"
              />
              {searching && (
                <Loader2
                  className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary/80"
                  aria-hidden
                />
              )}
              <label htmlFor="add-game-search" className="sr-only">
                Search games
              </label>
            </div>

            <p className="mt-2 text-[11px] text-muted-foreground">
              Each click adds a title to the list on the right — you can add many, then submit once.
            </p>

            <div
              className="mt-2 min-h-[180px] flex-1 overflow-y-auto overscroll-contain pr-0.5 lg:min-h-[240px] lg:max-h-[min(50vh,420px)]"
              role="listbox"
              aria-label="Search results"
            >
              {showEmptyHint ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Type a name to search.</p>
              ) : searching ? (
                <div className="flex flex-col items-center justify-center gap-2 py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary/60" />
                  <p className="text-xs text-muted-foreground">Searching…</p>
                </div>
              ) : showNoHits ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No results. Try another name.</p>
              ) : (
                <ul className="m-0 flex flex-col gap-0 p-0">
                  {results.map((r) => {
                    const cover = absoluteImageUrl(r.coverUrl);
                    const inQueue = queue.some((q) => q.igdbId === r.igdbId);
                    return (
                      <li key={r.igdbId} className="list-none">
                        <button
                          type="button"
                          role="option"
                          onClick={() => addToQueue(r)}
                          className={cn(
                            "flex w-full items-center gap-3 border-b border-border/20 py-2.5 text-left last:border-0",
                            inQueue
                              ? "bg-primary/5 hover:bg-primary/8"
                              : "hover:bg-muted/30"
                          )}
                        >
                          <div className="relative h-12 w-9 shrink-0 overflow-hidden rounded-sm bg-muted">
                            {cover ? (
                              <Image src={cover} alt="" fill className="object-cover" sizes="36px" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center">
                                <Gamepad2 className="h-4 w-4 text-muted-foreground/35" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1 pr-1">
                            <p className="line-clamp-2 text-sm font-medium leading-snug">{r.name}</p>
                            <p className="line-clamp-1 text-xs text-muted-foreground">
                              {r.releaseYear != null ? r.releaseYear : "—"}
                              {genreLine(r) ? ` · ${genreLine(r)}` : ""}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium",
                              inQueue
                                ? "bg-primary/15 text-primary"
                                : "bg-muted/80 text-muted-foreground"
                            )}
                          >
                            {inQueue ? "In list" : "Add"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Sıra — mobilde altta, scroll */}
          <div className="flex min-h-[200px] flex-col border-t border-border/20 bg-muted/5 px-4 py-3 sm:px-5 sm:py-4 lg:min-h-0 lg:border-t-0">
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                To add{" "}
                <span className="font-mono text-xs font-normal text-muted-foreground">({queue.length})</span>
              </h3>
              {queue.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground"
                  onClick={() => {
                    setQueue([]);
                    queueListRef.current?.scrollTo(0, 0);
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
            <div
              ref={queueListRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border border-border/30 bg-background/40 p-1.5"
            >
              {queue.length === 0 ? (
                <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                  Nothing queued yet. Search on the left and click games to list them here.
                </p>
              ) : (
                <ol className="m-0 flex list-none flex-col gap-0 p-0">
                  {queue.map((r, idx) => {
                    const cover = absoluteImageUrl(r.coverUrl);
                    return (
                      <li
                        key={r.igdbId}
                        className="group flex items-center gap-2.5 border-b border-border/15 py-2 pl-0.5 pr-0 last:border-0"
                      >
                        <span className="w-4 shrink-0 text-center text-[10px] text-muted-foreground">
                          {idx + 1}
                        </span>
                        <div className="relative h-9 w-7 shrink-0 overflow-hidden rounded bg-muted">
                          {cover ? (
                            <Image src={cover} alt="" fill className="object-cover" sizes="28px" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <Gamepad2 className="h-3 w-3 text-muted-foreground/40" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-medium leading-tight">{r.name}</p>
                          {r.releaseYear != null && (
                            <p className="text-[10px] text-muted-foreground">{r.releaseYear}</p>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0 text-muted-foreground opacity-60 hover:opacity-100"
                          onClick={() => removeFromQueue(r.igdbId)}
                          aria-label={`Remove ${r.name}`}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 space-y-4 border-t border-border/30 bg-background/40 px-5 py-5 sm:px-6">
          <div className="space-y-3 rounded-xl border border-primary/25 bg-gradient-to-b from-primary/[0.09] via-background/80 to-background/60 p-4 shadow-[inset_0_1px_0_0_hsl(199_90%_55%/0.08)] ring-1 ring-primary/10 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                <Layers className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <Label
                  htmlFor="add-game-platform"
                  className="text-base font-semibold leading-tight text-foreground sm:text-[1.05rem]"
                >
                  Store / platform
                </Label>
                <p className="text-xs leading-snug text-muted-foreground sm:text-[0.8125rem]">
                  {connectedPlatforms.length === 0
                    ? "Link at least one store on Connect to choose where manual adds go."
                    : "Every game in your queue above will be added under this linked store. Change it before you submit."}
                </p>
                {connectedPlatforms.length === 0 ? (
                  <Button asChild variant="ctaSubtle" size="sm" className="mt-2 w-full sm:w-auto">
                    <Link href="/connect">Go to Connect</Link>
                  </Button>
                ) : null}
              </div>
            </div>
            {connectedPlatforms.length > 0 ? (
              <Select value={platform} onValueChange={(v) => setPlatform(v as Platform)}>
                <SelectTrigger id="add-game-platform" className={platformSelectClass} aria-label="Choose store or platform">
                  <SelectValue placeholder="Select platform" />
                </SelectTrigger>
                <SelectContent>
                  {connectedPlatforms.map((p) => (
                    <SelectItem key={p} value={p}>
                      {PLATFORM_META[p].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>
          <Button
            type="button"
            variant="cta"
            className="h-12 w-full gap-2 text-base font-medium"
            onClick={handleAddAll}
            disabled={!canSubmit || adding}
          >
            {adding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" strokeWidth={2.2} />
            )}
            {queue.length === 0
              ? "Add to library"
              : `Add ${queue.length} game${queue.length === 1 ? "" : "s"} to library`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
