import type { Locale } from "@/lib/i18n";

/** UI strings keyed by locale — extend as pages gain translations. */
export const commonUi: Record<Locale, { loading: string; loadingLibrary: string; loadingStats: string }> = {
  en: { loading: "Loading…", loadingLibrary: "Loading library…", loadingStats: "Loading statistics…" },
  tr: { loading: "Yükleniyor…", loadingLibrary: "Kütüphane yükleniyor…", loadingStats: "İstatistikler yükleniyor…" },
};

export type GameOfDayUi = {
  pageTitle: string;
  heroKicker: string;
  heroTitle: string;
  heroLead: string;
  loading: string;
  filtersMode: string;
  filtersModeLead: string;
  genre: string;
  theme: string;
  anyGenre: string;
  anyTheme: string;
  onlyUnplayed: string;
  mode: string;
  chooseMode: string;
  ariaPickerMode: string;
  modeCase: string;
  modeCards: string;
  modeRoulette: string;
  modeSurprise: string;
  modeGrid: string;
  modeEliminator: string;
  modeSlot: string;
  modeSwipe: string;
  poolSize: string;
  bracketSize: string;
  swipePoolFetch: string;
  refreshPool: string;
  newDeal: string;
  caseSectionTitle: string;
  caseSectionLead: string;
  shuffle: string;
  spin: string;
  cardsSectionTitle: string;
  cardsSectionLead: string;
  dealing: string;
  noGamesMatch: string;
  reelLeaving: string;
  reelArriving: string;
  loadingEllipsis: string;
  rouletteTitle: string;
  surpriseTitle: string;
  gridTitle: string;
  eliminatorTitle: string;
  slotTitle: string;
  swipeTitle: string;
  noDescription: string;
  dealAgain: string;
  playAgain: string;
  openAnother: string;
  connectPromptTitle: string;
  connectPromptBody: string;
  connectPromptCta: string;
  rouletteShuffleAria: string;
  rouletteSpin: string;
  rouletteSpinning: string;
  swipePickerAria: string;
  gridMemoryAria: string;
  surpriseGiftAria: string;
  gridNeedsGames: (n: number) => string;
  gridUseRefresh: string;
  elimLoadingBracket: string;
  slotPull: string;
  slotSpinningAria: string;
  slotPullAria: string;
  surpriseSectionLead: string;
  gridSectionLead: string;
  elimSectionLead: string;
  slotSectionLead: string;
  swipeSectionLead: string;
  dialogClose: string;
  dialogViewLibrary: string;
  dialogPlayedInLibrary: string;
  dialogCardPick: string;
  dialogReelPick: string;
  dialogYourPick: string;
  modeLoading: string;
  swipeDeckProgress: (cur: number, total: number, likes: number) => string;
  swipeLikeLabel: string;
  swipeNopeLabel: string;
  elimNeedTwo: string;
  elimChooseName: (name: string) => string;
  gridNewGrid: string;
  gridMemoryPrefix: string;
  gridHelpLine: string;
  surpriseBoxAria: string;
  rouletteWheelAria: (n: number) => string;
  slotMachineTitle: string;
  swipePoolFetchAria: string;
};

