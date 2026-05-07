"use client";

import { useEffect, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { Loader2, Save, Sparkles, HelpCircle, Languages, Music4, Building2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AutosizeTextarea } from "@/components/ui/autosize-textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { useLocale } from "@/components/locale-provider";
import { STARFIEL_VARIANT_ORDER, coerceStarfieldSetting, type StarfieldCanvasVariant } from "@/lib/starfield-variant";
import type { Locale } from "@/lib/i18n";
import { faqItems, settingsCopy, starfieldLabel } from "@/lib/i18n";
import { readZenMusicAlwaysOff, ZEN_MUSIC_STORAGE_ALWAYS_OFF } from "@/components/zen-ambient-audio";

const CsvImportCard = dynamic(
  () => import("@/components/settings/csv-import-card").then((m) => m.CsvImportCard),
  {
    loading: () => (
      <Card className="neon-card">
        <CardContent className="h-28 animate-pulse rounded-xl bg-white/[0.03]" />
      </Card>
    ),
    ssr: false,
  }
);

export interface SettingsData {
  user: { name: string | null; email: string | null; image: string | null; createdAt: string };
  prefs: {
    pickerIncludeNeverPlayed: boolean;
    starfieldVariant: string;
  } | null;
}

function broadcastStarfield(v: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("crosslib-starfield-variant", { detail: v }));
  }
}

