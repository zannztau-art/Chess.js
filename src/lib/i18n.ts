export type LanguageCode = 'id' | 'en' | 'es' | 'ru' | 'ja' | 'zh';

export interface LanguageMeta {
  code: LanguageCode;
  short: string;
  label: string;
  aiLanguageName: string;
}

export const LANGUAGES: LanguageMeta[] = [
  { code: 'id', short: 'ID', label: 'Indonesia', aiLanguageName: 'Bahasa Indonesia' },
  { code: 'en', short: 'EN', label: 'English', aiLanguageName: 'English' },
  { code: 'es', short: 'ES', label: 'Español', aiLanguageName: 'Español (Spanish)' },
  { code: 'ru', short: 'RU', label: 'Русский', aiLanguageName: 'Русский (Russian)' },
  { code: 'ja', short: 'JA', label: '日本語', aiLanguageName: '日本語 (Japanese)' },
  { code: 'zh', short: 'ZH', label: '中文', aiLanguageName: '简体中文 (Simplified Chinese)' },
];

export const DEFAULT_LANGUAGE: LanguageCode = 'id';
export const LANGUAGE_STORAGE_KEY = 'chess_js_lang';

export function isValidLanguage(value: unknown): value is LanguageCode {
  return (
    value === 'id' ||
    value === 'en' ||
    value === 'es' ||
    value === 'ru' ||
    value === 'ja' ||
    value === 'zh'
  );
}

export interface TranslationDict {
  // Header & Navigation
  navLabel: string;
  navLobby: string;
  navSimLong: string;
  navSimShort: string;
  navPvpLong: string;
  navPvpShort: string;
  navAndroidLong: string;
  navAndroidShort: string;
  loginBtn: string;
  zipLong: string;
  zipShort: string;
  zipLoading: string;
  langSelectLabel: string;
  backToLobby: string;
  templateLabel: string;
  tplClassicWood: string;
  tplTournamentGreen: string;
  tplOceanSlate: string;
  tplMarbleNoir: string;
  tplRosewoodGold: string;

  // Lobby Hub
  hubTitleGuest: string;
  hubTitleUser: string;
  hubSubtitle: string;
  hubLoginCta: string;
  hubFeature1: string;
  hubSimTitle: string;
  hubSimDesc: string;
  hubSimSandbox: string;
  hubSimSandboxDesc: string;
  hubSimEngine: string;
  hubSimEngineDesc: string;
  hubSimDenia: string;
  hubSimDeniaDesc: string;
  hubSimAiVsAi: string;
  hubSimAiVsAiDesc: string;
  hubOpenSim: string;
  hubFeature2: string;
  hubPvpTitle: string;
  hubPvpDesc: string;
  hubActiveTables: string;
  hubRoomsTitle: string;
  hubRoomsChecking: string;
  hubRoomsWaiting: string;
  hubRoomsPlayingOnly: string;
  hubRoomsEmpty: string;
  hubLeaderboardTitle: string;
  hubLeaderboardDesc: string;
  hubHistoryTitle: string;
  hubHistoryDesc: string;
  hubEnterPvp: string;
  hubAndroidNote: string;
  hubAndroidLink: string;

  // Simulator
  simTitle: string;
  simSubtitle: string;
  modeLabel: string;
  modeSandbox: string;
  modeAiBlack: string;
  modeAiWhite: string;
  modeDeniaBlack: string;
  modeDeniaWhite: string;
  modeAiVsAi: string;
  depthLabel: string;
  aiWhiteLabel: string;
  aiBlackLabel: string;
  speedLabel: string;
  speedSlow: string;
  speedNormal: string;
  speedFast: string;
  startDuel: string;
  pauseDuel: string;
  themeLight: string;
  themeDark: string;
  flipBtn: string;
  undoBtn: string;
  resetBtn: string;
  tabChat: string;
  tabCode: string;
  tabScoresheet: string;
  whiteSide: string;
  blackSide: string;
  statusContactingApi: string;
  statusEngineThinking: string;
  statusDeniaThinking: string;
  statusCheckmate: string;
  statusStalemate: string;
  statusDraw: string;
  statusTurn: string;
  statusCheck: string;
  footerText: string;
  footerLink: string;
  deniaBadge: string;
  deniaTitle: string;
  deniaSub: string;
  deniaThinkingTag: string;

  // Chatbot & Coach
  chatTitle: string;
  chatClear: string;
  chatConfigTitle: string;
  chatConfigByok: string;
  chatCoachLabel: string;
  chatProviderLabel: string;
  chatModelLabel: string;
  chatCustomModelOption: string;
  chatCustomModelLabel: string;
  chatCustomEndpointLabel: string;
  chatApiKeyLabel: string;
  chatOptionalKey: string;
  chatShowKey: string;
  chatHideKey: string;
  chatKeyPlaceholderOpenAi: string;
  chatKeyPlaceholderClaude: string;
  chatKeyPlaceholderCustom: string;
  chatGeminiActiveTitle: string;
  chatGeminiActiveDesc: string;
  chatUseOwnKey: string;
  chatAutoReply: string;
  chatRememberKey: string;
  chatGeminiNote: string;
  chatByokNote: string;
  chatEmptyGemini: string;
  chatEmptyByok: string;
  chatExecutedMoves: string;
  chatPlaceholder: string;
  chatInputAria: string;
  chatSend: string;
  chatCancel: string;
  shortcutBestMove: string;
  shortcutBestMovePrompt: string;
  shortcutAnalyze: string;
  shortcutAnalyzePrompt: string;
  shortcutCaro: string;
  shortcutCaroPrompt: string;
  chatErrorConfigTitle: string;
  chatErrorConfigMsg: string;
  chatErrorKeyTitle: string;
  chatErrorKeyMsg: string;
  chatAbortedTitle: string;
  chatAbortedMsg: string;
  chatFailedTitle: string;
  chatYou: string;
  chatLegalWarnTitle: string;
  chatLegalWarnMsg: string;
  chatAutoPrompt: string;

  // Account & Profile Modal
  accTitleSignedIn: string;
  accTitleGuest: string;
  accSubSignedIn: string;
  accSubGuest: string;
  accClose: string;
  accGoogle: string;
  accProcessing: string;
  accOrEmail: string;
  accTabLogin: string;
  accTabRegister: string;
  accPlayerName: string;
  accPlayerNamePlaceholder: string;
  accEmail: string;
  accPassword: string;
  accPasswordPlaceholder: string;
  accSubmitLogin: string;
  accSubmitRegister: string;
  accEmailNote: string;
  accEmailSetupHint: string;
  accVerifyTitle: string;
  accVerifyDesc: string;
  accResend: string;
  accCheckStatus: string;
  accRatingTitle: string;
  accStatPlayed: string;
  accStatWins: string;
  accStatLosses: string;
  accStatDraws: string;
  accStatWinRate: string;
  accStatStreak: string;
  accStatBestStreak: string;
  accHistoryTitle: string;
  accHistoryLoading: string;
  accHistoryEmpty: string;
  accHistoryError: string;
  accCustomizeTitle: string;
  accFieldDisplayName: string;
  accFieldBio: string;
  accBioPlaceholder: string;
  accFieldAvatar: string;
  accFieldPlaystyle: string;
  accFieldAccent: string;
  accSaveProfile: string;
  accSavedNotice: string;
  accSignOut: string;
  accSignupNotice: string;
  accResendNotice: string;
  accRefreshNotice: string;
  accResWin: string;
  accResLoss: string;
  accResDraw: string;
  accRated: string;
  accCasual: string;
  accMovesUnit: string;
  playstyleBalanced: string;
  playstyleAggressive: string;
  playstylePositional: string;
  playstyleTactical: string;
  playstyleSolid: string;
  playstyleCurious: string;
  accentClubGreen: string;
  accentClassicAmber: string;
  accentStrategyBlue: string;
  accentBossCrimson: string;
  accentSlateMono: string;
  avatarNone: string;
  avatarKing: string;
  avatarQueen: string;
  avatarRook: string;
  avatarBishop: string;
  avatarKnight: string;
  avatarPawn: string;
  avatarDenia: string;