export const gameOfDayCopy: Record<Locale, GameOfDayUi> = {
  en: {
    pageTitle: "Game of the Day",
    heroKicker: "From your library",
    heroTitle: "Game of the Day",
    heroLead:
      "Game of the Day is for the moment you are ready to play but not ready to decide. It uses the same genre, theme, and playtime scope as your library, considers only titles you already own, and lets each sidebar mode propose a single pick. There are no store pages here and no paid placements: the source is always your collection.",
    loading: "Loading…",
    filtersMode: "Filters & mode",
    filtersModeLead: "Tune filters to match your library, then select a mode in the sidebar.",
    genre: "Genre",
    theme: "Theme",
    anyGenre: "Any genre",
    anyTheme: "Any theme",
    onlyUnplayed: "Only unplayed",
    mode: "Mode",
    chooseMode: "Choose mode",
    ariaPickerMode: "Game of the Day mode",
    modeCase: "Case",
    modeCards: "Card",
    modeRoulette: "Roulette",
    modeSurprise: "Santa's Gift",
    modeGrid: "Grid match",
    modeEliminator: "This or That",
    modeSlot: "Slot machine",
    modeSwipe: "Swipe",
    poolSize: "Pool size",
    bracketSize: "Bracket size",
    swipePoolFetch: "Pool",
    refreshPool: "Refresh pool",
    newDeal: "New deal",
    caseSectionTitle: "Case",
    caseSectionLead: "The marker shows where tonight's lucky game lands.",
    shuffle: "Shuffle",
    spin: "Spin",
    cardsSectionTitle: "Card",
    cardsSectionLead: "Pick your lucky game.",
    dealing: "Dealing…",
    noGamesMatch: "No games match these filters. Try widening the criteria.",
    reelLeaving: "Leaving",
    reelArriving: "Arriving",
    loadingEllipsis: "Loading...",
    rouletteTitle: "Roulette",
    surpriseTitle: "Santa's Gift",
    gridTitle: "Grid match",
    eliminatorTitle: "This or That",
    slotTitle: "Slot machine",
    swipeTitle: "Swipe",
    noDescription: "No description available for this title.",
    dealAgain: "Deal again",
    playAgain: "Play again",
    openAnother: "Open another",
    connectPromptTitle: "Connect a store to use Game of the Day",
    connectPromptBody:
      "Game of the Day pulls from your synced library. Go to Connect, link a platform, run a sync, then return to this page.",
    connectPromptCta: "Open Connect",
    rouletteShuffleAria: "Shuffle games on the roulette",
    rouletteSpin: "Spin",
    rouletteSpinning: "Spinning…",
    swipePickerAria: "Swipe — drag the card or use arrow keys",
    gridMemoryAria: "Memory match grid",
    surpriseGiftAria: "Open the gift to reveal a game",
    gridNeedsGames: (n: number) => `Grid match needs at least ${n} games in the pool.`,
    gridUseRefresh: "Use Refresh pool in the sidebar.",
    elimLoadingBracket: "Loading bracket…",
    slotPull: "Pull",
    slotSpinningAria: "Spinning",
    slotPullAria: "Pull the slot lever",
    surpriseSectionLead:
      "Santa left you a gift, lift the lid and see tonight's game.",
    gridSectionLead:
      "Among eight pairs of games, the first pair you match decides tonight's lucky game.",
    elimSectionLead:
      "Of the two games on screen, choose the one you prefer. The last game standing is tonight's lucky pick.",
    slotSectionLead:
      "Pull the lever, see tonight's lucky game, and spin again if you don't win.",
    swipeSectionLead:
      "Swipe games you like to the right and ones you don't to the left. See which lucky game comes from your likes.",
    dialogClose: "Close",
    dialogViewLibrary: "View in library",
    dialogPlayedInLibrary: "played in your library",
    dialogCardPick: "Card pick.",
    dialogReelPick: "Reel pick.",
    dialogYourPick: "Your pick.",
    modeLoading: "Loading…",
    swipeDeckProgress: (cur, total, likes) =>
      `${cur} / ${total} · ${likes} ${likes === 1 ? "like" : "likes"}`,
    swipeLikeLabel: "Like",
    swipeNopeLabel: "Nope",
    elimNeedTwo: "Need at least two games in your library for this filter. Try widening criteria.",
    elimChooseName: (name) => `Choose ${name}`,
    gridNewGrid: "New grid",
    gridMemoryPrefix: "",
    gridHelpLine: "",
    surpriseBoxAria: "Open Santa's Christmas gift to reveal a game",
    rouletteWheelAria: (n) => `Roulette wheel with ${n} titles`,
    slotMachineTitle: "SLOT",
    swipePoolFetchAria: "Pool fetch size",
  },
  tr: {
    pageTitle: "Günün oyunu",
    heroKicker: "Kütüphanenizden",
    heroTitle: "Günün oyunu",
    heroLead:
      "Oynamaya hazırsınız ama seçmeye henüz değilseniz Günün oyunu devreye girer. Kütüphanenizde kullandığınız tür, tema ve oyun süresi kapsamını aynen uygular, yalnızca zaten sahip olduğunuz başlıkları dikkate alır ve yan menüdeki her mod tek bir aday önerir. Burada platform vitrini veya ücretli yerleştirme yok; kaynak daima sizin koleksiyonunuzdur.",
    loading: "Yükleniyor…",
    filtersMode: "Filtreler ve mod",
    filtersModeLead: "Filtrelerle havuzu kütüphanenize uyarlayın, ardından yan menüden bir mod seçin.",
    genre: "Tür",
    theme: "Tema",
    anyGenre: "Tüm türler",
    anyTheme: "Tüm temalar",
    onlyUnplayed: "Yalnızca oynanmamışlar",
    mode: "Mod",
    chooseMode: "Mod seçin",
    ariaPickerMode: "Günün oyunu modu",
    modeCase: "Case",
    modeCards: "Card",
    modeRoulette: "Roulette",
    modeSurprise: "Santa's Gift",
    modeGrid: "Grid match",
    modeEliminator: "This or That",
    modeSlot: "Slot machine",
    modeSwipe: "Swipe",
    poolSize: "Havuz boyutu",
    bracketSize: "Eşleşme boyutu",
    swipePoolFetch: "Havuz",
    refreshPool: "Havuzu yenile",
    newDeal: "Yeni dağıtım",
    caseSectionTitle: "Case",
    caseSectionLead: "İşaretçi gecenin şanslı oyununu gösterir.",
    shuffle: "Karıştır",
    spin: "Çevir",
    cardsSectionTitle: "Card",
    cardsSectionLead: "Şanslı oyununuzu seçin.",
    dealing: "Dağıtılıyor…",
    noGamesMatch: "Bu filtrelere uyan oyun yok. Kriterleri genişletmeyi deneyin.",
    reelLeaving: "Çıkıyor",
    reelArriving: "Geliyor",
    loadingEllipsis: "Yükleniyor...",
    rouletteTitle: "Roulette",
    surpriseTitle: "Santa's Gift",
    gridTitle: "Grid match",
    eliminatorTitle: "This or That",
    slotTitle: "Slot machine",
    swipeTitle: "Swipe",
    noDescription: "Bu başlık için açıklama yok.",
    dealAgain: "Tekrar dağıt",
    playAgain: "Yine oyna",
    openAnother: "Başka aç",
    connectPromptTitle: "Günün oyunu için platform bağlayın",
    connectPromptBody:
      "Günün oyunu sync edilen kütüphanenizden seçer. Bağlan’a gidin, platform ekleyin, sync çalıştırın, sonra bu sayfaya dönün.",
    connectPromptCta: "Bağlan’ı aç",
    rouletteShuffleAria: "Rulet üzerinde oyunları karıştır",
    rouletteSpin: "Çevir",
    rouletteSpinning: "Dönüyor…",
    swipePickerAria: "Kaydırma — kartı sürükleyin veya ok tuşlarını kullanın",
    gridMemoryAria: "Hafıza eşleştirme ızgarası",
    surpriseGiftAria: "Oyuna ulaşmak için hediyeyi açın",
    gridNeedsGames: (n: number) => `Izgara eşleştirme için havuzda en az ${n} oyun gerekir.`,
    gridUseRefresh: "Kenar çubuktan Havuzu yenile’yi kullanın.",
    elimLoadingBracket: "Eşleşme yükleniyor…",
    slotPull: "Çek",
    slotSpinningAria: "Dönüyor",
    slotPullAria: "Slot kolunu çek",
    surpriseSectionLead:
      "Noel Baba size bir hediye bıraktı, kapağı kaldırın ve bu geceki oyunu görün.",
    gridSectionLead:
      "Sekiz çift oyundan ilk seçeceğiniz çift gecenin şanslı oyununu belirler.",
    elimSectionLead:
      "Ekrandaki iki oyundan beğendiğinizi seçin, sona kalan oyun gecenin şanslı oyunu olacak.",
    slotSectionLead:
      "Kolu çekin, bu gecenin şanslı oyununu görün, kaybederseniz tekrar deneyin.",
    swipeSectionLead:
      "Beğendiğiniz oyunları sağa, beğenmediklerinizi sola kaydırın, beğendikleriniz arasından gelecek şanslı oyunu görün.",
    dialogClose: "Kapat",
    dialogViewLibrary: "Kütüphanede gör",
    dialogPlayedInLibrary: "kütüphanenizde oynandı",
    dialogCardPick: "Kart seçimi.",
    dialogReelPick: "Şerit seçimi.",
    dialogYourPick: "Seçiminiz.",
    modeLoading: "Yükleniyor…",
    swipeDeckProgress: (cur, total, likes) => `${cur} / ${total} · ${likes} beğeni`,
    swipeLikeLabel: "Beğen",
    swipeNopeLabel: "Geç",
    elimNeedTwo: "Bu filtre için kütüphanenizde en az iki oyun gerekir. Kriterleri genişletin.",
    elimChooseName: (name) => `${name} seç`,
    gridNewGrid: "Yeni ızgara",
    gridMemoryPrefix: "",
    gridHelpLine: "",
    surpriseBoxAria: "Noel hediyesini açarak oyunu görün",
    rouletteWheelAria: (n) => `${n} başlıklı rulet çarkı`,
    slotMachineTitle: "SLOT",
    swipePoolFetchAria: "Havuz boyutu",
  },
};

