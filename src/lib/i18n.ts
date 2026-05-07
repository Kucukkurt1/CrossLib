import type { StarfieldCanvasVariant } from "@/lib/starfield-variant";

export type Locale = "en" | "tr";

export function isLocale(s: string): s is Locale {
  return s === "en" || s === "tr";
}

const STARFIELD_LABELS: Record<Locale, Record<StarfieldCanvasVariant, { label: string; hint: string }>> = {
  en: {
    warp: { label: "Warp", hint: "Classic blue speed streaks — most motion." },
    twinkle: { label: "Twinkle", hint: "Soft pulsing dots — calmer." },
    parallax: { label: "Depth", hint: "Slower, shorter streaks — deep space feel." },
  },
  tr: {
    warp: { label: "Işın", hint: "Klasik mavi hız çizgileri — en hareketli." },
    twinkle: { label: "Işıldak", hint: "Yumuşak nabız gibi yıldızlar — daha sakin." },
    parallax: { label: "Derinlik", hint: "Daha yavaş, kısa çizgiler — derin uzay." },
  },
};

export function starfieldLabel(locale: Locale, variant: StarfieldCanvasVariant) {
  return STARFIELD_LABELS[locale][variant];
}

/** FAQ entries: connect / Epic called out; manual platforms explained (no store APIs, no password collection). */
export const faqItems: Record<Locale, { id: string; q: string; a: string[] }[]> = {
  en: [
    {
      id: "connect-overview",
      q: "How do I connect stores to CrossLib?",
      a: [
        "There is no “Connect” item in the top navigation. Open Dashboard from the nav, then click Connect platform on the overview — that takes you to /connect where you link Steam, Epic, GOG, and other sources.",
        "Each storefront has its own flow: some use official or documented token flows, others are manual because the platform does not offer a library API we can call on your behalf.",
        "We never ask for your store account password. Where login is required, you authenticate with the store in your browser and we only store tokens or codes the store issues for third‑party access—or you paste a one‑time code/URL fragment we document on the Connect page.",
      ],
    },
    {
      id: "epic",
      q: "Why does Epic Games have extra steps (OAuth + library JSON)?",
      a: [
        "Epic is the main store where we can automate both account linking and pulling your owned titles when the right credentials and flows are configured.",
        "You’ll typically use “Sign in with Epic” for linking, then a separate JSON step to sync the library—Epic’s public surfaces split account identity from catalog data, so CrossLib follows both.",
        "If something fails, the Connect page explains fallbacks (paste code/JSON). Epic’s own OAuth and launcher rules change over time; we keep the UI aligned with what works without scraping your password.",
      ],
    },
    {
      id: "what-is-sync",
      q: "What does “sync” do?",
      a: [
        "For supported stores, CrossLib pulls your owned titles and playtime where the platform exposes it, then merges them into your library.",
        "After you connect a platform, sync usually runs automatically once; you can also use the sync control on the dashboard when available. A background job may refresh data periodically on the server.",
      ],
    },
    {
      id: "csv-vs-connect",
      q: "Should I use Connect or CSV import?",
      a: [
        "Prefer Connect for Steam, Epic, and GOG when you want live updates and correct platform metadata.",
        "Use Settings → bulk import (CSV or pasted list) for backups, edge cases, or manual platforms where there is no API—same IGDB matching rules as CSV docs describe.",
      ],
    },
    {
      id: "data-privacy",
      q: "Do you store my passwords? Is my data safe?",
      a: [
        "We do not collect or store storefront passwords. Only OAuth tokens, refresh tokens, or short‑lived codes that the store issues for API access are kept—encrypted where applicable—and used only to read library data you asked to sync.",
        "You can disconnect platforms and manage your account under Settings; follow your jurisdiction’s guidance for data subject requests if you need full deletion workflows beyond what the app exposes.",
      ],
    },
    {
      id: "steam-public",
      q: "Steam: does my profile need to be public?",
      a: [
        "Your Steam profile and games list generally need to be at least visible to the Web API for owned games and playtime to resolve; if the API can’t see a title, it may not appear until visibility or API key configuration allows it.",
      ],
    },
    {
      id: "steam-gog",
      q: "How do Steam and GOG work?",
      a: [
        "Steam: you connect with your public profile URL or Steam ID; we pull what the Steam Web API allows (including playtime when your profile and API key setup permit).",
        "GOG: you complete GOG’s web login; you paste the redirect URL or code from the address bar—we extract the code server‑side. No GOG password is stored.",
      ],
    },
    {
      id: "manual-platforms",
      q: "Why are PlayStation, Xbox, Microsoft Store, Amazon, EA, Ubisoft, and “Other” manual?",
      a: [
        "Those ecosystems generally do not expose a simple, user‑consented “list my games” API in the same way Steam/Epic/GOG can. Building against unofficial or brittle endpoints would be fragile and often against terms of service.",
        "CrossLib is not withholding automation to annoy you—we don’t want to collect your passwords or rely on scraping that breaks when the store changes. Manual linking tags the source in your library; you add games via Library, Game of the Day, or bulk CSV/paste in Settings.",
      ],
    },
    {
      id: "playtime-stats",
      q: "Where does playtime come from?",
      a: [
        "Reliable hour counts today mostly come from Steam sync when your profile allows it. Other platforms may add games without detailed time on file.",
        "Statistics aggregates follow what each linked source reports; Epic often has limited playtime visibility compared to Steam.",
      ],
    },
    {
      id: "music",
      q: "Background music in the top bar?",
      a: ["The track is Whitesand — Circle of Life. We’re grateful to Whitesand for sharing it."],
    },
  ],
  tr: [
    {
      id: "connect-overview",
      q: "Mağazaları CrossLib’e nasıl bağlarım?",
      a: [
        "Üst menüde «Bağlan» diye ayrı bir öğe yok. Menüden Panele (Dashboard) gidin; özet üzerinde «Bağlan platform»a tıklayın — bu sizi Steam, Epic, GOG ve diğer kaynakları bağlayacağınız /connect sayfasına götürür.",
        "Her mağazanın akışı farklıdır: bazılarında resmi veya belgelenmiş token akışı vardır; bazılarında mağaza tarafında kütüphane API’si olmadığı için işlem manuel kalır.",
        "Mağaza hesap şifrenizi istemiyoruz. Giriş gerektiğinde tarayıcıda mağazada oturum açarsınız; yalnızca mağazanın verdiği erişim kodu veya jeton saklanır — ya da Bağlan sayfasında anlattığımız tek kullanımlık kod/URL’yi yapıştırırsınız.",
      ],
    },
    {
      id: "epic",
      q: "Epic Games için neden ek adımlar var (OAuth + kütüphane JSON)?",
      a: [
        "Epic, doğru yapılandırmayla hem hesap bağlama hem de sahip olduğunuz oyunları otomatik çekme imkânı sunan ana mağazalardan biridir.",
        "Genelde önce “Epic ile oturum” ile bağlanır, ardından kütüphane için ayrı bir JSON adımı izlenir; Epic tarafında kimlik ile katalog verisi farklı yüzeylerde olduğu için CrossLib ikisini de kullanır.",
        "Bir şey başarısız olursa Bağlan sayfasında yedek yollar (kod/JSON yapıştırma) anlatılır. Epic OAuth ve istemci kuralları zamanla değişebilir; şifre kazımadan çalışan akışa göre arayüzü güncelliyoruz.",
      ],
    },
    {
      id: "what-is-sync",
      q: "«Senkronizasyon» ne yapar?",
      a: [
        "Desteklenen mağazalarda CrossLib, platformun sunduğu ölçüde sahip olduğunuz başlıkları ve varsa oyun süresini çekip kütüphanenizde birleştirir.",
        "Bir platformu bağladıktan sonra senk genelde bir kez otomatik çalışır; mümkünse paneldeki senk kontrolünü de kullanabilirsiniz. Sunucuda periyodik yenileme işi olabilir.",
      ],
    },
    {
      id: "csv-vs-connect",
      q: "Bağlan mı kullanmalıyım, CSV içe aktarma mı?",
      a: [
        "Canlı güncellemeler ve doğru mağaza metası için Steam, Epic ve GOG’da önce Bağlan’ı tercih edin.",
        "Yedekler, özel durumlar veya API olmayan manuel platformlar için Ayarlar → toplu içe aktarma (CSV veya yapıştırılmış liste) kullanın — eşleştirme CSV belgelerindeki IGDB kurallarıyla aynıdır.",
      ],
    },
    {
      id: "data-privacy",
      q: "Şifrelerimi saklıyor musunuz? Verim güvende mi?",
      a: [
        "Mağaza giriş şifrelerinizi toplamıyoruz ve saklamıyoruz. Yalnızca mağazanın API erişimi için verdiği OAuth jetonu, yenileme jetonu veya kısa ömürlü kodlar saklanır — uygunsa şifrelenir — ve yalnızca senkronize etmenizi istediğiniz kütüphane verisini okumak için kullanılır.",
        "Platformları ayırmak ve hesabı yönetmek için Ayarlar’ı kullanabilirsiniz; uygulamanın sunduğunun ötesinde tam silme işlemleri için yargı bölgenizdeki veri talebi yönergelerine başvurun.",
      ],
    },
    {
      id: "steam-public",
      q: "Steam: profilim herkese açık olmalı mı?",
      a: [
        "Steam profiliniz ve oyun listeniz, sahip olunan oyunlar ve oyun süresinin çözülmesi için Web API’ye en azından görünür olmalıdır; API bir başlığı göremezse görünürlük veya API anahtarı ayarı uygun olana kadar görünmeyebilir.",
      ],
    },
    {
      id: "steam-gog",
      q: "Steam ve GOG nasıl çalışır?",
      a: [
        "Steam: herkese açık profil URL’si veya Steam kimliğiyle bağlanırsınız; Steam Web API’nin izin verdiği ölçüde veri çekilir (profil ve API anahtarı uygunsa oyun süresi dahil).",
        "GOG: GOG’un web girişini tamamlarsınız; adres çubuğundaki yönlendirme URL’sini veya kodunu yapıştırırsınız — kod sunucuda ayrıştırılır. GOG şifreniz saklanmaz.",
      ],
    },
    {
      id: "manual-platforms",
      q: "PlayStation, Xbox, Microsoft Store, Amazon, EA, Ubisoft ve “Diğer” neden manuel?",
      a: [
        "Bu ekosistemlerde çoğunlukla Steam/Epic/GOG’daki gibi kullanıcı onaylı, basit bir “oyunlarımı listele” API’si yoktur. Resmi olmayan veya kırılgan uç noktalara güvenmek hem dayanıksız hem de kullanım koşullarına aykırı olabilir.",
        "CrossLib kasıtlı olarak kısıtlamıyor — şifrenizi toplamak veya mağaza değişince bozulan tarama yöntemlerine güvenmek istemiyoruz. Manuel bağlantı kaynağı etiketler; oyunları Kütüphane, Günün oyunu veya Ayarlar’daki CSV/yapıştırma ile eklersiniz.",
      ],
    },
    {
      id: "playtime-stats",
      q: "Oyun süresi nereden gelir?",
      a: [
        "Güvenilir süre verisi bugün çoğunlukla Steam senkronizasyonundan gelir (profilin izin verdiğinde). Diğer mağazalar oyunu ekleyebilir ancak ayrıntılı süre sunmayabilir.",
        "İstatistikler sayfası bağlı kaynakların bildirdiği ölçüde toplar; Epic tarafında Steam’e göre sınırlı süre görünürlüğü olabilir.",
      ],
    },
    {
      id: "music",
      q: "Üst bardaki arka plan müziği?",
      a: ["Arka plan müziği Whitesand — Circle of Life. Parça için Whitesand’a teşekkür ederiz."],
    },
  ],
};