  // AI Language Directive
  aiLangDirective: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  id: {
    navLabel: 'Navigasi utama',
    navLobby: 'Lobby',
    navSimLong: 'Simulator',
    navSimShort: 'Sim',
    navPvpLong: 'PvP Online',
    navPvpShort: 'PvP',
    navAndroidLong: 'Android',
    navAndroidShort: 'Kode',
    loginBtn: 'Masuk',
    zipLong: 'Unduh ZIP',
    zipShort: 'ZIP',
    zipLoading: 'Menyiapkan...',
    langSelectLabel: 'Pilih bahasa',
    backToLobby: 'Kembali ke Lobby',
    templateLabel: 'Template tampilan',
    tplClassicWood: 'Kayu Klasik',
    tplTournamentGreen: 'Hijau Turnamen',
    tplOceanSlate: 'Biru Samudra',
    tplMarbleNoir: 'Marmer Monokrom',
    tplRosewoodGold: 'Mahoni Emas',

    hubTitleGuest: 'Pilih Arena Bermain Anda.',
    hubTitleUser: 'Halo, {name}.',
    hubSubtitle:
      'Dua jalur utama dalam satu ruang catur: latih strategi bersama mesin, Boss Bot Denia, dan AI Coach di Simulator, atau tanding real-time dengan rating ELO di PvP Online.',
    hubLoginCta: 'Masuk untuk Simpan ELO',
    hubFeature1: 'Fitur Utama 01',
    hubSimTitle: 'Simulator & AI',
    hubSimDesc:
      'Main bebas, uji pembukaan dengan notasi PGN/FEN, tantang mesin lokal (Depth 1-3) atau Boss Bot Denia (ELO 9999), tonton duel AI vs AI, dan konsultasi dengan 11 AI Coach.',
    hubSimSandbox: 'Simulasi Bebas',
    hubSimSandboxDesc: 'Mainkan kedua sisi atau analisa dengan AI Coach',
    hubSimEngine: 'Lawan Mesin Lokal',
    hubSimEngineDesc: 'Pilih level Depth 1 sampai Depth 3',
    hubSimDenia: 'Tantang Denia (BOSS • 9999)',
    hubSimDeniaDesc: 'Depth 4 taktis dengan dialog karakter dinamis',
    hubSimAiVsAi: 'Duel AI vs AI',
    hubSimAiVsAiDesc: 'Saksikan dua mesin catur bertanding otomatis',
    hubOpenSim: 'Buka Simulator',
    hubFeature2: 'Fitur Utama 02',
    hubPvpTitle: 'PvP Online & ELO',
    hubPvpDesc:
      'Buat meja pribadi atau bergabung lewat kode undangan. Pilih partai Berperingkat (ELO) atau Santai lengkap dengan kontrol waktu, obrolan meja, papan peringkat, dan riwayat akun.',
    hubActiveTables: 'Meja Aktif',
    hubRoomsTitle: 'Daftar Meja & Buat Room',
    hubRoomsChecking: 'Memeriksa meja aktif saat ini...',
    hubRoomsWaiting: '{waiting} meja menunggu lawan · {playing} sedang bermain',
    hubRoomsPlayingOnly: '{playing} pertandingan berlangsung. Tonton atau buat meja baru',
    hubRoomsEmpty: 'Buat meja baru dan bagikan kode ke lawan Anda',
    hubLeaderboardTitle: 'Papan Peringkat ELO',
    hubLeaderboardDesc: 'Pantau peringkat teratas, tingkat pemain, dan rasio kemenangan',
    hubHistoryTitle: 'Riwayat & Statistik Akun',
    hubHistoryDesc: 'Lihat rekam jejak pertandingan dan perubahan ELO tiap partai',
    hubEnterPvp: 'Masuk Lobby PvP',
    hubAndroidNote: 'Tersedia juga kode sumber aplikasi Android Kotlin & Jetpack Compose ({count} file).',
    hubAndroidLink: 'Lihat Proyek Android',

    simTitle: 'Papan Catur & Pendamping AI',
    simSubtitle: 'Simulator interaktif lengkap dengan 11 AI Coach, mesin lokal, dan Boss Bot Denia ({count} file Android siap diunduh).',
    modeLabel: 'Mode',
    modeSandbox: 'Simulasi Bebas',
    modeAiBlack: 'Lawan Mesin (Anda Putih)',
    modeAiWhite: 'Lawan Mesin (Anda Hitam)',
    modeDeniaBlack: 'BOSS Denia • 9999 (Anda Putih)',
    modeDeniaWhite: 'BOSS Denia • 9999 (Anda Hitam)',
    modeAiVsAi: 'AI vs AI',
    depthLabel: 'Depth',
    aiWhiteLabel: 'AI Putih',
    aiBlackLabel: 'AI Hitam',
    speedLabel: 'Kecepatan',
    speedSlow: 'Lambat (1.2d)',
    speedNormal: 'Normal (0.65d)',
    speedFast: 'Cepat (0.25d)',
    startDuel: 'Mulai Duel AI',
    pauseDuel: 'Jeda Duel AI',
    themeLight: 'Ganti ke tema terang',
    themeDark: 'Ganti ke tema gelap',
    flipBtn: 'Putar',
    undoBtn: 'Undo',
    resetBtn: 'Reset',
    tabChat: 'AI Coach',
    tabCode: 'Kode & Mesin',
    tabScoresheet: 'Buku Skor',
    whiteSide: 'Putih',
    blackSide: 'Hitam',
    statusContactingApi: 'Menghubungi AI Coach...',
    statusEngineThinking: 'Mesin lokal sedang menganalisis langkah terbaik...',
    statusDeniaThinking: 'Denia sedang mengkalkulasi garis terdalam (Depth 4)...',
    statusCheckmate: 'SKAKMAT: {winner} menang.',
    statusStalemate: 'Permainan berakhir seri (Stalemate).',
    statusDraw: 'Permainan berakhir seri (Remis).',
    statusTurn: 'Giliran {side} melangkah.',
    statusCheck: 'Giliran {side} melangkah (Skak).',
    footerText: 'chess.js · Web Simulator & Proyek Android Kotlin + Jetpack Compose',
    footerLink: 'Lihat {count} file Kotlin & Compose',
    deniaBadge: 'BOSS • ELO 9999',
    deniaTitle: 'Denia (Wuthering Waves)',
    deniaSub: 'Engine taktis Depth 4 + Quiescence (non-blocking)',
    deniaThinkingTag: 'Sedang berpikir...',

    chatTitle: 'AI Coach & Chatbot Catur',
    chatClear: 'Bersihkan',
    chatConfigTitle: 'Pengaturan Koneksi API',
    chatConfigByok: 'Pengaturan Koneksi API (BYOK)',
    chatCoachLabel: 'Persona AI Coach',
    chatProviderLabel: 'Penyedia API',
    chatModelLabel: 'Model AI',
    chatCustomModelOption: 'Model kustom (ketik manual)...',
    chatCustomModelLabel: 'Nama Model Kustom',
    chatCustomEndpointLabel: 'URL Endpoint Chat Completions',
    chatApiKeyLabel: 'API Key',
    chatOptionalKey: 'Opsional untuk Custom',
    chatShowKey: 'Lihat API Key',
    chatHideKey: 'Sembunyikan API Key',
    chatKeyPlaceholderOpenAi: 'Tempel API Key OpenAI (sk-...)',
    chatKeyPlaceholderClaude: 'Tempel API Key Anthropic (sk-ant-...)',
    chatKeyPlaceholderCustom: 'Tempel API Key jika endpoint membutuhkannya',
    chatGeminiActiveTitle: 'Koneksi API Gemini aktif lewat server',
    chatGeminiActiveDesc: 'Siap dipakai langsung. Untuk API Key pribadi, pilih OpenAI, Claude, atau Custom.',
    chatUseOwnKey: 'Pakai API Key Sendiri',
    chatAutoReply: 'Auto-balas langkah saya di papan via AI Coach',
    chatRememberKey: 'Simpan kunci sementara selama tab ini terbuka (sessionStorage)',
    chatGeminiNote: 'Permintaan Google Gemini diproses otomatis melalui server aplikasi.',
    chatByokNote: 'Permintaan dikirim langsung dari browser ke API pilihan Anda tanpa server perantara.',
    chatEmptyGemini: 'Kirim pesan seperti "Jalan dengan e4", "Balas dengan c6 dan jelaskan Caro-Kann", atau "Analisa posisi sekarang".',
    chatEmptyByok: 'Masukkan API Key di atas, lalu kirim pesan seperti "Jalan dengan e4" atau "Analisa posisi sekarang".',
    chatExecutedMoves: 'Dijalankan di papan:',
    chatPlaceholder: 'Contoh: Jalankan c6 lalu jelaskan rencananya...',
    chatInputAria: 'Pesan ke AI Coach',
    chatSend: 'Kirim',
    chatCancel: 'Batalkan',
    shortcutBestMove: 'Suruh AI Jalan',
    shortcutBestMovePrompt: 'Jalan 1 langkah terbaik untuk giliran sekarang dan jelaskan alasan singkatnya.',
    shortcutAnalyze: 'Analisa Posisi',
    shortcutAnalyzePrompt: 'Analisa posisi papan saat ini: siapa lebih unggul dan apa ancaman utamanya?',
    shortcutCaro: 'Demo Caro-Kann',
    shortcutCaroPrompt: 'Reset papan lalu mainkan pembukaan Caro-Kann 1. e4 c6 2. d4 d5 dan jelaskan ide utamanya.',
    chatErrorConfigTitle: 'Konfigurasi Belum Lengkap',
    chatErrorConfigMsg: 'Isi nama model terlebih dahulu pada Pengaturan Koneksi API.',
    chatErrorKeyTitle: 'API Key Kosong',
    chatErrorKeyMsg: 'Masukkan API Key untuk penyedia yang dipilih sebelum mengirim pesan.',
    chatAbortedTitle: 'Dibatalkan',
    chatAbortedMsg: 'Permintaan ke AI Coach dibatalkan oleh pengguna.',
    chatFailedTitle: 'Gagal Menghubungi API',
    chatYou: 'Anda',
    chatLegalWarnTitle: 'Peringatan Validasi Langkah',
    chatLegalWarnMsg: 'Langkah "{move}" dari AI tidak legal di posisi ini dan dilewati.',
    chatAutoPrompt: 'Saya baru menjalankan langkah {move}. Sekarang giliranmu: pilih 1 langkah legal di papan dan jelaskan singkat alasanmu!',

    accTitleSignedIn: 'Profil & Akun',
    accTitleGuest: 'Masuk ke chess.js',
    accSubSignedIn: 'Rating ELO terpisah, rekor, dan kustomisasi profil tersimpan di cloud.',
    accSubGuest: 'Simpan rating ELO, masuk papan peringkat, dan catat riwayat PvP.',
    accClose: 'Tutup dialog akun',
    accGoogle: 'Lanjutkan dengan Google',
    accProcessing: 'Memproses...',
    accOrEmail: 'atau dengan Email',
    accTabLogin: 'Masuk',
    accTabRegister: 'Daftar Baru',
    accPlayerName: 'Nama Pemain',
    accPlayerNamePlaceholder: 'Contoh: Bima Pratama',
    accEmail: 'Email',
    accPassword: 'Kata Sandi',
    accPasswordPlaceholder: 'Minimal 6 karakter',
    accSubmitLogin: 'Masuk dengan Email',
    accSubmitRegister: 'Daftar Akun',
    accEmailNote: 'Login dengan Google langsung aktif. Untuk opsi Email/Password, aktifkan provider tersebut di Firebase Console apabila belum tersedia.',
    accEmailSetupHint: 'Buka Firebase Console proyek {project} -> Authentication -> Sign-in method -> aktifkan Email/Password, lalu coba lagi.',
    accVerifyTitle: 'Email belum diverifikasi',
    accVerifyDesc: 'Verifikasi email diperlukan sebelum skor ELO dan perubahan profil disimpan ke cloud.',
    accResend: 'Kirim Ulang',
    accCheckStatus: 'Cek Status',
    accRatingTitle: 'Rating per Kategori',
    accStatPlayed: 'Main',
    accStatWins: 'Menang',
    accStatLosses: 'Kalah',
    accStatDraws: 'Seri',
    accStatWinRate: 'Win Rate',
    accStatStreak: 'Streak',
    accStatBestStreak: 'Rekor',
    accHistoryTitle: '10 Pertandingan Terakhir',
    accHistoryLoading: 'Memuat riwayat pertandingan...',
    accHistoryEmpty: 'Belum ada riwayat pertandingan PvP yang tersimpan.',
    accHistoryError: 'Gagal memuat riwayat pertandingan.',
    accCustomizeTitle: 'Kustomisasi Profil',
    accFieldDisplayName: 'Username',
    accFieldBio: 'Bio (maks 120 karakter)',
    accBioPlaceholder: 'Tulis gaya bermain atau target catur Anda...',
    accFieldAvatar: 'Avatar Preset',
    accFieldPlaystyle: 'Tag Gaya Bermain',
    accFieldAccent: 'Warna Aksen',
    accSaveProfile: 'Simpan Profil',
    accSavedNotice: 'Profil berhasil diperbarui dan disimpan.',
    accSignOut: 'Keluar dari Akun',
    accSignupNotice: 'Akun dibuat. Cek kotak masuk email Anda untuk memverifikasi akun.',
    accResendNotice: 'Email verifikasi telah dikirim ulang.',
    accRefreshNotice: 'Status akun diperbarui.',
    accResWin: 'Menang',
    accResLoss: 'Kalah',
    accResDraw: 'Seri',
    accRated: 'Berperingkat',
    accCasual: 'Santai',
    accMovesUnit: 'langkah',
    playstyleBalanced: 'Seimbang',
    playstyleAggressive: 'Menyerang',
    playstylePositional: 'Posisional',
    playstyleTactical: 'Taktis',
    playstyleSolid: 'Solid',
    playstyleCurious: 'Pembelajar',
    accentClubGreen: 'Hijau Klub',
    accentClassicAmber: 'Amber Klasik',
    accentStrategyBlue: 'Biru Strategi',
    accentBossCrimson: 'Crimson Boss',
    accentSlateMono: 'Slate Monokrom',
    avatarNone: 'Default',
    avatarKing: 'Raja',
    avatarQueen: 'Menteri',
    avatarRook: 'Benteng',
    avatarBishop: 'Gajah',
    avatarKnight: 'Kuda',
    avatarPawn: 'Pion',
    avatarDenia: 'Denia',

    aiLangDirective:
      'WAJIB jawab seluruh isi field "reply" dalam Bahasa Indonesia yang alami, jelas, dan ringkas. Jangan gunakan karakter em dash.',
  },

