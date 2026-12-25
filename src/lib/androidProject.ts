import JSZip from 'jszip';

export type ProjectCategory =
  | 'Gradle & Manifest'
  | 'Model & Mesin Catur'
  | 'API & ViewModel'
  | 'UI Jetpack Compose'
  | 'Unit Test & Panduan';

export interface AndroidSourceFile {
  path: string;
  fileName: string;
  category: ProjectCategory;
  description: string;
  language: 'kotlin' | 'xml' | 'toml' | 'properties' | 'markdown';
  content: string;
}

const rawModules = import.meta.glob('/android/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const FILE_META: Record<string, { category: ProjectCategory; description: string }> = {
  'android/settings.gradle.kts': {
    category: 'Gradle & Manifest',
    description: 'Konfigurasi root proyek Android Studio KlubCaturKlasik.',
  },
  'android/build.gradle.kts': {
    category: 'Gradle & Manifest',
    description: 'Deklarasi plugin AGP 8.7.3, Kotlin 2.0.21, dan Compose Compiler.',
  },
  'android/gradle.properties': {
    category: 'Gradle & Manifest',
    description: 'Pengaturan AndroidX, JVM heap, dan gaya kode Kotlin resmi.',
  },
  'android/gradle/libs.versions.toml': {
    category: 'Gradle & Manifest',
    description: 'Version catalog Compose BOM, Material 3, Coroutines, OkHttp, JUnit.',
  },
  'android/app/build.gradle.kts': {
    category: 'Gradle & Manifest',
    description: 'Konfigurasi modul aplikasi (minSdk 24, targetSdk 35, Compose).',
  },
  'android/app/src/main/AndroidManifest.xml': {
    category: 'Gradle & Manifest',
    description: 'Izin INTERNET untuk Chatbot API BYOK dan konfigurasi MainActivity.',
  },
  'android/app/src/main/res/values/strings.xml': {
    category: 'Gradle & Manifest',
    description: 'Nama aplikasi Android.',
  },
  'android/app/src/main/res/values/themes.xml': {
    category: 'Gradle & Manifest',
    description: 'Tema dasar Material NoActionBar untuk edge-to-edge Compose.',
  },
  'android/app/src/main/java/com/klubcatur/klasik/model/ChessModels.kt': {
    category: 'Model & Mesin Catur',
    description: 'Data class bidak, petak, langkah, mode permainan, config API, dan UI state.',
  },
  'android/app/src/main/java/com/klubcatur/klasik/engine/ChessEngine.kt': {
    category: 'Model & Mesin Catur',
    description: 'Mesin aturan catur murni Kotlin (rokade, en passant, promosi, FEN, PGN, SAN).',
  },
  'android/app/src/main/java/com/klubcatur/klasik/engine/ChessAi.kt': {
    category: 'Model & Mesin Catur',
    description: 'AI lokal Minimax alpha-beta pruning dengan piece-square tables.',
  },
  'android/app/src/main/java/com/klubcatur/klasik/network/ChatbotApiClient.kt': {
    category: 'API & ViewModel',
    description: 'Klien HTTP OkHttp BYOK untuk OpenAI, Gemini, Claude, dan Custom API.',
  },
  'android/app/src/main/java/com/klubcatur/klasik/viewmodel/ChessViewModel.kt': {
    category: 'API & ViewModel',
    description: 'StateFlow ViewModel penghubung papan, AI lokal, notasi, dan Chatbot API.',
  },
  'android/app/src/main/java/com/klubcatur/klasik/MainActivity.kt': {
    category: 'UI Jetpack Compose',
    description: 'Entry point Activity dengan enableEdgeToEdge() dan KlubCaturApp().',
  },
  'android/app/src/main/java/com/klubcatur/klasik/ui/theme/ChessTheme.kt': {
    category: 'UI Jetpack Compose',
    description: 'Palet tema Terang & Gelap Material 3 khas klub catur klasik.',
  },
  'android/app/src/main/java/com/klubcatur/klasik/ui/components/ChessPieceVectors.kt': {
    category: 'UI Jetpack Compose',
    description: 'Bidak catur Staunton vektor murni yang digambar di Compose Canvas.',
  },
  'android/app/src/main/java/com/klubcatur/klasik/ui/components/ChessBoardComposable.kt': {
    category: 'UI Jetpack Compose',
    description: 'Papan 8x8 interaktif (tap, drag & drop, animasi geser, bar evaluasi).',
  },
  'android/app/src/main/java/com/klubcatur/klasik/ui/components/SidePanels.kt': {
    category: 'UI Jetpack Compose',
    description: 'Composable ChatbotPanel, CodeConsolePanel, ScoresheetPanel, PromotionDialog.',
  },
  'android/app/src/main/java/com/klubcatur/klasik/ui/KlubCaturScreen.kt': {
    category: 'UI Jetpack Compose',
    description: 'Layar adaptif: navigasi bawah 4 tab di ponsel & 2 kolom di tablet.',
  },
  'android/app/src/test/java/com/klubcatur/klasik/ChessEngineTest.kt': {
    category: 'Unit Test & Panduan',
    description: 'Pengujian JUnit 4 untuk aturan catur, Caro-Kann, Fool\'s Mate, en passant, AI.',
  },
  'android/README.md': {
    category: 'Unit Test & Panduan',
    description: 'Panduan membuka, menyinkronkan Gradle, dan menjalankan aplikasi di Android Studio.',
  },
};

function detectLanguage(path: string): AndroidSourceFile['language'] {
  if (path.endsWith('.kt') || path.endsWith('.kts')) return 'kotlin';
  if (path.endsWith('.xml')) return 'xml';
  if (path.endsWith('.toml')) return 'toml';
  if (path.endsWith('.properties')) return 'properties';
  return 'markdown';
}

const CATEGORY_ORDER: ProjectCategory[] = [
  'Model & Mesin Catur',
  'UI Jetpack Compose',
  'API & ViewModel',
  'Gradle & Manifest',
  'Unit Test & Panduan',
];

export function getAndroidProjectFiles(): AndroidSourceFile[] {
  const files: AndroidSourceFile[] = Object.entries(rawModules).map(([rawPath, content]) => {
    const cleanPath = rawPath.replace(/^\/+/, '');
    const parts = cleanPath.split('/');
    const fileName = parts[parts.length - 1];
    const meta = FILE_META[cleanPath] || {
      category: 'Gradle & Manifest' as ProjectCategory,
      description: 'File proyek Android.',
    };
    return {
      path: cleanPath,
      fileName,
      category: meta.category,
      description: meta.description,
      language: detectLanguage(cleanPath),
      content: typeof content === 'string' ? content : String(content),
    };
  });

  files.sort((a, b) => {
    const catDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    return a.path.localeCompare(b.path);
  });

  return files;
}

export async function downloadAndroidProjectZip(files: AndroidSourceFile[]): Promise<void> {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'KlubCaturKlasik-Android-Kotlin-Compose.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