export const navLabels: Record<Locale, Record<string, string>> = {
  en: {
    dashboard: "Dashboard",
    library: "Library",
    picker: "Game of the Day",
    stats: "Statistics",
    settings: "Settings",
    profileSettings: "Profile & settings",
  },
  tr: {
    dashboard: "Panel",
    library: "Kütüphane",
    picker: "Günün oyunu",
    stats: "İstatistikler",
    settings: "Ayarlar",
    profileSettings: "Profil ve ayarlar",
  },
};

export const settingsCopy: Record<
  Locale,
  {
    pageTitle: string;
    pageDesc: string;
    languageTitle: string;
    languageDesc: string;
    langEn: string;
    langTr: string;
    profileTitle: string;
    profileDesc: string;
    nickname: string;
    nicknamePh: string;
    email: string;
    emailNote: string;
    save: string;
    saved: string;
    saveFailed: string;
    backgroundTitle: string;
    backgroundDesc: string;
    backgroundNote: string;
    starfieldSaveFailed: string;
    pickerTitle: string;
    pickerDesc: string;
    pickerNeverPlayed: string;
    pickerNeverPlayedHelp: string;
    faqTitle: string;
    zenMusicTitle: string;
    zenMusicAlwaysOffLabel: string;
    zenMusicAlwaysOffHelp: string;
    aboutTitle: string;
    aboutBody: string;
    contactTitle: string;
    contactDesc: string;
    contactMessage: string;
    contactMessagePh: string;
    contactSubmit: string;
    contactSending: string;
    contactSent: string;
    contactOpenMailApp: string;
    contactSendFailed: string;
  }