  en: {
    navLabel: 'Primary navigation',
    navLobby: 'Lobby',
    navSimLong: 'Simulator',
    navSimShort: 'Sim',
    navPvpLong: 'PvP Online',
    navPvpShort: 'PvP',
    navAndroidLong: 'Android',
    navAndroidShort: 'Code',
    loginBtn: 'Sign in',
    zipLong: 'Download ZIP',
    zipShort: 'ZIP',
    zipLoading: 'Preparing...',
    langSelectLabel: 'Select language',
    backToLobby: 'Back to Lobby',
    templateLabel: 'Display template',
    tplClassicWood: 'Classic Wood',
    tplTournamentGreen: 'Tournament Green',
    tplOceanSlate: 'Ocean Slate',
    tplMarbleNoir: 'Marble Noir',
    tplRosewoodGold: 'Rosewood Gold',

    hubTitleGuest: 'Choose Your Arena.',
    hubTitleUser: 'Hello, {name}.',
    hubSubtitle:
      'Two main destinations in one chess space: train with the engine, Boss Bot Denia, and AI Coaches in the Simulator, or play real-time rated matches in PvP Online.',
    hubLoginCta: 'Sign in to Save ELO',
    hubFeature1: 'Primary Mode 01',
    hubSimTitle: 'Simulator & AI',
    hubSimDesc:
      'Play freely, test openings with PGN/FEN notation, challenge the local engine (Depth 1-3) or Boss Bot Denia (ELO 9999), watch AI vs AI, and consult 11 AI Coaches.',
    hubSimSandbox: 'Free Sandbox',
    hubSimSandboxDesc: 'Play both sides or analyze with an AI Coach',
    hubSimEngine: 'Local Engine Match',
    hubSimEngineDesc: 'Choose engine level from Depth 1 to Depth 3',
    hubSimDenia: 'Challenge Denia (BOSS • 9999)',
    hubSimDeniaDesc: 'Depth 4 tactical engine with dynamic character lines',
    hubSimAiVsAi: 'AI vs AI Duel',
    hubSimAiVsAiDesc: 'Watch two local engines battle automatically',
    hubOpenSim: 'Open Simulator',
    hubFeature2: 'Primary Mode 02',
    hubPvpTitle: 'PvP Online & ELO',
    hubPvpDesc:
      'Create a private room or join with an invite code. Choose Rated (ELO) or Casual games with time controls, table chat, leaderboard, and match history.',
    hubActiveTables: 'Active Tables',
    hubRoomsTitle: 'Room List & Create Table',
    hubRoomsChecking: 'Checking active tables...',
    hubRoomsWaiting: '{waiting} waiting · {playing} playing now',
    hubRoomsPlayingOnly: '{playing} live matches in progress. Spectate or create a room',
    hubRoomsEmpty: 'Create a new room and share the code with your opponent',
    hubLeaderboardTitle: 'ELO Leaderboard',
    hubLeaderboardDesc: 'Track top players, tiers, and win rates',
    hubHistoryTitle: 'Account History & Stats',
    hubHistoryDesc: 'Review past matches and ELO swings per game',
    hubEnterPvp: 'Enter PvP Lobby',
    hubAndroidNote: 'Android Kotlin & Jetpack Compose source bundle also included ({count} files).',
    hubAndroidLink: 'View Android Project',

    simTitle: 'Chessboard & AI Companion',
    simSubtitle: 'Interactive simulator with 11 AI Coaches, local engine, and Boss Bot Denia ({count} Android files ready).',
    modeLabel: 'Mode',
    modeSandbox: 'Free Sandbox',
    modeAiBlack: 'Vs Engine (You White)',
    modeAiWhite: 'Vs Engine (You Black)',
    modeDeniaBlack: 'BOSS Denia • 9999 (You White)',
    modeDeniaWhite: 'BOSS Denia • 9999 (You Black)',
    modeAiVsAi: 'AI vs AI',
    depthLabel: 'Depth',
    aiWhiteLabel: 'AI White',
    aiBlackLabel: 'AI Black',
    speedLabel: 'Speed',
    speedSlow: 'Slow (1.2s)',
    speedNormal: 'Normal (0.65s)',
    speedFast: 'Fast (0.25s)',
    startDuel: 'Start AI Duel',
    pauseDuel: 'Pause AI Duel',
    themeLight: 'Switch to light theme',
    themeDark: 'Switch to dark theme',
    flipBtn: 'Flip',
    undoBtn: 'Undo',
    resetBtn: 'Reset',
    tabChat: 'AI Coach',
    tabCode: 'Code & Engine',
    tabScoresheet: 'Scoresheet',
    whiteSide: 'White',
    blackSide: 'Black',
    statusContactingApi: 'Contacting AI Coach...',
    statusEngineThinking: 'Local engine is analyzing the best move...',
    statusDeniaThinking: 'Denia is calculating the deepest line (Depth 4)...',
    statusCheckmate: 'CHECKMATE: {winner} wins.',
    statusStalemate: 'Game drawn by stalemate.',
    statusDraw: 'Game ended in a draw.',
    statusTurn: '{side} to move.',
    statusCheck: '{side} to move (Check).',
    footerText: 'chess.js · Web Simulator & Android Kotlin + Jetpack Compose Project',
    footerLink: 'View {count} Kotlin & Compose files',
    deniaBadge: 'BOSS • ELO 9999',
    deniaTitle: 'Denia (Wuthering Waves)',
    deniaSub: 'Depth 4 tactical engine + Quiescence (non-blocking)',
    deniaThinkingTag: 'Thinking...',

    chatTitle: 'AI Coach & Chess Chat',
    chatClear: 'Clear',
    chatConfigTitle: 'API Connection Settings',
    chatConfigByok: 'API Connection Settings (BYOK)',
    chatCoachLabel: 'AI Coach Persona',
    chatProviderLabel: 'API Provider',
    chatModelLabel: 'AI Model',
    chatCustomModelOption: 'Custom model (type manually)...',
    chatCustomModelLabel: 'Custom Model Name',
    chatCustomEndpointLabel: 'Chat Completions Endpoint URL',
    chatApiKeyLabel: 'API Key',
    chatOptionalKey: 'Optional for Custom',
    chatShowKey: 'Show API Key',
    chatHideKey: 'Hide API Key',
    chatKeyPlaceholderOpenAi: 'Paste OpenAI API Key (sk-...)',
    chatKeyPlaceholderClaude: 'Paste Anthropic API Key (sk-ant-...)',
    chatKeyPlaceholderCustom: 'Paste API Key if required by endpoint',
    chatGeminiActiveTitle: 'Server Gemini connection active',
    chatGeminiActiveDesc: 'Ready to use right away. For your own API key, select OpenAI, Claude, or Custom.',
    chatUseOwnKey: 'Use Own API Key',
    chatAutoReply: 'Auto-reply to my board moves via AI Coach',
    chatRememberKey: 'Keep key temporarily while this tab stays open (sessionStorage)',
    chatGeminiNote: 'Google Gemini requests are handled automatically by the app server.',
    chatByokNote: 'Requests go directly from your browser to the chosen API provider.',
    chatEmptyGemini: 'Try "Play e4", "Reply with c6 and explain Caro-Kann", or "Analyze the current position".',
    chatEmptyByok: 'Enter your API key above, then ask "Play e4" or "Analyze the current position".',
    chatExecutedMoves: 'Played on board:',
    chatPlaceholder: 'Example: Play c6 and explain the plan...',
    chatInputAria: 'Message AI Coach',
    chatSend: 'Send',
    chatCancel: 'Cancel',
    shortcutBestMove: 'Ask AI Move',
    shortcutBestMovePrompt: 'Play 1 best legal move for the current turn and briefly explain why.',
    shortcutAnalyze: 'Analyze Position',
    shortcutAnalyzePrompt: 'Analyze the current board position: who is better and what are the main threats?',
    shortcutCaro: 'Demo Caro-Kann',
    shortcutCaroPrompt: 'Reset the board, play the Caro-Kann opening 1. e4 c6 2. d4 d5, and explain the main idea.',
    chatErrorConfigTitle: 'Incomplete Configuration',
    chatErrorConfigMsg: 'Please enter a model name in API Connection Settings first.',
    chatErrorKeyTitle: 'Missing API Key',
    chatErrorKeyMsg: 'Enter an API key for the selected provider before sending a message.',
    chatAbortedTitle: 'Cancelled',
    chatAbortedMsg: 'AI Coach request was cancelled.',
    chatFailedTitle: 'API Request Failed',
    chatYou: 'You',
    chatLegalWarnTitle: 'Move Validation Warning',
    chatLegalWarnMsg: 'AI move "{move}" is not legal in this position and was skipped.',
    chatAutoPrompt: 'I just played {move}. Your turn: pick 1 legal move on the board and briefly explain your idea!',

    accTitleSignedIn: 'Profile & Account',
    accTitleGuest: 'Sign in to chess.js',
    accSubSignedIn: 'Split ELO ratings, records, and profile customization saved in the cloud.',
    accSubGuest: 'Save your ELO rating, join the leaderboard, and track PvP match history.',
    accClose: 'Close account dialog',
    accGoogle: 'Continue with Google',
    accProcessing: 'Processing...',
    accOrEmail: 'or with Email',
    accTabLogin: 'Sign in',
    accTabRegister: 'Sign up',
    accPlayerName: 'Player Name',
    accPlayerNamePlaceholder: 'e.g. Alex Morgan',
    accEmail: 'Email',
    accPassword: 'Password',
    accPasswordPlaceholder: 'At least 6 characters',
    accSubmitLogin: 'Sign in with Email',
    accSubmitRegister: 'Create Account',
    accEmailNote: 'Google sign-in works immediately. For Email/Password, enable that provider in Firebase Console if needed.',
    accEmailSetupHint: 'Open Firebase Console project {project} -> Authentication -> Sign-in method -> enable Email/Password, then try again.',
    accVerifyTitle: 'Email not verified',
    accVerifyDesc: 'Verify your email before ELO ratings and profile changes can be saved to the cloud.',
    accResend: 'Resend',
    accCheckStatus: 'Check Status',
    accRatingTitle: 'Ratings by Time Control',
    accStatPlayed: 'Played',
    accStatWins: 'Wins',
    accStatLosses: 'Losses',
    accStatDraws: 'Draws',
    accStatWinRate: 'Win Rate',
    accStatStreak: 'Streak',
    accStatBestStreak: 'Best',
    accHistoryTitle: 'Last 10 Matches',
    accHistoryLoading: 'Loading match history...',
    accHistoryEmpty: 'No saved PvP matches yet.',
    accHistoryError: 'Failed to load match history.',
    accCustomizeTitle: 'Customize Profile',
    accFieldDisplayName: 'Username',
    accFieldBio: 'Bio (max 120 chars)',
    accBioPlaceholder: 'Share your playing style or chess goal...',
    accFieldAvatar: 'Preset Avatar',
    accFieldPlaystyle: 'Playstyle Tag',
    accFieldAccent: 'Accent Color',
    accSaveProfile: 'Save Profile',
    accSavedNotice: 'Profile updated and saved.',
    accSignOut: 'Sign Out',
    accSignupNotice: 'Account created. Check your inbox to verify your email.',
    accResendNotice: 'Verification email resent.',
    accRefreshNotice: 'Account status refreshed.',
    accResWin: 'Win',
    accResLoss: 'Loss',
    accResDraw: 'Draw',
    accRated: 'Rated',
    accCasual: 'Casual',
    accMovesUnit: 'moves',
    playstyleBalanced: 'Balanced',
    playstyleAggressive: 'Aggressive',
    playstylePositional: 'Positional',
    playstyleTactical: 'Tactical',
    playstyleSolid: 'Solid',
    playstyleCurious: 'Learner',
    accentClubGreen: 'Club Green',
    accentClassicAmber: 'Classic Amber',
    accentStrategyBlue: 'Strategy Blue',
    accentBossCrimson: 'Boss Crimson',
    accentSlateMono: 'Slate Mono',
    avatarNone: 'Default',
    avatarKing: 'King',
    avatarQueen: 'Queen',
    avatarRook: 'Rook',
    avatarBishop: 'Bishop',
    avatarKnight: 'Knight',
    avatarPawn: 'Pawn',
    avatarDenia: 'Denia',

    aiLangDirective:
      'MANDATORY: Write the entire "reply" field strictly in natural, clear, concise English. Do not use em dashes.',
  },