export const connectPageCopy: Record<Locale, { metadataTitle: string; title: string; description: string }> = {
  en: {
    metadataTitle: "Connect platforms",
    title: "Connections",
    description:
      "Click the tile for the platform you want to link. Gray means not connected; the store color and soft glow mean the account is linked. Use a tile to connect or manage.",
  },
  tr: {
    metadataTitle: "Platform bağlantıları",
    title: "Bağlantılar",
    description:
      "Bağlamak istediğiniz platformun kutusuna tıklayın. Gri ton, hesabın henüz ilişkilendirilmediğini; markanın rengi ve hafif parlama ise bağlı olduğunuzu gösterir. Aynı kutudan bağlantıyı başlatabilir veya mevcut bağlantıyı yönetebilirsiniz.",
  },
};

export const connectReturnLabels: Record<Locale, Record<string, string>> = {
  en: {
    "/recommend": "Game of the Day",
    "/library": "Library",
    "/stats": "Statistics",
    "/dashboard": "Dashboard",
    lead: "You opened this page to continue in CrossLib. After you connect and sync a store, go back to",
    tail: "— or use the main nav.",
  },
  tr: {
    "/recommend": "Günün oyunu",
    "/library": "Kütüphane",
    "/stats": "İstatistikler",
    "/dashboard": "Panel",
    lead: "CrossLib’te devam etmek için bu sayfayı açtınız. Platformu bağlayıp sync sonrası şuraya dönün:",
    tail: "— veya üst menüyü kullanın.",
  },
};

export const connectBannerUi: Record<
  Locale,
  {
    noPlatformsBold: string;
    connectCta: string;
    connectInlineLead: string;
    detailDashboard: string;
    detailStats: string;
    detailLibrary: string;
    detailLibraryOnboarding: string;
  }
> = {
  en: {
    noPlatformsBold: "No platforms connected yet.",
    connectCta: "Connect a platform",
    connectInlineLead: "Connect a store to",
    detailDashboard: "import your games, run sync, and see stats across this overview.",
    detailStats: "see playtime, genres, and store breakdowns from synced libraries.",
    detailLibrary: "use library filters and imports.",
    detailLibraryOnboarding:
      "pull in games from your stores. You can still add titles manually afterward.",
  },
  tr: {
    noPlatformsBold: "Henüz bağlı platform yok.",
    connectCta: "Platform bağla",
    connectInlineLead: "Platform bağlayarak",
    detailDashboard: "oyunlarınızı içe aktarın, sync çalıştırın ve bu panelde özet istatistikleri görün.",
    detailStats: "sync edilen kütüphanelerden oyun süresi, tür ve platform dağılımını görün.",
    detailLibrary: "kütüphane filtreleri ve içe aktarmayı kullanın.",
    detailLibraryOnboarding:
      "platform hesaplarınızdan oyunları çekin. İsterseniz sonra elle de ekleyebilirsiniz.",
  },
};

export type ConnectSidebarItem = { title: string; text: string };

export const connectSidebarCopy: Record<
  Locale,
  {
    limitationsTitle: string;
    limitationsBody: string;
    aboutTitle: string;
    aboutLead: string;
    items: ConnectSidebarItem[];
  }
