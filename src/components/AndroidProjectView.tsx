import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderOpen } from 'lucide-react';
import {
  downloadAndroidProjectZip,
  type AndroidSourceFile,
  type ProjectCategory,
} from '../lib/androidProject';

interface AndroidProjectViewProps {
  files: AndroidSourceFile[];
}

export function AndroidProjectView({ files }: AndroidProjectViewProps) {
  const defaultFile =
    files.find((f) => f.fileName === 'KlubCaturScreen.kt') ||
    files.find((f) => f.fileName === 'ChessEngine.kt') ||
    files[0];

  const [selectedPath, setSelectedPath] = useState<string>(defaultFile?.path || '');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const selectedFile = useMemo(
    () => files.find((f) => f.path === selectedPath) || files[0],
    [files, selectedPath]
  );

  const grouped = useMemo(() => {
    const map = new Map<ProjectCategory, AndroidSourceFile[]>();
    for (const file of files) {
      const list = map.get(file.category) || [];
      list.push(file);
      map.set(file.category, list);
    }
    return Array.from(map.entries());
  }, [files]);

  const handleCopy = async () => {
    if (!selectedFile) return;
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopiedPath(selectedFile.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadAndroidProjectZip(files);
    } finally {
      setDownloading(false);
    }
  };

  const lines = selectedFile ? selectedFile.content.split('\n') : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
            Proyek Android Kotlin &amp; Jetpack Compose
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--ink-muted)]">
            {files.length} file proyek Android Studio asli tersimpan di folder{' '}
            <code className="font-mono text-[var(--ink-main)]">android/</code> — lengkap dengan mesin catur
            pure Kotlin, Minimax alpha-beta, klien OkHttp BYOK, bidak Staunton Canvas, UI Material 3 adaptif, dan unit test JUnit.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {downloading ? 'Menyiapkan ZIP...' : 'Unduh ZIP Android Studio'}
        </button>
      </div>

      {/* Quick build instructions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <div className="font-mono text-xs font-semibold text-[var(--ink-muted)]">01</div>
          <h2 className="mt-1 text-sm font-semibold text-[var(--ink-main)]">Ekstrak &amp; Buka</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
            Unduh ZIP lalu buka folder <code className="font-mono">android/</code> di Android Studio Ladybug (2024.2+).
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <div className="font-mono text-xs font-semibold text-[var(--ink-muted)]">02</div>
          <h2 className="mt-1 text-sm font-semibold text-[var(--ink-main)]">Sync Gradle (JDK 17)</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
            Pastikan JDK 17 aktif. Gradle otomatis menarik Compose BOM, Material 3, Coroutines, dan OkHttp.
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <div className="font-mono text-xs font-semibold text-[var(--ink-muted)]">03</div>
          <h2 className="mt-1 text-sm font-semibold text-[var(--ink-main)]">Run &amp; Test</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
            Jalankan di emulator/HP (minSdk 24) atau jalankan <code className="font-mono">./gradlew test</code> untuk verifikasi mesin catur.
          </p>
        </div>
      </div>

      {/* Split file explorer & viewer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside
          aria-label="Daftar file proyek Android"
          className="max-h-[640px] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-3"
        >
          {grouped.map(([category, catFiles]) => (
            <div key={category} className="mb-4 last:mb-0">
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-xs font-semibold text-[var(--ink-muted)]">
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {category}
              </div>
              <div className="space-y-0.5">
                {catFiles.map((file) => {
                  const active = selectedFile?.path === file.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                        active
                          ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                          : 'text-[var(--ink-main)] hover:bg-[var(--bg-inset)]'
                      }`}
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                      <span className="truncate font-mono">
                        {file.path === 'android/app/build.gradle.kts'
                          ? 'app/build.gradle.kts'
                          : file.fileName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {selectedFile && (
          <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-inset)] px-4 py-3">
              <div className="min-w-0">
                <div className="truncate font-mono text-xs font-semibold text-[var(--ink-main)]">
                  {selectedFile.path}
                </div>
                <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  {selectedFile.description} · {lines.length} baris
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)]"
              >
                {copiedPath === selectedFile.path ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--ok)]" aria-hidden="true" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Salin Kode
                  </>
                )}
              </button>
            </div>

            <div className="max-h-[560px] overflow-auto bg-[var(--bg-page)] p-4">
              <pre className="font-mono text-xs leading-5 text-[var(--ink-main)]">
                <code>
                  {lines.map((line, idx) => (
                    <div key={idx} className="flex gap-4">
                      <span className="w-8 shrink-0 select-none text-right tabular-nums text-[var(--ink-muted)]/70">
                        {idx + 1}
                      </span>
                      <span className="whitespace-pre">{line || ' '}</span>
                    </div>
                  ))}
                </code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