  es: {
    navLabel: 'Navegación principal',
    navLobby: 'Lobby',
    navSimLong: 'Simulador',
    navSimShort: 'Sim',
    navPvpLong: 'PvP Online',
    navPvpShort: 'PvP',
    navAndroidLong: 'Android',
    navAndroidShort: 'Código',
    loginBtn: 'Entrar',
    zipLong: 'Descargar ZIP',
    zipShort: 'ZIP',
    zipLoading: 'Preparando...',
    langSelectLabel: 'Seleccionar idioma',
    backToLobby: 'Volver al Lobby',
    templateLabel: 'Plantilla visual',
    tplClassicWood: 'Madera Clásica',
    tplTournamentGreen: 'Verde Torneo',
    tplOceanSlate: 'Azul Océano',
    tplMarbleNoir: 'Mármol Noir',
    tplRosewoodGold: 'Palisandro Dorado',

    hubTitleGuest: 'Elige tu Arena.',
    hubTitleUser: 'Hola, {name}.',
    hubSubtitle:
      'Dos modos principales en un solo espacio: entrena con el motor, Boss Bot Denia y AI Coaches en el Simulador, o juega partidas en vivo con ELO en PvP Online.',
    hubLoginCta: 'Entrar para Guardar ELO',
    hubFeature1: 'Modo Principal 01',
    hubSimTitle: 'Simulador e IA',
    hubSimDesc:
      'Juega libremente, prueba aperturas con PGN/FEN, desafía al motor local (Depth 1-3) o a Boss Bot Denia (ELO 9999), mira duelos IA vs IA y consulta 11 AI Coaches.',
    hubSimSandbox: 'Modo Libre',
    hubSimSandboxDesc: 'Juega ambos lados o analiza con un AI Coach',
    hubSimEngine: 'Contra Motor Local',
    hubSimEngineDesc: 'Elige nivel de Depth 1 a Depth 3',
    hubSimDenia: 'Desafiar a Denia (BOSS • 9999)',
    hubSimDeniaDesc: 'Motor táctico Depth 4 con diálogos dinámicos',
    hubSimAiVsAi: 'Duelo IA vs IA',
    hubSimAiVsAiDesc: 'Observa dos motores enfrentarse automáticamente',
    hubOpenSim: 'Abrir Simulador',
    hubFeature2: 'Modo Principal 02',
    hubPvpTitle: 'PvP Online y ELO',
    hubPvpDesc:
      'Crea una sala privada o únete con un código. Elige partidas Clasificatorias (ELO) o Casuales con control de tiempo, chat, clasificación e historial.',
    hubActiveTables: 'Mesas Activas',
    hubRoomsTitle: 'Salas y Crear Mesa',
    hubRoomsChecking: 'Comprobando mesas activas...',
    hubRoomsWaiting: '{waiting} esperando · {playing} en juego',
    hubRoomsPlayingOnly: '{playing} partidas en curso. Observa o crea una sala',
    hubRoomsEmpty: 'Crea una sala nueva y comparte el código con tu rival',
    hubLeaderboardTitle: 'Tabla de Clasificación ELO',
    hubLeaderboardDesc: 'Consulta los mejores jugadores, rangos y porcentaje de victorias',
    hubHistoryTitle: 'Historial y Estadísticas',
    hubHistoryDesc: 'Revisa tus partidas pasadas y cambios de ELO',
    hubEnterPvp: 'Entrar al Lobby PvP',
    hubAndroidNote: 'También disponible el código Android Kotlin y Jetpack Compose ({count} archivos).',
    hubAndroidLink: 'Ver Proyecto Android',

    simTitle: 'Tablero y Asistente IA',
    simSubtitle: 'Simulador interactivo con 11 AI Coaches, motor local y Boss Bot Denia ({count} archivos Android).',
    modeLabel: 'Modo',
    modeSandbox: 'Modo Libre',
    modeAiBlack: 'Vs Motor (Blancas)',
    modeAiWhite: 'Vs Motor (Negras)',
    modeDeniaBlack: 'BOSS Denia • 9999 (Blancas)',
    modeDeniaWhite: 'BOSS Denia • 9999 (Negras)',
    modeAiVsAi: 'IA vs IA',
    depthLabel: 'Depth',
    aiWhiteLabel: 'IA Blancas',
    aiBlackLabel: 'IA Negras',
    speedLabel: 'Velocidad',
    speedSlow: 'Lenta (1.2s)',
    speedNormal: 'Normal (0.65s)',
    speedFast: 'Rápida (0.25s)',
    startDuel: 'Iniciar Duelo IA',
    pauseDuel: 'Pausar Duelo IA',
    themeLight: 'Cambiar a tema claro',
    themeDark: 'Cambiar a tema oscuro',
    flipBtn: 'Girar',
    undoBtn: 'Deshacer',
    resetBtn: 'Reiniciar',
    tabChat: 'AI Coach',
    tabCode: 'Código y Motor',
    tabScoresheet: 'Planilla',
    whiteSide: 'Blancas',
    blackSide: 'Negras',
    statusContactingApi: 'Contactando al AI Coach...',
    statusEngineThinking: 'El motor local está calculando la mejor jugada...',
    statusDeniaThinking: 'Denia está calculando la línea más profunda (Depth 4)...',
    statusCheckmate: 'JAQUE MATE: ganan {winner}.',
    statusStalemate: 'Tablas por ahogado.',
    statusDraw: 'La partida terminó en tablas.',
    statusTurn: 'Turno de {side}.',
    statusCheck: 'Turno de {side} (Jaque).',
    footerText: 'chess.js · Simulador Web y Proyecto Android Kotlin + Jetpack Compose',
    footerLink: 'Ver {count} archivos Kotlin y Compose',
    deniaBadge: 'BOSS • ELO 9999',
    deniaTitle: 'Denia (Wuthering Waves)',
    deniaSub: 'Motor táctico Depth 4 + Quiescence (sin bloqueo)',
    deniaThinkingTag: 'Pensando...',

    chatTitle: 'AI Coach y Chat de Ajedrez',
    chatClear: 'Limpiar',
    chatConfigTitle: 'Ajustes de Conexión API',
    chatConfigByok: 'Ajustes de Conexión API (BYOK)',
    chatCoachLabel: 'Persona de AI Coach',
    chatProviderLabel: 'Proveedor API',
    chatModelLabel: 'Modelo IA',
    chatCustomModelOption: 'Modelo personalizado (escribir)...',
    chatCustomModelLabel: 'Nombre del Modelo',
    chatCustomEndpointLabel: 'URL del Endpoint Chat Completions',
    chatApiKeyLabel: 'API Key',
    chatOptionalKey: 'Opcional para Custom',
    chatShowKey: 'Mostrar API Key',
    chatHideKey: 'Ocultar API Key',
    chatKeyPlaceholderOpenAi: 'Pega tu API Key de OpenAI (sk-...)',
    chatKeyPlaceholderClaude: 'Pega tu API Key de Anthropic (sk-ant-...)',
    chatKeyPlaceholderCustom: 'Pega tu API Key si el endpoint la requiere',
    chatGeminiActiveTitle: 'Conexión Gemini activa en servidor',
    chatGeminiActiveDesc: 'Listo para usar. Para usar tu propia clave, elige OpenAI, Claude o Custom.',
    chatUseOwnKey: 'Usar API Key Propia',
    chatAutoReply: 'Responder automáticamente mis jugadas con AI Coach',
    chatRememberKey: 'Guardar clave temporalmente en esta pestaña (sessionStorage)',
    chatGeminiNote: 'Las solicitudes a Google Gemini se procesan en el servidor de la app.',
    chatByokNote: 'Las solicitudes van directamente de tu navegador al proveedor elegido.',
    chatEmptyGemini: 'Prueba "Juega e4", "Responde c6 y explica la Caro-Kann" o "Analiza la posición actual".',
    chatEmptyByok: 'Introduce tu API Key arriba y escribe "Juega e4" o "Analiza la posición".',
    chatExecutedMoves: 'Jugado en el tablero:',
    chatPlaceholder: 'Ejemplo: Juega c6 y explica el plan...',
    chatInputAria: 'Mensaje al AI Coach',
    chatSend: 'Enviar',
    chatCancel: 'Cancelar',
    shortcutBestMove: 'Pedir Jugada',
    shortcutBestMovePrompt: 'Haz 1 mejor jugada legal para el turno actual y explica brevemente por qué.',
    shortcutAnalyze: 'Analizar Posición',
    shortcutAnalyzePrompt: 'Analiza la posición actual: ¿quién está mejor y cuáles son las amenazas principales?',
    shortcutCaro: 'Demo Caro-Kann',
    shortcutCaroPrompt: 'Reinicia el tablero, juega 1. e4 c6 2. d4 d5 (Caro-Kann) y explica la idea principal.',
    chatErrorConfigTitle: 'Configuración Incompleta',
    chatErrorConfigMsg: 'Primero escribe el nombre del modelo en los ajustes de API.',
    chatErrorKeyTitle: 'Falta API Key',
    chatErrorKeyMsg: 'Introduce una API Key para el proveedor elegido antes de enviar.',
    chatAbortedTitle: 'Cancelado',
    chatAbortedMsg: 'La solicitud al AI Coach fue cancelada.',
    chatFailedTitle: 'Error al Llamar API',
    chatYou: 'Tú',
    chatLegalWarnTitle: 'Aviso de Validación',
    chatLegalWarnMsg: 'La jugada "{move}" de la IA no es legal y fue omitida.',
    chatAutoPrompt: 'Acabo de jugar {move}. Tu turno: elige 1 jugada legal y explica brevemente tu idea.',

    accTitleSignedIn: 'Perfil y Cuenta',
    accTitleGuest: 'Entrar a chess.js',
    accSubSignedIn: 'ELO por categoría, récord y personalización guardados en la nube.',
    accSubGuest: 'Guarda tu ELO, entra en la clasificación y registra tu historial PvP.',
    accClose: 'Cerrar diálogo de cuenta',
    accGoogle: 'Continuar con Google',
    accProcessing: 'Procesando...',
    accOrEmail: 'o con Correo',
    accTabLogin: 'Entrar',
    accTabRegister: 'Registrarse',
    accPlayerName: 'Nombre del Jugador',
    accPlayerNamePlaceholder: 'Ej. Carlos Vega',
    accEmail: 'Correo',
    accPassword: 'Contraseña',
    accPasswordPlaceholder: 'Mínimo 6 caracteres',
    accSubmitLogin: 'Entrar con Correo',
    accSubmitRegister: 'Crear Cuenta',
    accEmailNote: 'Google funciona de inmediato. Para Correo/Contraseña, habilítalo en Firebase Console si falta.',
    accEmailSetupHint: 'Abre Firebase Console proyecto {project} -> Authentication -> Sign-in method -> activa Email/Password e inténtalo de nuevo.',
    accVerifyTitle: 'Correo no verificado',
    accVerifyDesc: 'Verifica tu correo antes de guardar ELO y cambios de perfil en la nube.',
    accResend: 'Reenviar',
    accCheckStatus: 'Comprobar Estado',
    accRatingTitle: 'ELO por Ritmo de Juego',
    accStatPlayed: 'Jugadas',
    accStatWins: 'Victorias',
    accStatLosses: 'Derrotas',
    accStatDraws: 'Tablas',
    accStatWinRate: 'Win Rate',
    accStatStreak: 'Racha',
    accStatBestStreak: 'Mejor',
    accHistoryTitle: 'Últimas 10 Partidas',
    accHistoryLoading: 'Cargando historial...',
    accHistoryEmpty: 'Aún no hay partidas PvP guardadas.',
    accHistoryError: 'No se pudo cargar el historial.',
    accCustomizeTitle: 'Personalizar Perfil',
    accFieldDisplayName: 'Usuario',
    accFieldBio: 'Bio (máx 120 caracteres)',
    accBioPlaceholder: 'Escribe tu estilo o meta en ajedrez...',
    accFieldAvatar: 'Avatar Preset',
    accFieldPlaystyle: 'Estilo de Juego',
    accFieldAccent: 'Color de Acento',
    accSaveProfile: 'Guardar Perfil',
    accSavedNotice: 'Perfil actualizado y guardado.',
    accSignOut: 'Cerrar Sesión',
    accSignupNotice: 'Cuenta creada. Revisa tu correo para verificarla.',
    accResendNotice: 'Correo de verificación reenviado.',
    accRefreshNotice: 'Estado de cuenta actualizado.',
    accResWin: 'Victoria',
    accResLoss: 'Derrota',
    accResDraw: 'Tablas',
    accRated: 'Clasificatoria',
    accCasual: 'Casual',
    accMovesUnit: 'jugadas',
    playstyleBalanced: 'Equilibrado',
    playstyleAggressive: 'Agresivo',
    playstylePositional: 'Posicional',
    playstyleTactical: 'Táctico',
    playstyleSolid: 'Sólido',
    playstyleCurious: 'Aprendiz',
    accentClubGreen: 'Verde Club',
    accentClassicAmber: 'Ámbar Clásico',
    accentStrategyBlue: 'Azul Estrategia',
    accentBossCrimson: 'Carmesí Boss',
    accentSlateMono: 'Pizarra Mono',
    avatarNone: 'Por defecto',
    avatarKing: 'Rey',
    avatarQueen: 'Dama',
    avatarRook: 'Torre',
    avatarBishop: 'Alfil',
    avatarKnight: 'Caballo',
    avatarPawn: 'Peón',
    avatarDenia: 'Denia',

    aiLangDirective:
      'OBLIGATORIO: Responde todo el campo "reply" en Español natural, claro y conciso. No uses rayas largas (em dash).',
  },