> = {
  en: {
    limitationsTitle: "Connection limitations",
    limitationsBody:
      "PlayStation, Xbox, Microsoft Store, Amazon Games, EA App, Ubisoft Connect, and Other are manual in CrossLib. Those platforms’ current policies, terms, and APIs—where they exist—do not give us a reliable, user‑consented way to pull your purchase list the way we can for Steam, Epic, and GOG. That restriction comes from how those companies expose (or withhold) data, not from a mistake on your side. Linking still marks the source on your account; your tile lights up like the others. Add games from Library (+) or bulk import under Settings → CSV.",
    aboutTitle: "About connecting",
    aboutLead:
      "Each tile starts the flow that platform allows. Steam uses your public profile or ID. Epic and GOG use a short browser sign‑in plus the code or JSON step explained in the dialog. Manual tiles never download a remote catalog—they only record that you play there, then you fill the shelf from Library or CSV. We never publish your linking details to other CrossLib users.",
    items: [
      {
        title: "Unified shelf",
        text: "Linked accounts combine what each platform reports—ownership and, when the API returns it, playtime—into one CrossLib library you browse, filter, and use in tools like Game of the Day.",
      },
      {
        title: "Secrets on the server",
        text: "Tokens, codes, and pasted URLs are stored encrypted on our side and used only to read the library data you asked for. Disconnect from the same tile at any time.",
      },
      {
        title: "Sync you can run",
        text: "Dashboard Sync pulls fresh titles for Steam, Epic, and GOG when their APIs respond. Manual platforms stay policy‑limited as above—Sync there only ties rows you already added to that source.",
      },
      {
        title: "Your list, your rules",
        text: "We don’t sell your library. The goal stays simple: one place to see what you own and pick what to play next.",
      },
    ],
  },
  tr: {
    limitationsTitle: "Bağlantı sınırlamaları",
    limitationsBody:
      "PlayStation, Xbox, Microsoft Store, Amazon Games, EA App, Ubisoft Connect ve Diğer CrossLib’te manueldir. Bu platformların güncel politikaları, geliştirici koşulları ve (varsa) API’leri, Steam, Epic veya GOG için kullandığımız türde—sizin adınıza satın alma listenizi güvenilir ve kullanıcı onaylı biçimde çekmemize izin vermez. Bu kısıt, veriyi nasıl açtıkları veya kapattıklarıyla ilgilidir; sizin tarafınızda bir hata olduğu anlamına gelmez. Bağlamak yine de bu kaynağı hesabınızda işaretler; karo diğerleri gibi görünür. Oyunları Kütüphane (+) veya Ayarlar → toplu içe aktarma ile ekleyin.",
    aboutTitle: "Bağlantı hakkında",
    aboutLead:
      "Her karo, o platformun izin verdiği akışı başlatır: Steam’de herkese açık profil veya kimlik; Epic ve GOG’da tarayıcıda kısa oturum ve pencerede anlattığımız kod veya JSON adımı. Manuel karolarda uzak mağaza kataloğu indirilmez — yalnızca bu ekosistemde de oynadığınızı kaydederiz; rafı Kütüphane veya CSV ile siz doldurursunuz. Bağlantı bilgileriniz başka CrossLib kullanıcılarına açılmaz.",
    items: [
      {
        title: "Tek kütüphane",
        text: "Bağlı hesaplar, her platformun bildirdiği sahiplik bilgisini — ve API sunuyorsa oyun süresini — CrossLib’te tek kütüphanede birleştirir; burada gezer, filtreler ve Günün oyunu gibi araçlarda kullanırsınız.",
      },
      {
        title: "Sunucudaki sırlar",
        text: "Jetonlar, kodlar ve yapıştırdığınız adresler tarafımızda şifreli tutulur; yalnızca istediğiniz kütüphane verisini okumak için kullanılır. Bağlantıyı istediğiniz zaman aynı karodan kaldırabilirsiniz.",
      },
      {
        title: "Çalıştırabileceğiniz sync",
        text: "Paneldeki Sync, API yanıt verdiğinde Steam, Epic ve GOG listelerini yeniler. Yukarıdaki politika sınırları nedeniyle manuel platformlar otomatik katalog çekmez; oradaki Sync yalnızca sizin eklediğiniz satırları bu kaynakla ilişkilendirir.",
      },
      {
        title: "Listeniz, sizin kontrolünüzde",
        text: "Kütüphanenizi satmıyoruz. Amaç basit: sahip olduklarınızı tek yerde görmek ve sıradaki oyunu seçmek.",
      },
    ],
  },
};

export type DashboardUi = {
  welcomePrefix: string;
  welcomeLead: string;
  connectPlatform: string;
  statPlatforms: string;
  statPlatformsSub: string;
  statGames: string;
  statGamesSub: string;
  statPlaytime: string;
  statPlaytimeSub: string;
  statAvg: string;
  statAvgSub: string;
  quickAccess: string;
  quickAccessLead: string;
  quickLibrary: string;
  quickLibraryDesc: string;
  quickGotd: string;
  quickGotdDesc: string;
  quickStats: string;
  quickStatsDesc: string;
  connectedTitle: string;
  connectedLead: string;
  addPlatform: string;
  emptyPlatforms: string;
  emptyPlatformsLead: string;
  connectFirst: string;
  /** Connected platform cards */
  connectedCardGames: string;
  connectedAtLine: (dateTime: string) => string;
  lastSyncedManual: (relative: string) => string;
  lastSyncedAuto: (relative: string) => string;
  connectedAccountPlaceholder: string;
  disconnectDialogTitle: (platformLabel: string) => string;
  disconnectDialogConfirmWithGames: (count: number) => string;
  disconnectDialogConfirmEmpty: string;
  disconnectCancel: string;
  disconnectConfirm: string;
  disconnectAria: (platformLabel: string) => string;
};