> = {
  en: {
    pageTitle: "Settings",
    pageDesc: "Profile, language, background, Game of the Day pool rules, bulk import, and help.",
    languageTitle: "Language",
    languageDesc: "English is default. Turkish is available site‑wide where translated.",
    langEn: "English",
    langTr: "Turkish",
    profileTitle: "Profile",
    profileDesc: "Your CrossLib account.",
    nickname: "Nickname",
    nicknamePh: "How your name appears",
    email: "Email",
    emailNote: "Email cannot be changed here.",
    save: "Save changes",
    saved: "Settings saved.",
    saveFailed: "Could not save.",
    backgroundTitle: "Background",
    backgroundDesc: "Star field and glow — three styles. Applies instantly.",
    backgroundNote: "Volume for background music is in the top bar and stored on this device.",
    starfieldSaveFailed: "Could not save background style.",
    pickerTitle: "Game of the Day pools",
    pickerDesc: "Which library rows can enter random pools?",
    pickerNeverPlayed: "Include never‑played games",
    pickerNeverPlayedHelp:
      "When on, titles with zero playtime can appear in random picks. When off, only games you have played at least once are used. The “only unplayed” filter on Game of the Day overrides this for that session.",
    faqTitle: "Frequently asked questions",
    zenMusicTitle: "Background music",
    zenMusicAlwaysOffLabel: "Keep background music off",
    zenMusicAlwaysOffHelp:
      "While this is on, the top bar cannot turn audio on until you disable it here. Your usual on/off choice is remembered for when this option is off.",
    aboutTitle: "About us",
    aboutBody:
      "CrossLib is developed by Mehmet Emin Küçükkurt (kucukkurtmm@gmail.com). It brings your libraries together across PC and console stores — sync, browse, and pick what to play next without handing us your store passwords.",
    contactTitle: "Contact",
    contactDesc: "Messages are sent from your signed-in CrossLib account.",
    contactMessage: "Message",
    contactMessagePh: "Questions, ideas, or bug reports…",
    contactSubmit: "Send",
    contactSending: "Sending…",
    contactSent: "Message sent. Thank you!",
    contactOpenMailApp: "Opening your email app to finish sending…",
    contactSendFailed: "Could not send. Try again or use your email client.",
  },
  tr: {
    pageTitle: "Ayarlar",
    pageDesc: "Profil, dil, arka plan, Günün oyunu havuz kuralları, toplu içe aktarma ve yardım.",
    languageTitle: "Dil",
    languageDesc: "Varsayılan İngilizce. Türkçe çeviri desteklendiği yerlerde geçerlidir.",
    langEn: "İngilizce",
    langTr: "Türkçe",
    profileTitle: "Profil",
    profileDesc: "CrossLib hesabınız.",
    nickname: "Takma ad",
    nicknamePh: "Görünen adınız",
    email: "E-posta",
    emailNote: "E-posta buradan değiştirilemez.",
    save: "Kaydet",
    saved: "Ayarlar kaydedildi.",
    saveFailed: "Kayıt başarısız.",
    backgroundTitle: "Arka plan",
    backgroundDesc: "Yıldız alanı ve ışık — üç stil. Seçince hemen uygulanır.",
    backgroundNote: "Arka plan müziği üst bardan; ayar bu cihazda saklanır.",
    starfieldSaveFailed: "Arka plan stili kaydedilemedi.",
    pickerTitle: "Günün oyunu havuzları",
    pickerDesc: "Havuza hangi kütüphane satırları girebilir?",
    pickerNeverPlayed: "Hiç oynanmamışları dahil et",
    pickerNeverPlayedHelp:
      "Açıkken sıfır oyun süresi olanlar da rastgele seçimlere girer. Kapalıyken yalnızca en az bir kez oynanmış kayıtlar kullanılır. Günün oyunundaki «yalnızca oynanmamışlar» bu oturumda bu ayarı geçersiz kılar.",
    faqTitle: "Sıkça sorulan sorular",
    zenMusicTitle: "Arka plan müziği",
    zenMusicAlwaysOffLabel: "Arka plan müziğini daima kapalı tut",
    zenMusicAlwaysOffHelp:
      "Açıkken üst çubuktan sesi açamazsınız; müziği dinlemek için buradan kapatın. Bu seçenek kapalıyken üst bardaki aç/kapa tercihiniz hatırlanır.",
    aboutTitle: "Hakkımızda",
    aboutBody:
      "CrossLib, Mehmet Emin Küçükkurt (kucukkurtmm@gmail.com) tarafından geliştirilmektedir. PC ve konsol mağazalarındaki kütüphanelerinizi bir arada sunar; mağaza şifrelerinizi bize vermeden senkronize edebilir, gezebilir ve ne oynayacağınızı seçebilirsiniz.",
    contactTitle: "Bize ulaşın",
    contactDesc: "Mesajlar oturum açmış CrossLib hesabınızdan gönderilir.",
    contactMessage: "Mesajınız",
    contactMessagePh: "Soru, öneri veya hata bildirimi…",
    contactSubmit: "Gönder",
    contactSending: "Gönderiliyor…",
    contactSent: "Mesajınız iletildi, teşekkürler!",
    contactOpenMailApp: "Gönderiyi tamamlamak için e-posta uygulamanız açılıyor…",
    contactSendFailed: "Gönderilemedi. Tekrar deneyin veya e-posta istemcinizi kullanın.",
  },
};