  ru: {
    navLabel: 'Основная навигация',
    navLobby: 'Лобби',
    navSimLong: 'Симулятор',
    navSimShort: 'Сим',
    navPvpLong: 'PvP Онлайн',
    navPvpShort: 'PvP',
    navAndroidLong: 'Android',
    navAndroidShort: 'Код',
    loginBtn: 'Войти',
    zipLong: 'Скачать ZIP',
    zipShort: 'ZIP',
    zipLoading: 'Сборка...',
    langSelectLabel: 'Выбор языка',
    backToLobby: 'Назад в лобби',
    templateLabel: 'Шаблон оформления',
    tplClassicWood: 'Классическое дерево',
    tplTournamentGreen: 'Турнирный зелёный',
    tplOceanSlate: 'Морской сланец',
    tplMarbleNoir: 'Мрамор монохром',
    tplRosewoodGold: 'Палисандр и золото',

    hubTitleGuest: 'Выберите арену.',
    hubTitleUser: 'Привет, {name}.',
    hubSubtitle:
      'Два режима в одном месте: тренируйтесь с движком, боссом Denia и ИИ-тренерами в Симуляторе или играйте рейтинговые партии в PvP Онлайн.',
    hubLoginCta: 'Войти для сохранения ELO',
    hubFeature1: 'Главный режим 01',
    hubSimTitle: 'Симулятор и ИИ',
    hubSimDesc:
      'Свободная игра, дебюты PGN/FEN, локальный движок (Depth 1-3) или Босс Denia (ELO 9999), дуэль ИИ против ИИ и 11 ИИ-тренеров.',
    hubSimSandbox: 'Свободный режим',
    hubSimSandboxDesc: 'Играйте за обе стороны или анализируйте с тренером',
    hubSimEngine: 'Против движка',
    hubSimEngineDesc: 'Выберите глубину от Depth 1 до Depth 3',
    hubSimDenia: 'Вызов Denia (BOSS • 9999)',
    hubSimDeniaDesc: 'Тактический Depth 4 с репликами персонажа',
    hubSimAiVsAi: 'Дуэль ИИ vs ИИ',
    hubSimAiVsAiDesc: 'Смотрите автоматическую партию двух движков',
    hubOpenSim: 'Открыть симулятор',
    hubFeature2: 'Главный режим 02',
    hubPvpTitle: 'PvP Онлайн и ELO',
    hubPvpDesc:
      'Создавайте приватный стол или заходите по коду. Рейтинговые (ELO) и дружеские партии, контроль времени, чат, таблица лидеров и история.',
    hubActiveTables: 'Столы',
    hubRoomsTitle: 'Список столов и создание',
    hubRoomsChecking: 'Проверка активных столов...',
    hubRoomsWaiting: '{waiting} ждут · {playing} в игре',
    hubRoomsPlayingOnly: 'Идёт {playing} партий. Смотрите или создайте стол',
    hubRoomsEmpty: 'Создайте стол и отправьте код сопернику',
    hubLeaderboardTitle: 'Таблица лидеров ELO',
    hubLeaderboardDesc: 'Следите за лидерами, рангами и долей побед',
    hubHistoryTitle: 'История и статистика',
    hubHistoryDesc: 'Смотрите прошлые партии и изменение ELO',
    hubEnterPvp: 'Войти в лобби PvP',
    hubAndroidNote: 'Также доступен исходный код Android Kotlin и Jetpack Compose ({count} файлов).',
    hubAndroidLink: 'Открыть проект Android',

    simTitle: 'Доска и ИИ-помощник',
    simSubtitle: 'Симулятор с 11 ИИ-тренерами, движком и боссом Denia ({count} Android-файлов).',
    modeLabel: 'Режим',
    modeSandbox: 'Свободная игра',
    modeAiBlack: 'Против ИИ (Белые)',
    modeAiWhite: 'Против ИИ (Чёрные)',
    modeDeniaBlack: 'BOSS Denia • 9999 (Белые)',
    modeDeniaWhite: 'BOSS Denia • 9999 (Чёрные)',
    modeAiVsAi: 'ИИ vs ИИ',
    depthLabel: 'Глубина',
    aiWhiteLabel: 'ИИ Белые',
    aiBlackLabel: 'ИИ Чёрные',
    speedLabel: 'Скорость',
    speedSlow: 'Медл. (1.2с)',
    speedNormal: 'Обычн. (0.65с)',
    speedFast: 'Быстро (0.25с)',
    startDuel: 'Запустить ИИ',
    pauseDuel: 'Пауза дуэли',
    themeLight: 'Светлая тема',
    themeDark: 'Тёмная тема',
    flipBtn: 'Поворот',
    undoBtn: 'Отмена',
    resetBtn: 'Сброс',
    tabChat: 'ИИ-тренер',
    tabCode: 'Код и движок',
    tabScoresheet: 'Бланк',
    whiteSide: 'Белые',
    blackSide: 'Чёрные',
    statusContactingApi: 'Запрос к ИИ-тренеру...',
    statusEngineThinking: 'Движок ищет лучший ход...',
    statusDeniaThinking: 'Denia рассчитывает глубинный вариант (Depth 4)...',
    statusCheckmate: 'МАТ: побеждают {winner}.',
    statusStalemate: 'Ничья (пат).',
    statusDraw: 'Партия завершилась вничью.',
    statusTurn: 'Ход: {side}.',
    statusCheck: 'Ход: {side} (Шах).',
    footerText: 'chess.js · Веб-симулятор и проект Android Kotlin + Jetpack Compose',
    footerLink: 'Открыть {count} файлов Kotlin и Compose',
    deniaBadge: 'BOSS • ELO 9999',
    deniaTitle: 'Denia (Wuthering Waves)',
    deniaSub: 'Движок Depth 4 + Quiescence (без зависаний)',
    deniaThinkingTag: 'Думает...',

    chatTitle: 'ИИ-тренер и чат',
    chatClear: 'Очистить',
    chatConfigTitle: 'Настройки API',
    chatConfigByok: 'Настройки API (BYOK)',
    chatCoachLabel: 'Персона ИИ-тренера',
    chatProviderLabel: 'Провайдер API',
    chatModelLabel: 'Модель ИИ',
    chatCustomModelOption: 'Своя модель (ввод вручную)...',
    chatCustomModelLabel: 'Имя модели',
    chatCustomEndpointLabel: 'URL Chat Completions',
    chatApiKeyLabel: 'API Key',
    chatOptionalKey: 'Необязательно для Custom',
    chatShowKey: 'Показать ключ',
    chatHideKey: 'Скрыть ключ',
    chatKeyPlaceholderOpenAi: 'Вставьте OpenAI API Key (sk-...)',
    chatKeyPlaceholderClaude: 'Вставьте Anthropic API Key (sk-ant-...)',
    chatKeyPlaceholderCustom: 'Вставьте API Key при необходимости',
    chatGeminiActiveTitle: 'Подключение Gemini через сервер активно',
    chatGeminiActiveDesc: 'Готово к работе. Для своего ключа выберите OpenAI, Claude или Custom.',
    chatUseOwnKey: 'Свой API Key',
    chatAutoReply: 'Автоответ ИИ-тренера на мои ходы',
    chatRememberKey: 'Хранить ключ только в этой вкладке (sessionStorage)',
    chatGeminiNote: 'Запросы Google Gemini обрабатываются сервером приложения.',
    chatByokNote: 'Запросы идут напрямую из браузера к выбранному API.',
    chatEmptyGemini: 'Напишите «Сделай ход e4», «Ответь c6 и объясни Каро-Канн» или «Оцени позицию».',
    chatEmptyByok: 'Введите API Key выше и напишите «Сделай ход e4» или «Оцени позицию».',
    chatExecutedMoves: 'Выполнено на доске:',
    chatPlaceholder: 'Например: сыграй c6 и объясни план...',
    chatInputAria: 'Сообщение ИИ-тренеру',
    chatSend: 'Отправить',
    chatCancel: 'Отмена',
    shortcutBestMove: 'Ход ИИ',
    shortcutBestMovePrompt: 'Сделай 1 лучший легальный ход и кратко объясни причину.',
    shortcutAnalyze: 'Анализ позиции',
    shortcutAnalyzePrompt: 'Проанализируй позицию: у кого перевес и какие главные угрозы?',
    shortcutCaro: 'Каро-Канн',
    shortcutCaroPrompt: 'Сбрось доску, сыграй 1. e4 c6 2. d4 d5 (Каро-Канн) и объясни идею.',
    chatErrorConfigTitle: 'Неполные настройки',
    chatErrorConfigMsg: 'Укажите имя модели в настройках подключения API.',
    chatErrorKeyTitle: 'Нет API Key',
    chatErrorKeyMsg: 'Введите API Key для выбранного провайдера.',
    chatAbortedTitle: 'Отменено',
    chatAbortedMsg: 'Запрос к ИИ-тренеру отменён.',
    chatFailedTitle: 'Ошибка API',
    chatYou: 'Вы',
    chatLegalWarnTitle: 'Проверка хода',
    chatLegalWarnMsg: 'Ход ИИ «{move}» недопустим и пропущен.',
    chatAutoPrompt: 'Я сыграл {move}. Твой ход: выбери 1 легальный ход и кратко объясни идею.',

    accTitleSignedIn: 'Профиль и аккаунт',
    accTitleGuest: 'Вход в chess.js',
    accSubSignedIn: 'Рейтинги ELO, статистика и настройки профиля в облаке.',
    accSubGuest: 'Сохраняйте ELO, участвуйте в рейтинге и ведите историю PvP.',
    accClose: 'Закрыть окно аккаунта',
    accGoogle: 'Продолжить с Google',
    accProcessing: 'Обработка...',
    accOrEmail: 'или по Email',
    accTabLogin: 'Вход',
    accTabRegister: 'Регистрация',
    accPlayerName: 'Имя игрока',
    accPlayerNamePlaceholder: 'Например: Алексей',
    accEmail: 'Email',
    accPassword: 'Пароль',
    accPasswordPlaceholder: 'Минимум 6 символов',
    accSubmitLogin: 'Войти по Email',
    accSubmitRegister: 'Создать аккаунт',
    accEmailNote: 'Вход через Google работает сразу. Email/Пароль при необходимости включается в Firebase Console.',
    accEmailSetupHint: 'Откройте Firebase Console проект {project} -> Authentication -> Sign-in method -> включите Email/Password.',
    accVerifyTitle: 'Email не подтверждён',
    accVerifyDesc: 'Подтвердите email, чтобы сохранять ELO и изменения профиля в облаке.',
    accResend: 'Отправить снова',
    accCheckStatus: 'Проверить статус',
    accRatingTitle: 'Рейтинг по контролям',
    accStatPlayed: 'Игры',
    accStatWins: 'Победы',
    accStatLosses: 'Пораж.',
    accStatDraws: 'Ничьи',
    accStatWinRate: 'Win Rate',
    accStatStreak: 'Серия',
    accStatBestStreak: 'Рекорд',
    accHistoryTitle: 'Последние 10 партий',
    accHistoryLoading: 'Загрузка истории...',
    accHistoryEmpty: 'Сохранённых PvP-партий пока нет.',
    accHistoryError: 'Не удалось загрузить историю.',
    accCustomizeTitle: 'Настройка профиля',
    accFieldDisplayName: 'Имя пользователя',
    accFieldBio: 'Био (до 120 симв.)',
    accBioPlaceholder: 'Опишите свой стиль игры или цель...',
    accFieldAvatar: 'Аватар',
    accFieldPlaystyle: 'Стиль игры',
    accFieldAccent: 'Цвет акцента',
    accSaveProfile: 'Сохранить',
    accSavedNotice: 'Профиль успешно сохранён.',
    accSignOut: 'Выйти из аккаунта',
    accSignupNotice: 'Аккаунт создан. Проверьте почту для подтверждения.',
    accResendNotice: 'Письмо отправлено повторно.',
    accRefreshNotice: 'Статус аккаунта обновлён.',
    accResWin: 'Победа',
    accResLoss: 'Поражение',
    accResDraw: 'Ничья',
    accRated: 'Рейтинг.',
    accCasual: 'Дружеск.',
    accMovesUnit: 'ходов',
    playstyleBalanced: 'Сбалансированный',
    playstyleAggressive: 'Агрессивный',
    playstylePositional: 'Позиционный',
    playstyleTactical: 'Тактический',
    playstyleSolid: 'Надёжный',
    playstyleCurious: 'Ученик',
    accentClubGreen: 'Клубный зелёный',
    accentClassicAmber: 'Классический янтарь',
    accentStrategyBlue: 'Стратегический синий',
    accentBossCrimson: 'Кармин босса',
    accentSlateMono: 'Графитовый',
    avatarNone: 'Обычный',
    avatarKing: 'Король',
    avatarQueen: 'Ферзь',
    avatarRook: 'Ладья',
    avatarBishop: 'Слон',
    avatarKnight: 'Конь',
    avatarPawn: 'Пешка',
    avatarDenia: 'Denia',

    aiLangDirective:
      'ОБЯЗАТЕЛЬНО: Отвечай в поле "reply" только на естественном, понятном и кратком русском языке. Не используй длинное тире.',
  },