export const dashboardCopy: Record<Locale, DashboardUi> = {
  en: {
    welcomePrefix: "Welcome back",
    welcomeLead:
      "One calm hub for everything you own — link platforms, run sync, explore your library, stats, and Game of the Day without juggling launchers.",
    connectPlatform: "Connect platform",
    statPlatforms: "Platforms",
    statPlatformsSub: "connected",
    statGames: "Games",
    statGamesSub: "unique games",
    statPlaytime: "Playtime",
    statPlaytimeSub: "total",
    statAvg: "Avg / game",
    statAvgSub: "per game",
    quickAccess: "Quick access",
    quickAccessLead: "Common destinations from your dashboard.",
    quickLibrary: "Library",
    quickLibraryDesc: "Browse, filter, and search your full collection",
    quickGotd: "Game of the Day",
    quickGotdDesc:
      "Case, card table, roulette, grid match, eliminator, slot, swipe — same filters as your library, many ways to pick.",
    quickStats: "Statistics",
    quickStatsDesc: "Playtime and platform breakdowns",
    connectedTitle: "Connected platforms",
    connectedLead: "Click a platform card to disconnect. Use Sync in the footer without leaving the dashboard.",
    addPlatform: "Add platform",
    emptyPlatforms: "No platforms connected yet.",
    emptyPlatformsLead: "Connect Steam, Epic, or another platform to import your library.",
    connectFirst: "Connect your first platform",
    connectedCardGames: "games",
    connectedAtLine: (dateTime) => `Connected ${dateTime}`,
    lastSyncedManual: (relative) => `Updated ${relative}`,
    lastSyncedAuto: (relative) => `Synced ${relative}`,
    connectedAccountPlaceholder: "Connected account",
    disconnectDialogTitle: (label) => `Disconnect ${label}?`,
    disconnectDialogConfirmWithGames: (count) =>
      count === 1
        ? "This removes the linked account and deletes 1 game imported from this store from your library."
        : `This removes the linked account and deletes ${count.toLocaleString()} games imported from this store from your library.`,
    disconnectDialogConfirmEmpty: "This removes the linked account. No games were imported from this store.",
    disconnectCancel: "Cancel",
    disconnectConfirm: "Disconnect",
    disconnectAria: (label) => `Disconnect ${label} — opens confirmation`,
  },
  tr: {
    welcomePrefix: "Hoş geldiniz",
    welcomeLead:
      "Dağınık kütüphaneleri tek sakin merkezde birleştirir: platformlarınızı güvenle bağlayın, koleksiyonunuzu sync ile güncel tutun; kütüphane, istatistik ve Günün oyunu ile oyuna odaklanın.",
    connectPlatform: "Platform bağla",
    statPlatforms: "Platformlar",
    statPlatformsSub: "bağlı",
    statGames: "Oyunlar",
    statGamesSub: "benzersiz oyun",
    statPlaytime: "Oyun süresi",
    statPlaytimeSub: "toplam",
    statAvg: "Ort. / oyun",
    statAvgSub: "oyun başına",
    quickAccess: "Hızlı erişim",
    quickAccessLead: "Panelden sık kullanılan sayfalar.",
    quickLibrary: "Kütüphane",
    quickLibraryDesc: "Tüm koleksiyonu gezün, filtreleyin ve arayın",
    quickGotd: "Günün oyunu",
    quickGotdDesc:
      "Kasa, kart masası, rulet, ızgara eşleştirme, elemeler, slot, kaydırma — kütüphaneyle aynı filtreler, birçok seçim modu.",
    quickStats: "İstatistikler",
    quickStatsDesc: "Oyun süresi ve platform dağılımı",
    connectedTitle: "Bağlı platformlar",
    connectedLead:
      "Bağlantıyı kesmek için platform kartına tıklayın. Panelden ayrılmadan alttaki Sync’i kullanın.",
    addPlatform: "Platform ekle",
    emptyPlatforms: "Henüz bağlı platform yok.",
    emptyPlatformsLead: "Kütüphanenizi içe aktarmak için Steam, Epic veya başka bir platform bağlayın.",
    connectFirst: "İlk platformunuzu bağlayın",
    connectedCardGames: "oyun",
    connectedAtLine: (dateTime) => `Bağlandı: ${dateTime}`,
    lastSyncedManual: (relative) => `Güncellendi · ${relative}`,
    lastSyncedAuto: (relative) => `Sync · ${relative}`,
    connectedAccountPlaceholder: "Bağlı hesap",
    disconnectDialogTitle: (label) => `${label} bağlantısı kaldırılsın mı?`,
    disconnectDialogConfirmWithGames: (count) =>
      count === 1
        ? "Bağlantı kaldırıldığında bu kaynaktan içe aktarılmış 1 oyun kütüphanenizden silinir."
        : `Bağlantı kaldırıldığında bu kaynaktan içe aktarılmış ${count.toLocaleString("tr-TR")} oyun kütüphanenizden silinir.`,
    disconnectDialogConfirmEmpty: "Bağlı hesap kaldırılır. Bu kaynaktan içe aktarılmış oyun yok.",
    disconnectCancel: "Vazgeç",
    disconnectConfirm: "Bağlantıyı kes",
    disconnectAria: (label) => `${label} — onay penceresini açar`,
  },
};

export type FooterUi = { brand: string; tagline: string };

export const footerCopy: Record<Locale, FooterUi> = {
  en: { brand: "CrossLib", tagline: "Your games, one place." },
  tr: { brand: "CrossLib", tagline: "Oyunlarınız, tek yerde." },
};

export const libraryUi: Record<
  Locale,
  {
    loadErr: string;
    invalidResponse: string;
    networkErr: string;
    allPlatforms: string;
    multiStore: string;
    mostPlayed: string;
    recentlyPlayed: string;
    sortName: string;
    searchPh: string;
    clearSearch: string;
    allThemes: string;
    gridView: string;
    listView: string;
    pageNav: string;
    firstPage: string;
    prevPage: string;
    nextPage: string;
    lastPage: string;
    jumpToPage: string;
    pageNumber: string;
    loadingLibrary: string;
    collectionEyebrow: string;
    pageTitle: string;
    addGames: string;
    findFilterTitle: string;
    findFilterLead: string;
    resetFiltersBold: string;
    findFilterTail: string;
    activeFilters: (n: number) => string;
    allGenres: string;
    allGames: string;
    duplicatesOnly: string;
    duplicatesPlatformOffHint: string;
    filterLabelPlatform: string;
    filterLabelGenre: string;
    filterLabelTheme: string;
    filterLabelPlayers: string;
    filterLabelSort: string;
    filterLabelLayout: string;
    playersAny: string;
    sortOptionNameAz: string;
    paginationFirst: string;
    paginationPrev: string;
    paginationNext: string;
    paginationLast: string;
    paginationGo: string;
    resetFiltersExplanation: string;
    resetAllFiltersButton: string;
    noFilterResultsTitle: string;
    noFilterResultsHint: string;
    showLabel: string;
    emptyLibraryHint: string;
    loadFailedLine: string;
    gameLabelOne: string;
    gameLabelMany: string;
    pageOf: (page: number, totalPages: number) => string;
    themePrefix: string;
    modePrefix: string;
    filtersSummary: (n: number) => string;
    libraryEmptyTitle: string;
    emptySyncBefore: string;
    emptySyncAfter: string;
    connectPlatformShort: string;
    loadWrong: string;
    tryAgain: string;
    emptyZeroDesc: string;
  }