export function SettingsClient({ initialData }: { initialData: SettingsData }) {
  const { locale, setLocale } = useLocale();
  const s = settingsCopy[locale];

  const [data, setData] = useState<SettingsData>(initialData);
  const [name, setName] = useState(initialData.user.name ?? "");
  const [pickerIncludeNeverPlayed, setPickerIncludeNeverPlayed] = useState(
    initialData.prefs?.pickerIncludeNeverPlayed ?? true
  );
  const [starfieldVariant, setStarfieldVariant] = useState(() =>
    coerceStarfieldSetting(initialData.prefs?.starfieldVariant ?? "warp")
  );
  const [saving, setSaving] = useState(false);
  const [zenAlwaysOff, setZenAlwaysOff] = useState(false);
  const [contactMessage, setContactMessage] = useState("");
  const [contactSending, setContactSending] = useState(false);

  useEffect(() => {
    setZenAlwaysOff(readZenMusicAlwaysOff());
  }, []);

  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (h === "about" || h === "contact") {
      queueMicrotask(() =>
        document.getElementById(h)?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    }
  }, []);

  async function persistStarfieldChoice(v: StarfieldCanvasVariant) {
    const prev = starfieldVariant;
    setStarfieldVariant(v);
    broadcastStarfield(v);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ starfieldVariant: v }),
      });
      const payload = (await res.json().catch(() => null)) as { success?: boolean } | null;
      const ok = res.ok && payload?.success === true;
      if (!ok) {
        setStarfieldVariant(prev);
        broadcastStarfield(prev);
        toast.error(s.starfieldSaveFailed);
        return;
      }
      setData((d) => ({
        ...d,
        prefs: {
          pickerIncludeNeverPlayed: d.prefs?.pickerIncludeNeverPlayed ?? true,
          starfieldVariant: v,
        },
      }));
    } catch {
      setStarfieldVariant(prev);
      broadcastStarfield(prev);
      toast.error(s.starfieldSaveFailed);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          pickerIncludeNeverPlayed,
        }),
      });
      if (res.ok) {
        toast.success(s.saved);
        setData((d) => ({
          ...d,
          user: { ...d.user, name },
          prefs: {
            pickerIncludeNeverPlayed,
            starfieldVariant: coerceStarfieldSetting(starfieldVariant),
          },
        }));
      } else toast.error(s.saveFailed);
    } finally {
      setSaving(false);
    }
  }

  async function handleContactSubmit(e: FormEvent) {
    e.preventDefault();
    const msg = contactMessage.trim();
    if (!msg) return;
    setContactSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const payload = (await res.json().catch(() => null)) as
        | { ok?: boolean; sent?: boolean; mailto?: string; error?: string }
        | null;
      if (!res.ok || !payload?.ok) {
        toast.error(s.contactSendFailed);
        return;
      }
      if (payload.sent) {
        toast.success(s.contactSent);
        setContactMessage("");
      } else if (payload.mailto) {
        toast.info(s.contactOpenMailApp);
        window.location.href = payload.mailto;
      }
    } catch {
      toast.error(s.contactSendFailed);
    } finally {
      setContactSending(false);
    }
  }

  const faq = faqItems[locale];

  return (
    <div className="container max-w-2xl space-y-8 py-10">
      <PageHeader title={s.pageTitle} description={s.pageDesc} />

      <div className="space-y-6">
        <Card className="neon-card">
          <CardHeader>
            <CardTitle>{s.profileTitle}</CardTitle>
            <CardDescription>{s.profileDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">{s.nickname}</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={s.nicknamePh}
                autoComplete="nickname"
              />
            </div>
            <div className="space-y-1.5">
              <Label>{s.email}</Label>
              <Input value={data.user.email ?? ""} disabled className="opacity-80" />
              <p className="text-[11px] text-muted-foreground">{s.emailNote}</p>
            </div>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="h-9 gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-6 text-sm font-medium shadow-none transition-colors duration-150 hover:border-sky-500/20 hover:bg-sky-500/15"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 opacity-80" />}
              {s.save}
            </Button>
          </CardContent>
        </Card>

        <Card className="neon-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-sky-400/90" />
              {s.backgroundTitle}
            </CardTitle>
            <CardDescription>{s.backgroundDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              {STARFIEL_VARIANT_ORDER.map((opt) => {
                const lbl = starfieldLabel(locale, opt);
                return (
                  <label
                    key={opt}
                    className={`flex cursor-pointer flex-col rounded-xl border p-3 text-left transition-colors ${
                      starfieldVariant === opt
                        ? "border-primary/50 bg-primary/[0.08]"
                        : "border-white/10 bg-black/20 hover:border-white/20"
                    }`}
                  >
                    <input
                      type="radio"
                      name="starfield"
                      className="sr-only"
                      checked={starfieldVariant === opt}
                      onChange={() => void persistStarfieldChoice(opt)}
                    />
                    <span className="text-sm font-medium text-foreground">{lbl.label}</span>
                    <span className="mt-1 text-[11px] leading-snug text-muted-foreground">{lbl.hint}</span>
                  </label>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">{s.backgroundNote}</p>
          </CardContent>
        </Card>

        <Card className="neon-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Languages className="h-5 w-5 text-sky-400/80" aria-hidden />
              {s.languageTitle}
            </CardTitle>
            <CardDescription>{s.languageDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            <Label htmlFor="settings-locale" className="sr-only">
              {s.languageTitle}
            </Label>
            <Select value={locale} onValueChange={(v) => void setLocale(v as Locale)}>
              <SelectTrigger
                id="settings-locale"
                className="h-11 w-full border-white/10 bg-black/25 text-foreground shadow-none hover:bg-black/30 focus:ring-2 focus:ring-sky-500/35 focus:ring-offset-0"
              >
                <SelectValue placeholder={s.langEn} />
              </SelectTrigger>
              <SelectContent className="border-white/10 bg-zinc-950/98 backdrop-blur-md">
                <SelectItem value="en" className="focus:bg-white/10">
                  {s.langEn}
                </SelectItem>
                <SelectItem value="tr" className="focus:bg-white/10">
                  {s.langTr}
                </SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card className="neon-card">
          <CardHeader>
            <CardTitle>{s.pickerTitle}</CardTitle>
            <CardDescription>{s.pickerDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium">{s.pickerNeverPlayed}</p>
                <p className="text-xs text-muted-foreground">{s.pickerNeverPlayedHelp}</p>
              </div>
              <Switch checked={pickerIncludeNeverPlayed} onCheckedChange={setPickerIncludeNeverPlayed} />
            </div>
          </CardContent>
        </Card>

        <CsvImportCard />

        <Card className="neon-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Music4 className="h-5 w-5 text-sky-400/80" aria-hidden />
              {s.zenMusicTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium">{s.zenMusicAlwaysOffLabel}</p>
                <p className="text-xs text-muted-foreground">{s.zenMusicAlwaysOffHelp}</p>
              </div>
              <Switch
                checked={zenAlwaysOff}
                onCheckedChange={(next) => {
                  setZenAlwaysOff(next);
                  try {
                    if (next) localStorage.setItem(ZEN_MUSIC_STORAGE_ALWAYS_OFF, "1");
                    else localStorage.removeItem(ZEN_MUSIC_STORAGE_ALWAYS_OFF);
                  } catch {
                    //
                  }
                  window.dispatchEvent(new Event("crosslib-zen-always-off"));
                }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="neon-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-muted-foreground" />
              {s.faqTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            {faq.map((item) => (
              <details key={item.id} className="rounded-lg border border-white/10 bg-black/15 px-3 py-2">
                <summary className="cursor-pointer font-medium text-foreground">{item.q}</summary>
                <div className="mt-2 space-y-2 text-xs leading-relaxed">
                  {item.a.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </details>
            ))}
          </CardContent>
        </Card>

        <Card id="about" className="neon-card scroll-mt-24">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-sky-400/80" aria-hidden />
              {s.aboutTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed text-muted-foreground">{s.aboutBody}</p>
          </CardContent>
        </Card>

        <Card id="contact" className="neon-card scroll-mt-24">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-sky-400/80" aria-hidden />
              {s.contactTitle}
            </CardTitle>
            <CardDescription>{s.contactDesc}</CardDescription>
          </CardHeader>
          <CardContent className="w-full">
            <form onSubmit={(e) => void handleContactSubmit(e)} className="w-full space-y-3">
              <div className="w-full space-y-1.5">
                <Label htmlFor="contact-msg">{s.contactMessage}</Label>
                <AutosizeTextarea
                  id="contact-msg"
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder={s.contactMessagePh}
                  required
                  minHeightPx={120}
                  className="w-full border-white/10 bg-black/20"
                />
              </div>
              <Button
                type="submit"
                disabled={contactSending}
                className="h-9 gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-6 text-sm font-medium shadow-none transition-colors duration-150 hover:border-sky-500/20 hover:bg-sky-500/15 disabled:opacity-60"
              >
                {contactSending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {contactSending ? s.contactSending : s.contactSubmit}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