export const csvCopy: Record<
  Locale,
  {
    title: string;
    descLead: string;
    upload: string;
    uploading: string;
    downloadTemplate: string;
    pasteSectionTitle: string;
    pasteHelp: string;
    platformLabel: string;
    pastePlaceholder: string;
    importList: string;
    toastAdded: (n: number) => string;
    toastErr: string;
    parseErr: string;
    pasteEmpty: string;
    pasteMax: string;
    added: string;
    skipped: string;
  }
> = {
  en: {
    title: "Bulk import",
    descLead:
      "CSV or plain list. CSV columns: name, platform; optional playtime_minutes, igdb_id. Platform codes must match CrossLib (e.g. STEAM, EPIC, GOG).",
    upload: "Upload CSV",
    uploading: "Uploading…",
    downloadTemplate: "Download CSV template",
    pasteSectionTitle: "Paste a list",
    pasteHelp:
      "Put one game title per line. Choose the store below; every line is imported as that platform, using the same matching rules as CSV (IGDB lookup by name unless you use a CSV with igdb_id).",
    platformLabel: "Platform for all lines",
    pastePlaceholder: "Hades\nCeleste\nPortal 2",
    importList: "Import list",
    toastAdded: (n) => `${n} games added`,
    toastErr: "Import failed",
    parseErr: "Could not read CSV",
    pasteEmpty: "Paste at least one line.",
    pasteMax: "Maximum 500 lines per import.",
    added: "added",
    skipped: "skipped",
  },
  tr: {
    title: "Toplu içe aktarma",
    descLead:
      "CSV veya düz liste. CSV sütunları: name, platform; isteğe bağlı playtime_minutes, igdb_id. Platform kodları CrossLib ile aynı olmalı (ör. STEAM, EPIC, GOG).",
    upload: "CSV yükle",
    uploading: "Yükleniyor…",
    downloadTemplate: "CSV şablonunu indir",
    pasteSectionTitle: "Liste yapıştır",
    pasteHelp:
      "Her satıra bir oyun adı yazın. Aşağıdan mağazayı seçin; tüm satırlar o platform ile içe aktarılır, eşleştirme CSV ile aynıdır (igdb_id ile CSV kullanmadığınız sürece IGDB ad araması).",
    platformLabel: "Tüm satırlar için platform",
    pastePlaceholder: "Hades\nCeleste\nPortal 2",
    importList: "Listeyi aktar",
    toastAdded: (n) => `${n} oyun eklendi`,
    toastErr: "İçe aktarma başarısız",
    parseErr: "CSV okunamadı",
    pasteEmpty: "En az bir satır yapıştırın.",
    pasteMax: "En fazla 500 satır.",
    added: "eklendi",
    skipped: "atlandı",
  },
};