> = {
  en: {
    loadErr: "Library could not be loaded.",
    invalidResponse: "Invalid response from server.",
    networkErr: "Network error while loading your library.",
    allPlatforms: "All platforms",
    multiStore: "Multi-store (duplicates)",
    mostPlayed: "Most played",
    recentlyPlayed: "Recently played",
    sortName: "Name",
    searchPh: "Search title or game description…",
    clearSearch: "Clear search",
    allThemes: "All themes",
    gridView: "Grid view",
    listView: "List view",
    pageNav: "Page navigation",
    firstPage: "First page",
    prevPage: "Previous page",
    nextPage: "Next page",
    lastPage: "Last page",
    jumpToPage: "Jump to page",
    pageNumber: "Page number",
    loadingLibrary: "Loading your library…",
    collectionEyebrow: "Collection",
    pageTitle: "Library",
    addGames: "Add games",
    findFilterTitle: "Find & filter",
    findFilterLead: "Search by title, duplicates view, platform, genre, theme, players, and sort.",
    resetFiltersBold: "Reset all filters",
    findFilterTail: "clears everything at once.",
    activeFilters: (n) => `${n} active`,
    allGenres: "All genres",
    allGames: "All games",
    duplicatesOnly: "Multi-store (duplicates only)",
    duplicatesPlatformOffHint:
      "Platform filter is off — showing every store you own a title on.",
    filterLabelPlatform: "Platform",
    filterLabelGenre: "Genre",
    filterLabelTheme: "Theme",
    filterLabelPlayers: "Players",
    filterLabelSort: "Sort",
    filterLabelLayout: "Layout",
    playersAny: "Any",
    sortOptionNameAz: "Name (A–Z)",
    paginationFirst: "First",
    paginationPrev: "Prev",
    paginationNext: "Next",
    paginationLast: "Last",
    paginationGo: "Go",
    resetFiltersExplanation:
      "Reset clears search, platform, genre, theme, players, sort, and duplicates view.",
    resetAllFiltersButton: "Reset all filters",
    noFilterResultsTitle: "No games match your filters.",
    noFilterResultsHint: "Try clearing search or widening filters, or add games manually.",
    showLabel: "Show",
    emptyLibraryHint:
      "No games in your library yet. Connect a store to import your titles, or add games manually.",
    loadFailedLine: "Library could not be loaded.",
    gameLabelOne: "game",
    gameLabelMany: "games",
    pageOf: (page, totalPages) => ` · Page ${page} of ${totalPages}`,
    themePrefix: "theme",
    modePrefix: "mode",
    filtersSummary: (n) => `${n} filter${n === 1 ? "" : "s"} active`,
    libraryEmptyTitle: "No games in your library yet",
    emptySyncBefore: "Connect a platform to sync your collection, or use",
    emptySyncAfter: "above to enter titles yourself.",
    connectPlatformShort: "Connect a platform",
    loadWrong: "Something went wrong while loading your library.",
    tryAgain: "Try again",
    emptyZeroDesc: "Connect a store to import your library, or add games manually.",
  },
  tr: {
    loadErr: "Kütüphane yüklenemedi.",
    invalidResponse: "Sunucudan geçersiz yanıt.",
    networkErr: "Kütüphane yüklenirken ağ hatası.",
    allPlatforms: "Tüm platformlar",
    multiStore: "Çoklu platform (yinelenenler)",
    mostPlayed: "En çok oynanan",
    recentlyPlayed: "Son oynananlar",
    sortName: "İsim",
    searchPh: "Başlık veya oyun açıklaması ara…",
    clearSearch: "Aramayı temizle",
    allThemes: "Tüm temalar",
    gridView: "Izgara görünümü",
    listView: "Liste görünümü",
    pageNav: "Sayfa gezintisi",
    firstPage: "İlk sayfa",
    prevPage: "Önceki sayfa",
    nextPage: "Sonraki sayfa",
    lastPage: "Son sayfa",
    jumpToPage: "Sayfaya git",
    pageNumber: "Sayfa numarası",
    loadingLibrary: "Kütüphaneniz yükleniyor…",
    collectionEyebrow: "Koleksiyon",
    pageTitle: "Kütüphane",
    addGames: "Oyun ekle",
    findFilterTitle: "Bul ve filtrele",
    findFilterLead:
      "Başlık, yinelenenler görünümü, platform, tür, tema, oyuncu sayısı ve sıralama ile arayın.",
    resetFiltersBold: "Tüm filtreleri sıfırla",
    findFilterTail: "tek seferde her şeyi temizler.",
    activeFilters: (n) => `${n} etkin`,
    allGenres: "Tüm türler",
    allGames: "Tüm oyunlar",
    duplicatesOnly: "Çoklu platform (yalnızca yinelenenler)",
    duplicatesPlatformOffHint:
      "Platform filtresi kapalı — bir oyunu birden fazla platformda sahip olduğunuz tüm kayıtlar listelenir.",
    filterLabelPlatform: "Platform",
    filterLabelGenre: "Tür",
    filterLabelTheme: "Tema",
    filterLabelPlayers: "Oyuncu",
    filterLabelSort: "Sıralama",
    filterLabelLayout: "Görünüm",
    playersAny: "Tümü",
    sortOptionNameAz: "İsim (A–Z)",
    paginationFirst: "İlk",
    paginationPrev: "Önceki",
    paginationNext: "Sonraki",
    paginationLast: "Son",
    paginationGo: "Git",
    resetFiltersExplanation:
      "Sıfırlama arama, platform, tür, tema, oyuncu, sıralama ve yinelenenler görünümünü temizler.",
    resetAllFiltersButton: "Tüm filtreleri sıfırla",
    noFilterResultsTitle: "Filtrelere uyan oyun yok.",
    noFilterResultsHint:
      "Aramayı temizlemeyi veya filtreleri genişletmeyi deneyin; ya da oyunları elle ekleyin.",
    showLabel: "Göster",
    emptyLibraryHint:
      "Kütüphanede henüz oyun yok. Platform bağlayıp içe aktarın veya oyunları elle ekleyin.",
    loadFailedLine: "Kütüphane yüklenemedi.",
    gameLabelOne: "oyun",
    gameLabelMany: "oyun",
    pageOf: (page, totalPages) => ` · Sayfa ${page} / ${totalPages}`,
    themePrefix: "tema",
    modePrefix: "mod",
    filtersSummary: (n) => `${n} filtre etkin`,
    libraryEmptyTitle: "Kütüphanede henüz oyun yok",
    emptySyncBefore: "Koleksiyonunuzu sync etmek için platform bağlayın veya",
    emptySyncAfter: "ile üstten kendiniz başlık girin.",
    connectPlatformShort: "Platform bağla",
    loadWrong: "Kütüphane yüklenirken bir sorun oluştu.",
    tryAgain: "Yeniden dene",
    emptyZeroDesc: "Platform bağlayarak kütüphanenizi içe aktarın veya oyunları elle ekleyin.",
  },
};