  ja: {
    navLabel: 'メインナビゲーション',
    navLobby: 'ロビー',
    navSimLong: 'シミュレーター',
    navSimShort: 'Sim',
    navPvpLong: 'PvPオンライン',
    navPvpShort: 'PvP',
    navAndroidLong: 'Android',
    navAndroidShort: 'Code',
    loginBtn: 'ログイン',
    zipLong: 'ZIP保存',
    zipShort: 'ZIP',
    zipLoading: '準備中...',
    langSelectLabel: '言語を選択',
    backToLobby: 'ロビーに戻る',
    templateLabel: '表示テンプレート',
    tplClassicWood: 'クラシックウッド',
    tplTournamentGreen: 'トーナメントグリーン',
    tplOceanSlate: 'オーシャンスレート',
    tplMarbleNoir: 'マーブルモノクロ',
    tplRosewoodGold: 'ローズウッドゴールド',

    hubTitleGuest: 'アリーナを選ぼう。',
    hubTitleUser: 'こんにちは、{name}。',
    hubSubtitle:
      '2つのメインモードを1つに集約。シミュレーターでエンジン・ボスDenia・AIコーチと練習するか、PvPオンラインでリアルタイム対局とELOに挑戦できます。',
    hubLoginCta: 'ログインしてELO保存',
    hubFeature1: 'メイン機能 01',
    hubSimTitle: 'シミュレーター & AI',
    hubSimDesc:
      '自由対局、PGN/FEN検証、ローカルエンジン(Depth 1-3)やボスDenia(ELO 9999)との対戦、AI vs AI観戦、11人のAIコーチ相談が可能です。',
    hubSimSandbox: '自由盤面',
    hubSimSandboxDesc: '両側を操作またはAIコーチと検討',
    hubSimEngine: 'ローカルエンジン戦',
    hubSimEngineDesc: 'Depth 1からDepth 3まで選択',
    hubSimDenia: 'Deniaに挑戦 (BOSS • 9999)',
    hubSimDeniaDesc: 'Depth 4戦術エンジンとキャラクター台詞',
    hubSimAiVsAi: 'AI vs AI 対局',
    hubSimAiVsAiDesc: '2つのエンジンが自動で対局',
    hubOpenSim: 'シミュレーターを開く',
    hubFeature2: 'メイン機能 02',
    hubPvpTitle: 'PvPオンライン & ELO',
    hubPvpDesc:
      'プライベートルーム作成または招待コードで参加。レーティング戦(ELO)とカジュアル戦、持ち時間、チャット、順位表、履歴に対応。',
    hubActiveTables: '対局室',
    hubRoomsTitle: 'ルーム一覧と作成',
    hubRoomsChecking: '稼働中のルームを確認中...',
    hubRoomsWaiting: '待機中 {waiting} · 対局中 {playing}',
    hubRoomsPlayingOnly: '{playing} 局が進行中。観戦または新規作成',
    hubRoomsEmpty: 'ルームを作成して相手にコードを共有',
    hubLeaderboardTitle: 'ELOランキング',
    hubLeaderboardDesc: '上位プレイヤー、ランク、勝率を確認',
    hubHistoryTitle: '履歴と統計',
    hubHistoryDesc: '過去対局とELO変動を確認',
    hubEnterPvp: 'PvPロビーへ',
    hubAndroidNote: 'Android Kotlin & Jetpack Composeソースコード ({count}ファイル) も同梱。',
    hubAndroidLink: 'Androidプロジェクト',

    simTitle: 'チェス盤 & AIコンパニオン',
    simSubtitle: '11人のAIコーチ・エンジン・ボスDenia搭載 ({count}個のAndroidファイル対応)。',
    modeLabel: 'モード',
    modeSandbox: '自由盤面',
    modeAiBlack: '対エンジン (白番)',
    modeAiWhite: '対エンジン (黒番)',
    modeDeniaBlack: 'BOSS Denia • 9999 (白番)',
    modeDeniaWhite: 'BOSS Denia • 9999 (黒番)',
    modeAiVsAi: 'AI vs AI',
    depthLabel: '深さ',
    aiWhiteLabel: 'AI白',
    aiBlackLabel: 'AI黒',
    speedLabel: '速度',
    speedSlow: '遅い (1.2秒)',
    speedNormal: '標準 (0.65秒)',
    speedFast: '速い (0.25秒)',
    startDuel: 'AI対局開始',
    pauseDuel: '一時停止',
    themeLight: 'ライトテーマに切替',
    themeDark: 'ダークテーマに切替',
    flipBtn: '反転',
    undoBtn: '戻す',
    resetBtn: 'リセット',
    tabChat: 'AIコーチ',
    tabCode: 'コード',
    tabScoresheet: '棋譜',
    whiteSide: '白',
    blackSide: '黒',
    statusContactingApi: 'AIコーチに接続中...',
    statusEngineThinking: 'ローカルエンジンが最善手を解析中...',
    statusDeniaThinking: 'Deniaが最深ラインを演算中 (Depth 4)...',
    statusCheckmate: 'チェックメイト: {winner}の勝利。',
    statusStalemate: 'ステイルメイトで引き分け。',
    statusDraw: '引き分けで終了しました。',
    statusTurn: '{side}の手番です。',
    statusCheck: '{side}の手番です (王手)。',
    footerText: 'chess.js · Webシミュレーター & Android Kotlin + Jetpack Compose',
    footerLink: 'Kotlin/Composeファイル ({count}件) を見る',
    deniaBadge: 'BOSS • ELO 9999',
    deniaTitle: 'Denia (Wuthering Waves)',
    deniaSub: 'Depth 4 戦術探索 + 静止探索 (ノンブロッキング)',
    deniaThinkingTag: '思考中...',

    chatTitle: 'AIコーチ & チャット',
    chatClear: '消去',
    chatConfigTitle: 'API接続設定',
    chatConfigByok: 'API接続設定 (BYOK)',
    chatCoachLabel: 'AIコーチ選択',
    chatProviderLabel: 'APIプロバイダー',
    chatModelLabel: 'AIモデル',
    chatCustomModelOption: 'カスタムモデル (手入力)...',
    chatCustomModelLabel: 'カスタムモデル名',
    chatCustomEndpointLabel: 'Chat Completions エンドポイントURL',
    chatApiKeyLabel: 'APIキー',
    chatOptionalKey: 'Customは任意',
    chatShowKey: 'APIキーを表示',
    chatHideKey: 'APIキーを隠す',
    chatKeyPlaceholderOpenAi: 'OpenAI APIキー (sk-...)',
    chatKeyPlaceholderClaude: 'Anthropic APIキー (sk-ant-...)',
    chatKeyPlaceholderCustom: '必要ならAPIキーを入力',
    chatGeminiActiveTitle: 'サーバーGemini接続が有効です',
    chatGeminiActiveDesc: 'そのまま使えます。個人キーを使う場合はOpenAI・Claude・Customを選択。',
    chatUseOwnKey: '自分のキーを使う',
    chatAutoReply: '自分の指し手にAIコーチが自動返信',
    chatRememberKey: 'このタブを閉じると消去 (sessionStorage)',
    chatGeminiNote: 'Google Geminiリクエストはサーバー経由で処理されます。',
    chatByokNote: 'リクエストはブラウザから選択したAPIへ直接送信されます。',
    chatEmptyGemini: '「e4を指して」「c6でカロカンを解説」「局面を分析して」などと送信できます。',
    chatEmptyByok: '上でAPIキーを入力してから質問してください。',
    chatExecutedMoves: '盤面で実行:',
    chatPlaceholder: '例: c6を指して意図を説明して...',
    chatInputAria: 'AIコーチへのメッセージ',
    chatSend: '送信',
    chatCancel: '中止',
    shortcutBestMove: 'AIに指させる',
    shortcutBestMovePrompt: '現在の手番で最善の合法手を1手指し、理由を簡潔に説明してください。',
    shortcutAnalyze: '局面分析',
    shortcutAnalyzePrompt: '現在の局面を分析し、優勢側と主な脅威を教えてください。',
    shortcutCaro: 'カロカン実演',
    shortcutCaroPrompt: '盤面をリセットし、1. e4 c6 2. d4 d5 (カロカン) を指して狙いを説明してください。',
    chatErrorConfigTitle: '設定が不足しています',
    chatErrorConfigMsg: 'API接続設定でモデル名を入力してください。',
    chatErrorKeyTitle: 'APIキー未入力',
    chatErrorKeyMsg: '選択したプロバイダーのAPIキーを入力してください。',
    chatAbortedTitle: '中止しました',
    chatAbortedMsg: 'AIコーチへのリクエストを中止しました。',
    chatFailedTitle: 'APIエラー',
    chatYou: 'あなた',
    chatLegalWarnTitle: '指し手検証警告',
    chatLegalWarnMsg: 'AIの手「{move}」は非合法のためスキップしました。',
    chatAutoPrompt: '私は{move}を指しました。あなたの番です。合法手を1手指し、意図を短く説明してください。',

    accTitleSignedIn: 'プロフィール & アカウント',
    accTitleGuest: 'chess.jsにログイン',
    accSubSignedIn: '時間別ELO、戦績、カスタムプロフィールをクラウド保存。',
    accSubGuest: 'ELO保存、ランキング参加、PvP履歴の記録ができます。',
    accClose: 'アカウント画面を閉じる',
    accGoogle: 'Googleで続ける',
    accProcessing: '処理中...',
    accOrEmail: 'またはメールで',
    accTabLogin: 'ログイン',
    accTabRegister: '新規登録',
    accPlayerName: 'プレイヤー名',
    accPlayerNamePlaceholder: '例: ケンジ',
    accEmail: 'メールアドレス',
    accPassword: 'パスワード',
    accPasswordPlaceholder: '6文字以上',
    accSubmitLogin: 'メールでログイン',
    accSubmitRegister: 'アカウント作成',
    accEmailNote: 'Googleログインはすぐ使えます。メール認証はFirebase Consoleで有効化できます。',
    accEmailSetupHint: 'Firebase Console {project} -> Authentication -> Sign-in method で Email/Password を有効化してください。',
    accVerifyTitle: 'メール未確認',
    accVerifyDesc: 'ELOとプロフィール変更をクラウド保存するにはメール確認が必要です。',
    accResend: '再送信',
    accCheckStatus: '状態確認',
    accRatingTitle: '種目別レート',
    accStatPlayed: '対局',
    accStatWins: '勝',
    accStatLosses: '敗',
    accStatDraws: '分',
    accStatWinRate: '勝率',
    accStatStreak: '連勝',
    accStatBestStreak: '最高',
    accHistoryTitle: '直近10対局',
    accHistoryLoading: '履歴を読み込み中...',
    accHistoryEmpty: '保存されたPvP履歴はまだありません。',
    accHistoryError: '履歴の読み込みに失敗しました。',
    accCustomizeTitle: 'プロフィール編集',
    accFieldDisplayName: 'ユーザー名',
    accFieldBio: '自己紹介 (120文字以内)',
    accBioPlaceholder: '棋風や目標を記入...',
    accFieldAvatar: 'アバター',
    accFieldPlaystyle: '棋風タグ',
    accFieldAccent: 'アクセントカラー',
    accSaveProfile: '保存する',
    accSavedNotice: 'プロフィールを保存しました。',
    accSignOut: 'ログアウト',
    accSignupNotice: '作成しました。確認メールの受信箱を確認してください。',
    accResendNotice: '確認メールを再送信しました。',
    accRefreshNotice: 'アカウント状態を更新しました。',
    accResWin: '勝ち',
    accResLoss: '負け',
    accResDraw: '引分',
    accRated: 'レート戦',
    accCasual: 'フリー',
    accMovesUnit: '手',
    playstyleBalanced: 'バランス型',
    playstyleAggressive: '攻撃型',
    playstylePositional: 'ポジショナル',
    playstyleTactical: '戦術型',
    playstyleSolid: '堅実派',
    playstyleCurious: '学習中',
    accentClubGreen: 'クラブグリーン',
    accentClassicAmber: 'アンバー',
    accentStrategyBlue: 'ブルー',
    accentBossCrimson: 'クリムゾン',
    accentSlateMono: 'スレート',
    avatarNone: '標準',
    avatarKing: 'キング',
    avatarQueen: 'クイーン',
    avatarRook: 'ルーク',
    avatarBishop: 'ビショップ',
    avatarKnight: 'ナイト',
    avatarPawn: 'ポーン',
    avatarDenia: 'Denia',

    aiLangDirective:
      '必須: "reply"フィールドの内容はすべて自然で分かりやすく簡潔な日本語で回答してください。長いダッシュ(em dash)は使わないでください。',
  },

