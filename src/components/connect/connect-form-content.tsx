"use client";

import { useState } from "react";
import { ExternalLink, Loader2, Check, Unplug, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { Platform } from "@prisma/client";
import type { PLATFORM_META } from "@/lib/platforms";
import { getEpicJsonResponseLoginUrl } from "@/lib/platforms/epic-public-urls";
import { normalizeEpicAuthCodeInput } from "@/lib/platforms/epic-auth-code-parse";
import { normalizeGogAuthCodeInput } from "@/lib/platforms/gog-auth-code-parse";
import {
  toastPlatformConnected,
  toastPlatformDisconnected,
} from "@/lib/platform-connect-toast";

type Meta = (typeof PLATFORM_META)[Platform];

export interface ConnectAccount {
  id: string;
  platform: string;
  displayName: string | null;
}

const FIELD_CONFIG: Record<
  Meta["connectType"],
  { label: string; placeholder: string; field: string; type?: string; hint: string }
> = {
  id: {
    label: "Steam ID / Profile URL",
    placeholder: "76561198xxxxxxxxx or https://steamcommunity.com/id/name",
    field: "steamId",
    hint: "Paste your Steam profile URL or 17-digit Steam ID.",
  },
  authcode: {
    label: "Auth Code",
    placeholder: 'Paste the code from the "authorizationCode" field',
    field: "authCode",
    hint: 'Click "Open login page", log in, then copy the code shown.',
  },
  oauth: {
    label: "Access Token (after OAuth)",
    placeholder: "Paste the token from the OAuth callback",
    field: "accessToken",
    hint: "Click 'Authorize' to start the OAuth flow, then paste the token.",
  },
  manual: {
    label: "",
    placeholder: "",
    field: "",
    hint:
      "There is no supported store API, so CrossLib cannot pull your purchases automatically. Add games from Library (via +), or bulk-import at Settings → CSV & bulk import.",
  },
};

export function getFieldHintForPlatform(meta: Meta, platform?: Platform): string {
  if (platform === "EPIC" && meta.connectType === "authcode") return "";
  if (platform === "STEAM" && meta.connectType === "id") return "";
  if (platform === "GOG" && meta.connectType === "authcode") return "";
  return FIELD_CONFIG[meta.connectType].hint;
}

/** Steam — üst diyalog: resmi bilgilendirme. */
export function SteamConnectBrief() {
  return (
    <div className="space-y-2 text-left text-xs leading-relaxed text-muted-foreground sm:text-sm">
      <p className="text-foreground/95">
        CrossLib, <strong className="font-medium text-foreground">Steam hesap şifrenizi talep etmemektedir</strong>.
        Kütüphanenizin eşleştirilmesi için herkese açık{" "}
        <strong className="font-medium text-foreground">Steam profil adresinizin</strong> veya{" "}
        <strong className="font-medium text-foreground">on yedi haneli Steam kimliğinizin</strong> girilmesi
        yeterlidir.
      </p>
      <ul className="list-disc space-y-1.5 pl-4">
        <li>
          Profil sayfanızı tarayıcıda açınız ve adres çubuğundaki tam URL&apos;yi kopyalayınız (
          <code className="rounded bg-muted/70 px-1 text-[0.7rem]">steamcommunity.com/id/…</code> veya{" "}
          <code className="rounded bg-muted/70 px-1 text-[0.7rem]">…/profiles/76561198…</code>).
        </li>
        <li>
          Alternatif olarak yalnızca{" "}
          <code className="rounded bg-muted/70 px-1 text-[0.7rem]">76561198…</code> biçimindeki sayısal kimliği
          girebilirsiniz.
        </li>
      </ul>
    </div>
  );
}

/** Epic: yetkilendirme kodu ve açık rıza. */
function EpicAuthConsentNote({
  acknowledged,
  onAcknowledge,
}: {
  acknowledged: boolean;
  onAcknowledge: () => void;
}) {
  return (
    <aside className="rounded-lg border border-violet-500/25 bg-violet-500/[0.08] px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
      <p className="font-semibold text-foreground/90">Erişim bilgisi ve açık rıza</p>
      <p className="mt-1.5">
        <strong className="text-foreground/85">Yetkilendirme kodu</strong>{" "}
        <span className="text-foreground/75">(authorization code)</span>, Epic Games tarafından hesabınız adına verilen{" "}
        <strong className="text-foreground/85">geçici bir erişim belgesidir</strong>; hesap şifrenizle
        karıştırılmamalıdır. CrossLib, bu kodu yalnızca Epic Games oyun kütüphanenizin okunması ve hizmet kapsamında
        senkronizasyonu amacıyla kullanır. Kişisel verileriniz, 6698 sayılı Kişisel Verilerin Korunması
        Kanunu ve ilgili mevzuata uygun olarak işlenir; ayrıntılar{" "}
        <strong className="text-foreground/85">Gizlilik Politikası</strong> üzerinden duyurulacaktır. Bağlantı
        işlemini tamamlamanız, söz konusu veri işleme faaliyetine ilişkin{" "}
        <strong className="text-foreground/85">açık rızanızın</strong> verildiği anlamına gelir.
      </p>
      <div className="mt-3">
        {!acknowledged ? (
          <Button type="button" variant="secondary" size="sm" className="w-full text-xs" onClick={onAcknowledge}>
            Okudum onaylıyorum
          </Button>
        ) : (
          <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Onaylandı
          </p>
        )}
      </div>
    </aside>
  );
}

/** GOG — yönlendirme URL’si veya kod; boş görünen sayfa beklenen olabilir. */
export function GogConnectInstruction() {
  return (
    <div className="space-y-3 text-left text-xs leading-relaxed text-muted-foreground sm:text-sm">
      <p className="text-foreground/95">
        CrossLib, <strong className="font-medium text-foreground">GOG hesap şifrenize erişmemekte</strong> ve bu
        bilgiyi saklamamaktadır. Güvenli kimlik doğrulama sonrasında GOG, tarayıcınızı ilgili adrese
        yönlendirmekte; oturum kodu adresin <strong className="font-medium text-foreground">sorgu kısmında</strong>{" "}
        <code className="rounded bg-muted/80 px-1 py-0.5 text-[0.7rem]">code=…</code> olarak yer alır.
      </p>
      <ol className="list-decimal space-y-2 pl-4 sm:pl-5">
        <li>
          Aşağıdaki <span className="text-foreground">«GOG girişi»</span> düğmesine tıklayınız; GOG veya
          GOG Galaxy üzerinden hesabınızla oturum açınız.
        </li>
        <li>
          Oturum açtıktan sonra sayfa <strong className="text-foreground">beyaz veya içerik görüntülemeyen</strong> bir
          görünümde olabilir; bu durum{" "}
          <strong className="text-foreground">yönlendirme akışının olağan sonucu</strong> olup sistem hatası olarak
          değerlendirilmemelidir. Kod, sayfa gövdesinde değil,{" "}
          <strong className="text-foreground">adres çubuğunda</strong> bulunur.
        </li>
        <li>
          Adres çubuğundaki <strong className="text-foreground">tam URL&apos;yi</strong> kopyalayıp aşağıdaki alana
          yapıştırabilirsiniz; CrossLib gerekli <code className="rounded bg-muted/80 px-1 text-[0.7rem]">code</code>{" "}
          değerini kendisi ayıklar. İsterseniz yalnızca kodu da yapıştırabilirsiniz.
        </li>
        <li>
          <span className="text-foreground">«Bağlan»</span> düğmesine basınız. Kodu üçüncü kişilerle paylaşmayınız;
          süresi dolduğunda işlemi yeni oturumla tekrarlayınız.
        </li>
      </ol>
    </div>
  );
}

interface Props {
  platform: Platform;
  meta: Meta;
  initialAccount: ConnectAccount | null;
  /** Games in library for this platform; 0 = disconnect without confirm. */
  libraryGameCount?: number;
}

export function ConnectFormContent({ platform, meta, initialAccount, libraryGameCount }: Props) {
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [currentAccount, setCurrentAccount] = useState<ConnectAccount | null>(initialAccount);
  const [epicConsentAcknowledged, setEpicConsentAcknowledged] = useState(false);
  const router = useRouter();

  const config = FIELD_CONFIG[meta.connectType];

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setLoading(true);
    try {
      const raw = value.trim();
      const payload =
        platform === "EPIC" && meta.connectType === "authcode"
          ? normalizeEpicAuthCodeInput(raw)
          : platform === "GOG" && meta.connectType === "authcode"
            ? normalizeGogAuthCodeInput(raw)
            : raw;

      const res = await fetch(`/api/platforms/${platform.toLowerCase()}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [config.field]: payload }),
      });
      const data = (await res.json()) as {
        account?: { id: string; displayName: string };
        error?: string;
        syncError?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Connection failed");
      } else {
        setCurrentAccount({ id: data.account!.id, platform, displayName: data.account!.displayName });
        setValue("");
        toastPlatformConnected(
          platform,
          `${meta.label} connected as ${data.account?.displayName ?? ""}!`
        );
        if (data.syncError) {
          toast.warning(`Kütüphane eşitlenemedi: ${data.syncError}`);
        }
        router.refresh();
      }
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  }

  async function handleDisconnect() {
    if (!currentAccount) return;
    const skipConfirm = (libraryGameCount ?? -1) === 0;
    if (
      !skipConfirm &&
      !confirm(`Disconnect ${meta.label}? This will remove all ${meta.label} games from your library.`)
    ) {
      return;
    }
    setDisconnecting(true);
    try {
      const res = await fetch("/api/platforms", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: currentAccount.id }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Disconnect failed");
      } else {
        setCurrentAccount(null);
        toastPlatformDisconnected(platform, `${meta.label} disconnected and games removed.`);
        router.refresh();
      }
    } catch {
      toast.error("Network error");
    } finally {
      setDisconnecting(false);
    }
  }

  if (meta.connectType === "manual") {
    return null;
  }

  if (currentAccount) {
    return (
      <div className="flex flex-col gap-3 pt-1">
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-400 shrink-0" />
          Bağlı hesap:{" "}
          <span className="font-medium text-foreground">
            {currentAccount.displayName ?? meta.label}
          </span>
        </p>
        <Button
          variant="outline"
          size="sm"
          className="w-full gap-2 text-destructive hover:text-destructive"
          onClick={handleDisconnect}
          disabled={disconnecting}
        >
          {disconnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unplug className="h-4 w-4" />}
          Bağlantıyı kes ve oyunları kaldır
        </Button>
      </div>
    );
  }

  if (platform === "EPIC") {
    const epicJsonUrl = getEpicJsonResponseLoginUrl();

    return (
      <div className="space-y-4 pt-1">
        <div className="space-y-2 rounded-xl border border-primary/35 bg-primary/[0.07] px-3 py-3 sm:px-4">
          <p className="text-xs font-semibold text-foreground">Epic ile bağlan</p>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Bu adım <strong className="text-foreground/90">zorunludur</strong>. CrossLib hesabınızın Epic Games ile
            eşleştirilmesi için önce aşağıdaki düğmeyi kullanınız. Oyun kütüphanesinin aktarılması için ayrıca JSON
            adımlarını tamamlamanız gerekir.
          </p>
          <Button asChild variant="secondary" className="w-full gap-2" type="button" size="sm">
            <a href="/api/platforms/epic/oauth/start">
              <LogIn className="h-4 w-4" />
              Epic ile bağlan
            </a>
          </Button>
        </div>

        <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] px-3 py-3 sm:px-4">
          <p className="mb-3 text-xs font-semibold text-sky-100">Kütüphane · üç adım</p>
          <ol className="list-decimal space-y-3 pl-4 text-[11px] leading-relaxed text-muted-foreground sm:pl-5 sm:text-xs">
            <li>
              <strong className="text-foreground/90">Epic oturumu.</strong> Hemen altındaki{" "}
              <strong className="text-foreground/90">JSON KOPYALA</strong> düğmesi yeni sekmede Epic oturum sayfasını
              açar. Hesabınızla giriş yapınız.{" "}
              <strong className="text-foreground/90">Lisans ve gizlilik bildirimlerini onaylayınız.</strong>
            </li>
            <li>
              <strong className="text-foreground/90">JSON.</strong> Oturumdan sonra ekranda{" "}
              <strong className="text-foreground/90">JSON biçiminde</strong> veri görüntülenir; bu bir hata sayfası
              değildir. <code className="rounded bg-black/25 px-1 text-[10px]">authorizationCode</code> değerini
              kopyalayınız veya tüm metni seçip kopyalayınız; yalnızca kod veya tüm metin kabul edilir. Alanlar{" "}
              <code className="rounded bg-black/25 px-1 text-[10px]">null</code> ise oturumu tamamlayıp sayfayı
              yenileyiniz; reklam engelleyicileri kapatmanız önerilir.
            </li>
            <li>
              <strong className="text-foreground/90">Tamamlama.</strong> Kod veya JSON metnini bu pencerenin altındaki
              alana yapıştırınız. İşlem süresince bu kutuyu kapatmayınız.
            </li>
          </ol>
        </div>

        <Button asChild variant="default" className="w-full gap-2" type="button" size="default">
          <a href={epicJsonUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" />
            JSON KOPYALA
          </a>
        </Button>

        <EpicAuthConsentNote
          acknowledged={epicConsentAcknowledged}
          onAcknowledge={() => setEpicConsentAcknowledged(true)}
        />

        <form onSubmit={handleConnect} className="space-y-2">
          <div className="space-y-1.5">
            <Label htmlFor={`connect-${platform}`}>Kod veya tam JSON</Label>
            <Input
              id={`connect-${platform}`}
              type={config.type ?? "text"}
              placeholder="Kod veya tam JSON"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="text-sm font-mono"
              autoComplete="off"
            />
          </div>
          <Button
            type="submit"
            variant="cta"
            className="w-full"
            disabled={loading || !value.trim() || !epicConsentAcknowledged}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Bağlan"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <form onSubmit={handleConnect} className="space-y-3 pt-1">
      {platform === "GOG" ? (
        <>
          {meta.loginUrl && (
            <Button variant="outline" size="sm" className="w-full gap-2" type="button" asChild>
              <a href={meta.loginUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
                GOG girişi
              </a>
            </Button>
          )}
        </>
      ) : (
        <>
          {platform !== "STEAM" && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {getFieldHintForPlatform(meta, platform)}
            </p>
          )}
          {meta.loginUrl && (
            <Button variant="outline" size="sm" className="w-full gap-2" type="button" asChild>
              <a href={meta.loginUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
                Kimlik doğrulama sayfasını aç
              </a>
            </Button>
          )}
        </>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`connect-${platform}`}>
          {platform === "STEAM"
            ? "Profil URL veya Steam ID"
            : platform === "GOG"
              ? "Tam yönlendirme adresi veya kod"
              : config.label}
        </Label>
        <Input
          id={`connect-${platform}`}
          type={config.type ?? "text"}
          placeholder={
            platform === "GOG"
              ? "https://embed.gog.com/on_login_success?… veya yalnızca kod"
              : platform === "STEAM"
                ? "https://steamcommunity.com/id/… veya 76561198…"
                : config.placeholder
          }
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
          className="text-sm font-mono"
        />
      </div>
      <Button type="submit" variant="cta" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Bağlan"}
      </Button>
    </form>
  );
}