export const statsUi: Record<
  Locale,
  {
    noStatsTitle: string;
    noStatsLead: string;
    loading: string;
    loadFailedFallback: string;
    retry: string;
    connectedEyebrow: string;
    hoursScopeTitle: string;
    hoursScopeLead: string;
    chipsAria: string;
    noLinkedYet: string;
    disconnectedHint: string;
    topGenres: string;
    fullLibrary: string;
    noGenreData: string;
    listingsPerStore: string;
    noPlatformData: string;
    genreCol: string;
  }
> = {
  en: {
    noStatsTitle: "No statistics yet",
    noStatsLead:
      "After you connect a platform and sync, your playtime and library breakdowns will appear here.",
    loading: "Loading statistics…",
    loadFailedFallback: "Could not load statistics.",
    retry: "Retry",
    connectedEyebrow: "Connected libraries",
    hoursScopeTitle: "Hours and rankings use these stores only",
    hoursScopeLead:
      "Hours, tops, and monthly activity only count the platforms listed below. Other sections say when they use your full catalog.",
    chipsAria: "Linked and remembered store accounts",
    noLinkedYet: "No linked accounts yet.",
    disconnectedHint: "Disconnected — reconnect from Connect or Dashboard to sync again",
    topGenres: "Top genres",
    fullLibrary: "Full library",
    noGenreData: "No genre data yet.",
    listingsPerStore: "Listings per store",
    noPlatformData: "No platform data yet.",
    genreCol: "Genre",
  },
  tr: {
    noStatsTitle: "Henüz istatistik yok",
    noStatsLead: "Bir mağaza bağlayıp senk sonrası oyun süresi ve kütüphane dökümü burada görünür.",
    loading: "İstatistikler yükleniyor…",
    loadFailedFallback: "İstatistikler yüklenemedi.",
    retry: "Yeniden dene",
    connectedEyebrow: "Bağlı kütüphaneler",
    hoursScopeTitle: "Süre ve sıralamalar yalnızca bu mağazaları kullanır",
    hoursScopeLead:
      "Süreler, üst listeler ve aylık etkinlik yalnızca aşağıdaki platformları sayar. Diğer bölümler tam katalog kullandığında belirtir.",
    chipsAria: "Bağlı ve hatırlanan mağaza hesapları",
    noLinkedYet: "Henüz bağlı hesap yok.",
    disconnectedHint: "Bağlı değil — yeniden senk için Bağlan veya Panel’i kullanın",
    topGenres: "Öne çıkan türler",
    fullLibrary: "Tüm kütüphane",
    noGenreData: "Henüz tür verisi yok.",
    listingsPerStore: "Mağaza başına kayıtlar",
    noPlatformData: "Henüz mağaza verisi yok.",
    genreCol: "Tür",
  },
};

/** Marketing home — full landing in both locales. */
export const landingCopy: Record<
  Locale,
  {
    metaTitle: string;
    metaDesc: string;
    heroBadge: string;
    heroLine1: string;
    heroLine2: string;
    heroLine3: string;
    heroLead: string;
    ctaDashboard: string;
    ctaBegin: string;
    ctaHaveAccount: string;
    bullet1: string;
    bullet2: string;
    bullet3: string;
    coverCaption: string;
    coverUnified: string;
    marqueeTitle: string;
    marqueeSub: string;
    featuresTitle: string;
    featuresLead: string;
    f1t: string;
    f1b: string;
    f2t: string;
    f2b: string;
    f3t: string;
    f3b: string;
    f4t: string;
    f4b: string;
    trust1t: string;
    trust1b: string;
    trust1tag1: string;
    trust1tag2: string;
    trust2t: string;
    trust2b: string;
    trust3t: string;
    trust3b: string;
    finalTitle: string;
    finalSubtitle: string;
    finalLead: string;
    finalOpenApp: string;
    finalGetStarted: string;
    finalLogIn: string;
    marqueeAria: string;
    playWatermark: string;
  }
