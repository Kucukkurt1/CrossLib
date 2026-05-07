"use client";

import { useRef, useState } from "react";
import Papa from "papaparse";
import { Upload, Loader2, CheckCircle2, AlertCircle, FileText, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AutosizeTextarea } from "@/components/ui/autosize-textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useLocale } from "@/components/locale-provider";
import { csvCopy } from "@/lib/i18n";

const CSV_PLATFORMS = [
  "STEAM",
  "EPIC",
  "GOG",
  "XBOX",
  "PSN",
  "MICROSOFT_STORE",
  "AMAZON",
  "EA",
  "UBISOFT",
  "OTHER",
] as const;

async function postRows(rows: Record<string, string>[]) {
  const res = await fetch("/api/library/csv", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows }),
  });
  const json = (await res.json()) as { results?: { added: number; skipped: number; errors: string[] }; error?: string };
  if (!res.ok) throw new Error(json.error ?? "Import failed");
  return json.results!;
}

export function CsvImportCard() {
  const { locale } = useLocale();
  const c = csvCopy[locale];
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [pasteLoading, setPasteLoading] = useState(false);
  const [result, setResult] = useState<{ added: number; skipped: number; errors: string[] } | null>(null);
  const [pasteText, setPasteText] = useState("");
  const [pastePlatform, setPastePlatform] = useState<string>("STEAM");

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setResult(null);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async ({ data }) => {
        try {
          const results = await postRows(data);
          setResult(results);
          toast.success(c.toastAdded(results.added));
        } catch (err) {
          toast.error(err instanceof Error ? err.message : c.toastErr);
        } finally {
          setLoading(false);
          if (inputRef.current) inputRef.current.value = "";
        }
      },
      error: () => {
        toast.error(c.parseErr);
        setLoading(false);
      },
    });
  }

  async function handlePasteImport() {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      toast.error(c.pasteEmpty);
      return;
    }
    if (lines.length > 500) {
      toast.error(c.pasteMax);
      return;
    }

    setPasteLoading(true);
    setResult(null);
    try {
      const rows = lines.map((name) => ({ name, platform: pastePlatform }));
      const results = await postRows(rows);
      setResult(results);
      toast.success(c.toastAdded(results.added));
      setPasteText("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : c.toastErr);
    } finally {
      setPasteLoading(false);
    }
  }

  return (
    <Card className="neon-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          {c.title}
        </CardTitle>
        <CardDescription className="text-muted-foreground">{c.descLead}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" className="h-9 gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-4 text-sm font-medium text-foreground shadow-none transition-colors duration-150 hover:border-sky-500/20 hover:bg-sky-500/15" asChild>
            <a href="/crosslib-library-import-template.csv" download>
              <Download className="h-4 w-4 opacity-80" />
              {c.downloadTemplate}
            </a>
          </Button>
        </div>

        <input ref={inputRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
        <Button
          variant="ghost"
          onClick={() => inputRef.current?.click()}
          disabled={loading || pasteLoading}
          className="h-9 gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-4 text-sm font-medium text-foreground shadow-none transition-colors duration-150 hover:border-sky-500/20 hover:bg-sky-500/15"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 opacity-80" />}
          {loading ? c.uploading : c.upload}
        </Button>

        <div className="w-full space-y-3 rounded-xl border border-dashed border-white/15 bg-black/20 p-4">
          <p className="text-sm font-medium text-foreground">{c.pasteSectionTitle}</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{c.pasteHelp}</p>
          <div className="w-full max-w-full space-y-1.5">
            <Label htmlFor="paste-platform" className="text-xs">
              {c.platformLabel}
            </Label>
            <Select value={pastePlatform} onValueChange={setPastePlatform}>
              <SelectTrigger id="paste-platform" className="w-full max-w-md border-white/10 bg-black/20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CSV_PLATFORMS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <AutosizeTextarea
            placeholder={c.pastePlaceholder}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            minHeightPx={112}
            className="w-full max-w-full border-white/10 bg-black/20 font-mono text-sm"
          />
          <Button
            type="button"
            onClick={handlePasteImport}
            disabled={pasteLoading || loading || !pasteText.trim()}
            variant="ghost"
            className="h-9 gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-4 text-sm font-medium text-foreground shadow-none transition-colors duration-150 hover:border-sky-500/20 hover:bg-sky-500/15 disabled:opacity-50"
          >
            {pasteLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {c.importList}
          </Button>
        </div>

        {result && (
          <div className="rounded-lg border border-white/10 bg-black/25 p-3 text-sm">
            <div className="flex items-center gap-2 text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {result.added} {c.added}
            </div>
            {result.skipped > 0 && (
              <div className="mt-1 flex items-center gap-2 text-muted-foreground">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {result.skipped} {c.skipped}
              </div>
            )}
            {result.errors.slice(0, 4).map((e, i) => (
              <p key={i} className="mt-1 text-xs text-destructive">
                {e}
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