  zh: {
    navLabel: '主导航',
    navLobby: '大厅',
    navSimLong: '模拟器',
    navSimShort: '模拟',
    navPvpLong: '在线PvP',
    navPvpShort: 'PvP',
    navAndroidLong: 'Android',
    navAndroidShort: '源码',
    loginBtn: '登录',
    zipLong: '下载 ZIP',
    zipShort: 'ZIP',
    zipLoading: '打包中...',
    langSelectLabel: '选择语言',
    backToLobby: '返回大厅',
    templateLabel: '界面模板',
    tplClassicWood: '经典胡桃木',
    tplTournamentGreen: '锦标赛森绿',
    tplOceanSlate: '深海蓝灰',
    tplMarbleNoir: '黑白大理石',
    tplRosewoodGold: '红木鎏金',

    hubTitleGuest: '选择你的竞技场。',
    hubTitleUser: '你好，{name}。',
    hubSubtitle:
      '两大核心模式汇于一处：在模拟器中与引擎、Boss Denia 和 AI 教练切磋，或在在线 PvP 中参与实时 ELO 排位赛。',
    hubLoginCta: '登录保存 ELO',
    hubFeature1: '核心功能 01',
    hubSimTitle: '模拟器与 AI',
    hubSimDesc:
      '自由摆棋、PGN/FEN 开局研究、挑战本地引擎(Depth 1-3)或 Boss Denia(ELO 9999)、观看 AI 对战，并与 11 位 AI 教练对话。',
    hubSimSandbox: '自由模拟',
    hubSimSandboxDesc: '控制双方或与 AI 教练分析',
    hubSimEngine: '挑战本地引擎',
    hubSimEngineDesc: '可选 Depth 1 至 Depth 3',
    hubSimDenia: '挑战 Denia (BOSS • 9999)',
    hubSimDeniaDesc: 'Depth 4 战术引擎与动态角色台词',
    hubSimAiVsAi: 'AI vs AI 对决',
    hubSimAiVsAiDesc: '观看两个引擎自动对弈',
    hubOpenSim: '打开模拟器',
    hubFeature2: '核心功能 02',
    hubPvpTitle: '在线 PvP 与 ELO',
    hubPvpDesc:
      '创建私密房间或通过邀请码加入。支持排位(ELO)与休闲模式、时限控制、房间聊天、排行榜与对局记录。',
    hubActiveTables: '活跃房间',
    hubRoomsTitle: '房间列表与创建',
    hubRoomsChecking: '正在检查活跃房间...',
    hubRoomsWaiting: '{waiting} 等待中 · {playing} 对局中',
    hubRoomsPlayingOnly: '{playing} 场正在进行。观战或创建新房',
    hubRoomsEmpty: '创建新房间并将邀请码发给对手',
    hubLeaderboardTitle: 'ELO 排行榜',
    hubLeaderboardDesc: '查看顶尖棋手、段位和胜率',
    hubHistoryTitle: '对局记录与统计',
    hubHistoryDesc: '回顾历史对局及每盘 ELO 变化',
    hubEnterPvp: '进入 PvP 大厅',
    hubAndroidNote: '同时附带 Android Kotlin 与 Jetpack Compose 源码 ({count} 个文件)。',
    hubAndroidLink: '查看 Android 项目',

    simTitle: '棋盘与 AI 助手',
    simSubtitle: '集成 11 位 AI 教练、本地引擎与 Boss Denia ({count} 个 Android 文件)。',
    modeLabel: '模式',
    modeSandbox: '自由模拟',
    modeAiBlack: '挑战引擎 (执白)',
    modeAiWhite: '挑战引擎 (执黑)',
    modeDeniaBlack: 'BOSS Denia • 9999 (执白)',
    modeDeniaWhite: 'BOSS Denia • 9999 (执黑)',
    modeAiVsAi: 'AI vs AI',
    depthLabel: '深度',
    aiWhiteLabel: 'AI 白方',
    aiBlackLabel: 'AI 黑方',
    speedLabel: '速度',
    speedSlow: '较慢 (1.2秒)',
    speedNormal: '正常 (0.65秒)',
    speedFast: '快速 (0.25秒)',
    startDuel: '开始对决',
    pauseDuel: '暂停对决',
    themeLight: '切换浅色主题',
    themeDark: '切换深色主题',
    flipBtn: '翻转',
    undoBtn: '悔棋',
    resetBtn: '重置',
    tabChat: 'AI 教练',
    tabCode: '指令与引擎',
    tabScoresheet: '棋谱',
    whiteSide: '白方',
    blackSide: '黑方',
    statusContactingApi: '正在联系 AI 教练...',
    statusEngineThinking: '本地引擎正在分析最佳着法...',
    statusDeniaThinking: 'Denia 正在演算更深变化 (Depth 4)...',
    statusCheckmate: '将杀：{winner}获胜。',
    statusStalemate: '逼和，对局平局。',
    statusDraw: '对局以和棋结束。',
    statusTurn: '轮到{side}走棋。',
    statusCheck: '轮到{side}走棋 (将军)。',
    footerText: 'chess.js · Web 模拟器与 Android Kotlin + Jetpack Compose 项目',
    footerLink: '查看 {count} 个 Kotlin 与 Compose 文件',
    deniaBadge: 'BOSS • ELO 9999',
    deniaTitle: 'Denia (鸣潮)',
    deniaSub: 'Depth 4 战术搜索 + 静态搜索 (不卡顿)',
    deniaThinkingTag: '思考中...',

    chatTitle: 'AI 教练与国际象棋对话',
    chatClear: '清空',
    chatConfigTitle: 'API 连接设置',
    chatConfigByok: 'API 连接设置 (BYOK)',
    chatCoachLabel: 'AI 教练角色',
    chatProviderLabel: 'API 提供商',
    chatModelLabel: 'AI 模型',
    chatCustomModelOption: '自定义模型 (手动输入)...',
    chatCustomModelLabel: '自定义模型名称',
    chatCustomEndpointLabel: 'Chat Completions 接口地址',
    chatApiKeyLabel: 'API Key',
    chatOptionalKey: 'Custom 可选',
    chatShowKey: '显示密钥',
    chatHideKey: '隐藏密钥',
    chatKeyPlaceholderOpenAi: '粘贴 OpenAI API Key (sk-...)',
    chatKeyPlaceholderClaude: '粘贴 Anthropic API Key (sk-ant-...)',
    chatKeyPlaceholderCustom: '如接口需要请填写 API Key',
    chatGeminiActiveTitle: '服务器 Gemini 连接已就绪',
    chatGeminiActiveDesc: '可直接对话。如需使用个人密钥，请选择 OpenAI、Claude 或 Custom。',
    chatUseOwnKey: '使用自有密钥',
    chatAutoReply: '走棋后自动由 AI 教练回复',
    chatRememberKey: '仅在当前标签页暂存密钥 (sessionStorage)',
    chatGeminiNote: 'Google Gemini 请求由应用服务器自动转发。',
    chatByokNote: '请求将从浏览器直接发送至你选择的 API 提供商。',
    chatEmptyGemini: '试试发送“走 e4”、“用 c6 应对并讲解卡罗-康”或“分析当前局面”。',
    chatEmptyByok: '请在上方填写 API Key 后再发送消息。',
    chatExecutedMoves: '已在棋盘执行：',
    chatPlaceholder: '例如：走 c6 并讲解计划...',
    chatInputAria: '发送给 AI 教练的消息',
    chatSend: '发送',
    chatCancel: '取消',
    shortcutBestMove: '让 AI 走棋',
    shortcutBestMovePrompt: '请为当前回合走 1 步最佳合法着法，并简短解释原因。',
    shortcutAnalyze: '分析局面',
    shortcutAnalyzePrompt: '分析当前局面：谁占优？主要威胁是什么？',
    shortcutCaro: '演示卡罗-康',
    shortcutCaroPrompt: '重置棋盘并演示卡罗-康防御 1. e4 c6 2. d4 d5，说明核心思路。',
    chatErrorConfigTitle: '配置不完整',
    chatErrorConfigMsg: '请先在 API 连接设置中填写模型名称。',
    chatErrorKeyTitle: '缺少 API Key',
    chatErrorKeyMsg: '请先填写所选提供商的 API Key。',
    chatAbortedTitle: '已取消',
    chatAbortedMsg: '已取消对 AI 教练的请求。',
    chatFailedTitle: 'API 请求失败',
    chatYou: '你',
    chatLegalWarnTitle: '着法校验提示',
    chatLegalWarnMsg: 'AI 返回的着法“{move}”在当前局面不合法，已跳过。',
    chatAutoPrompt: '我刚走了 {move}。轮到你了：走 1 步合法着法并简短讲解你的思路。',

    accTitleSignedIn: '个人资料与账户',
    accTitleGuest: '登录 chess.js',
    accSubSignedIn: '分项 ELO、战绩与自定义资料已同步至云端。',
    accSubGuest: '保存 ELO 等级分、登上排行榜并记录 PvP 对局。',
    accClose: '关闭账户窗口',
    accGoogle: '使用 Google 登录',
    accProcessing: '处理中...',
    accOrEmail: '或使用邮箱',
    accTabLogin: '登录',
    accTabRegister: '注册',
    accPlayerName: '玩家昵称',
    accPlayerNamePlaceholder: '例如：林明',
    accEmail: '邮箱',
    accPassword: '密码',
    accPasswordPlaceholder: '至少 6 位字符',
    accSubmitLogin: '邮箱登录',
    accSubmitRegister: '创建账号',
    accEmailNote: 'Google 登录立即可用。若需邮箱密码登录，请在 Firebase Console 中启用。',
    accEmailSetupHint: '请在 Firebase Console 项目 {project} -> Authentication -> Sign-in method 中启用 Email/Password 后重试。',
    accVerifyTitle: '邮箱尚未验证',
    accVerifyDesc: '请先验证邮箱，方可保存 ELO 与个人资料变更。',
    accResend: '重新发送',
    accCheckStatus: '检查状态',
    accRatingTitle: '分项等级分',
    accStatPlayed: '对局',
    accStatWins: '胜',
    accStatLosses: '负',
    accStatDraws: '和',
    accStatWinRate: '胜率',
    accStatStreak: '连胜',
    accStatBestStreak: '最高',
    accHistoryTitle: '最近 10 场对局',
    accHistoryLoading: '正在加载对局记录...',
    accHistoryEmpty: '暂无已保存的 PvP 对局记录。',
    accHistoryError: '对局记录加载失败。',
    accCustomizeTitle: '自定义资料',
    accFieldDisplayName: '用户名',
    accFieldBio: '简介 (最多 120 字)',
    accBioPlaceholder: '写下你的棋风或目标...',
    accFieldAvatar: '预设头像',
    accFieldPlaystyle: '棋风标签',
    accFieldAccent: '主题强调色',
    accSaveProfile: '保存资料',
    accSavedNotice: '个人资料已更新并保存。',
    accSignOut: '退出登录',
    accSignupNotice: '账号已创建，请查收邮箱验证链接。',
    accResendNotice: '验证邮件已重新发送。',
    accRefreshNotice: '账户状态已更新。',
    accResWin: '胜',
    accResLoss: '负',
    accResDraw: '和',
    accRated: '排位',
    accCasual: '休闲',
    accMovesUnit: '步',
    playstyleBalanced: '均衡',
    playstyleAggressive: '进攻',
    playstylePositional: '阵地',
    playstyleTactical: '战术',
    playstyleSolid: '稳健',
    playstyleCurious: '进修',
    accentClubGreen: '经典绿',
    accentClassicAmber: '琥珀金',
    accentStrategyBlue: '策略蓝',
    accentBossCrimson: '绯红 Boss',
    accentSlateMono: '岩灰',
    avatarNone: '默认',
    avatarKing: '王',
    avatarQueen: '后',
    avatarRook: '车',
    avatarBishop: '象',
    avatarKnight: '马',
    avatarPawn: '兵',
    avatarDenia: 'Denia',

    aiLangDirective:
      '必须严格使用自然、清晰、简洁的简体中文填写整个 "reply" 字段。不要使用长破折号(em dash)。',
  },
};

export function formatText(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`
  );
}

export function getTranslation(lang: LanguageCode): TranslationDict {
  return TRANSLATIONS[lang] ?? TRANSLATIONS[DEFAULT_LANGUAGE];
}