> = {
  en: {
    metaTitle: "CrossLib — Your games, one place",
    metaDesc:
      "Unify Steam, Epic, Xbox, GOG, PlayStation and more. Sync libraries, track playtime, and pick what to play next.",
    heroBadge: "CrossLib",
    heroLine1: "Stop",
    heroLine2: "tab-hopping.",
    heroLine3: "Start choosing.",
    heroLead:
      "CrossLib merges Steam, Epic, consoles, and more into one glass-dark dashboard—sync, browse, and let Game of the Day break decision fatigue.",
    ctaDashboard: "Dashboard",
    ctaBegin: "Begin free",
    ctaHaveAccount: "Have an account?",
    bullet1: "Secure linking",
    bullet2: "Sync on your schedule",
    bullet3: "Game of the Day included",
    coverCaption:
      "Decorative artwork—after you connect stores, your real library and stats replace placeholders in-app.",
    coverUnified: "Your covers, unified",
    marqueeTitle: "Stores we stitch together",
    marqueeSub: "Same CrossLib shelf — each storefront keeps its own vibe.",
    featuresTitle: "Built for collectors, not clutter",
    featuresLead:
      "A calmer surface for the same explosive backlog—organized by design, not by launcher defaults.",
    f1t: "Link every storefront",
    f1b:
      "OAuth where it exists; sensible fallbacks elsewhere. One user id owns every row you sync.",
    f2t: "A shelf that scales",
    f2b: "Filters, search, and a single grid across every title—stubs enrich quietly over time.",
    f3t: "Pick, don’t scroll",
    f3b: "Reels, cards, roulette: modes that only pull from games you already paid for.",
    f4t: "Hours with context",
    f4b: "Playtime totals and platform splits so your backlog has numbers, not guesswork.",
    trust1t: "Scoped to you",
    trust1b:
      "Platform accounts and library entries stay under your CrossLib user id—sign in on a new machine, the same shelves return.",
    trust1tag1: "JWT session",
    trust1tag2: "On-demand sync",
    trust2t: "Feels like the rest of CrossLib",
    trust2b:
      "Starfield backdrop, glass nav, zen audio—the landing is the same universe as your dashboard.",
    trust3t: "Decision tools, not ads",
    trust3b:
      "Every Game of the Day mode respects ownership—no storefront upsell, just your library surfacing what’s next.",
    finalTitle: "Own the night session.",
    finalSubtitle: "One sign-in. Every store.",
    finalLead:
      "Wire up your accounts, run a sync, spin Game of the Day—tonight’s game is already in your library.",
    finalOpenApp: "Open app",
    finalGetStarted: "Get started",
    finalLogIn: "Log in",
    marqueeAria: "Supported platforms",
    playWatermark: "Play",
  },
  tr: {
    metaTitle: "CrossLib — Oyunlarınız, tek yerde",
    metaDesc:
      "Steam, Epic, Xbox, GOG, PlayStation ve daha fazlasını birleştirin. Kütüphaneleri senkronlayın, süreleri takip edin, sıradaki oyunu seçin.",
    heroBadge: "CrossLib",
    heroLine1: "Sekme",
    heroLine2: "zıplamayı bırakın.",
    heroLine3: "Seçmeye başlayın.",
    heroLead:
      "CrossLib, Steam, Epic, konsollar ve daha fazlasını tek bir cam-karanlık panele toplar — senkronlayın, gezinin, Günün oyunuyla karar yorgunluğunu kırın.",
    ctaDashboard: "Panel",
    ctaBegin: "Ücretsiz başla",
    ctaHaveAccount: "Hesabınız var mı?",
    bullet1: "Güvenli bağlantı",
    bullet2: "Senkron sizin programınızda",
    bullet3: "Günün oyunu dahil",
    coverCaption:
      "Dekoratif görsel — mağazaları bağladığınızda uygulamada gerçek kütüphane ve istatistikler gelir.",
    coverUnified: "Kapaklarınız, bir arada",
    marqueeTitle: "Bir araya getirdiğimiz mağazalar",
    marqueeSub: "Aynı CrossLib rafı — her mağaza kendi havasını korur.",
    featuresTitle: "Koleksiyoncular için, karmaşa için değil",
    featuresLead:
      "Aynı patlamış birikim listesi için daha sakin bir yüzey — tasarımla düzenli, launcher varsayılanlarıyla değil.",
    f1t: "Her mağazayı bağlayın",
    f1b:
      "OAuth olan her yerde; diğer yerlerde mantıklı yedekler. Tek kullanıcı kimliği senkronladığınız her satıra sahip.",
    f2t: "Ölçeklenen bir raf",
    f2b: "Filtreler, arama ve tek ızgara — çubuklar zamanla sessizce zenginleşir.",
    f3t: "Kaydırma değil, seçim",
    f3b: "Şerit, kart, rulet: yalnızca satın aldığınız oyunlardan çeken modlar.",
    f4t: "Bağlamla birlikte saatler",
    f4b: "Oyun süresi toplamları ve mağaza dilimleri — tahmin değil, rakam.",
    trust1t: "Size özel kapsam",
    trust1b:
      "Mağaza hesapları ve kütüphane kayıtları CrossLib kullanıcı kimliğinizde kalır — yeni cihazda oturum açın, aynı raflar döner.",
    trust1tag1: "JWT oturum",
    trust1tag2: "İsteğe bağlı senk",
    trust2t: "CrossLib’in geri kalanı gibi",
    trust2b:
      "Yıldız alanı, cam gezinme, zen ses — açılış sayfası panelinizle aynı evrende.",
    trust3t: "Karar araçları, reklam değil",
    trust3b:
      "Günün oyununun her modu sahipliğe saygıdır — mağaza dayatması yok, kütüphaneniz sırada ne olduğunu gösterir.",
    finalTitle: "Oyun gecesine hükmedin.",
    finalSubtitle: "Tek giriş. Her mağaza.",
    finalLead:
      "Hesapları bağlayın, senk çalıştırın, Günün oyununu çevirin — bu geceki oyun zaten kütüphanenizde.",
    finalOpenApp: "Uygulamayı aç",
    finalGetStarted: "Başla",
    finalLogIn: "Giriş yap",
    marqueeAria: "Desteklenen platformlar",
    playWatermark: "Oyna",
  },
};
