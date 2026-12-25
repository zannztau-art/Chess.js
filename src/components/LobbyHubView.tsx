import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bot,
  ChevronRight,
  Clock,
  Smartphone,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameMode } from '../lib/chessLogic';
import { useAuth } from '../contexts/AuthContext';

export type PvPStartTab = 'rooms' | 'leaderboard' | 'history';

interface LobbyHubViewProps {
  androidFileCount: number;
  onOpenSimulator: (mode?: GameMode) => void;
  onOpenPvp: (tab?: PvPStartTab) => void;
  onOpenAndroid: () => void;
  onOpenAccount: () => void;
}

interface RoomSummaryCounts {
  total: number;
  waiting: number;
  playing: number;
}

export function LobbyHubView({
  androidFileCount,
  onOpenSimulator,
  onOpenPvp,
  onOpenAndroid,
  onOpenAccount,
}: LobbyHubViewProps) {
  const { user, profile } = useAuth();
  const [counts, setCounts] = useState<RoomSummaryCounts>({ total: 0, waiting: 0, playing: 0 });
  const [countsLoaded, setCountsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const loadCounts = async () => {
      try {
        const res = await fetch('/api/lobby/rooms');
        if (!res.ok) return;
        const data = (await res.json()) as { rooms?: Array<{ status?: string }> };
        const rooms = Array.isArray(data.rooms) ? data.rooms : [];
        if (!active) return;
        setCounts({
          total: rooms.length,
          waiting: rooms.filter((r) => r.status === 'waiting').length,
          playing: rooms.filter((r) => r.status === 'playing').length,
        });
      } catch {
        // Silent fallback if lobby endpoint is momentarily unavailable
      } finally {
        if (active) setCountsLoaded(true);
      }
    };
    void loadCounts();
    return () => {
      active = false;
    };
  }, []);

  const boardPreview = [
    ['r', 'n', 'b', 'q'],
    ['p', 'p', '', 'p'],
    ['', '', 'p', ''],
    ['', 'P', '', ''],
  ];

  const pieceGlyph: Record<string, string> = {
    r: '♜',
    n: '♞',
    b: '♝',
    q: '♛',
    p: '♟',
    P: '♙',
  };

  return (
    <div className="space-y-8 py-2 sm:py-4">
      {/* Editorial Hub Header */}
      <section className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--border)] pb-6">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink-main)] sm:text-5xl sm:leading-[1.08]">
            {profile ? `Halo, ${profile.displayName}.` : 'Pilih Arena Bermain Anda.'}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
            Dua jalur utama dalam satu ruang catur: latih strategi bersama mesin dan Chatbot AI di{' '}
            <strong className="font-semibold text-[var(--ink-main)]">Simulator</strong>, atau tanding langsung secara real-time dengan rating ELO di{' '}
            <strong className="font-semibold text-[var(--ink-main)]">PvP Online</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user && profile ? (
            <button
              type="button"
              onClick={onOpenAccount}
              className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2.5 text-left transition-colors hover:border-[var(--border-strong)]"
            >
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-full border border-[var(--border)] object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-[var(--accent-fg)]">
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
              <div>
                <div className="text-xs font-semibold text-[var(--ink-muted)]">{profile.rankTier}</div>
                <div className="font-mono text-base font-bold text-[var(--ink-main)]">
                  {profile.elo} <span className="text-xs font-sans font-medium text-[var(--accent)]">ELO</span>
                </div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAccount}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)]"
            >
              <Award className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Masuk untuk Simpan ELO
            </button>
          )}
        </div>
      </section>

      {/* Two Primary Destinations: Simulator & PvP Online */}
      <section aria-label="Dua fitur utama chess.js" className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Destination 1: Simulator & AI */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--accent)] sm:p-7">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                  Fitur Utama 01
                </span>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
                  Simulator &amp; AI
                </h2>
              </div>

              {/* Clean architectural 4x4 wooden board motif */}
              <div
                aria-hidden="true"
                className="grid h-20 w-20 shrink-0 grid-cols-4 grid-rows-4 overflow-hidden rounded-lg border border-[var(--border-strong)]"
              >
                {boardPreview.flatMap((row, r) =>
                  row.map((cell, c) => {
                    const isLight = (r + c) % 2 === 0;
                    const glyph = cell ? pieceGlyph[cell] : '';
                    const isWhitePiece = cell === cell.toUpperCase() && cell !== '';
                    return (
                      <div
                        key={`${r}-${c}`}
                        className="flex items-center justify-center text-sm leading-none"
                        style={{
                          backgroundColor: isLight ? 'var(--sq-light)' : 'var(--sq-dark)',
                          color: isWhitePiece ? '#fdfcf9' : '#1a1714',
                        }}
                      >
                        {glyph}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
              Main bebas tanpa batas waktu, uji variasi pembukaan dengan notasi PGN/FEN, tantang mesin catur lokal (Depth 1–3), tonton duel AI vs AI, atau diskusikan posisi dengan Chatbot AI.
            </p>

            {/* Quick mode launchers */}
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {(
                [
                  ['sandbox', 'Simulasi Bebas', 'Mainkan kedua sisi atau analisa dengan Chatbot AI'],
                  ['ai-black', 'Lawan Mesin Lokal', 'Pilih level Depth 1 sampai Depth 3'],
                  ['ai-vs-ai', 'Duel AI vs AI', 'Saksikan dua mesin catur bertanding otomatis'],
                ] as const
              ).map(([mode, title, desc]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onOpenSimulator(mode)}
                  className="group flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:text-[var(--accent)]"
                >
                  <div>
                    <div className="text-sm font-semibold text-[var(--ink-main)] group-hover:text-[var(--accent)]">
                      {title}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">{desc}</div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenSimulator()}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <span>Buka Simulator</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </article>

        {/* Destination 2: PvP Online & ELO */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--accent)] sm:p-7">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                  <Swords className="h-4 w-4" aria-hidden="true" />
                  Fitur Utama 02
                </span>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
                  PvP Online &amp; ELO
                </h2>
              </div>

              {/* Clean typographic live room counter */}
              <div className="flex h-20 w-24 shrink-0 flex-col items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center">
                <span className="font-mono text-2xl font-bold leading-none text-[var(--ink-main)]">
                  {countsLoaded ? counts.total : '–'}
                </span>
                <span className="mt-1 text-[11px] font-medium text-[var(--ink-muted)]">
                  Meja Aktif
                </span>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
              Buat meja pribadi atau bergabung lewat kode undangan. Pilih pertandingan{' '}
              <strong className="font-medium text-[var(--ink-main)]">Berperingkat (ELO)</strong> atau{' '}
              <strong className="font-medium text-[var(--ink-main)]">Santai</strong> lengkap dengan kontrol waktu, obrolan meja, papan peringkat, dan riwayat akun.
            </p>

            {/* Quick PvP tab launchers */}
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              <button
                type="button"
                onClick={() => onOpenPvp('rooms')}
                className="group flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:text-[var(--accent)]"
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)] group-hover:text-[var(--accent)]">
                    <Users className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Daftar Meja &amp; Buat Room
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {countsLoaded
                      ? counts.waiting > 0
                        ? `${counts.waiting} meja menunggu lawan · ${counts.playing} sedang bermain`
                        : counts.playing > 0
                          ? `${counts.playing} pertandingan berlangsung — tonton atau buat meja baru`
                          : 'Buat meja baru dan bagikan kode ke lawan Anda'
                      : 'Memeriksa meja aktif saat ini...'}
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => onOpenPvp('leaderboard')}
                className="group flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:text-[var(--accent)]"
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)] group-hover:text-[var(--accent)]">
                    <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Papan Peringkat ELO
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    Pantau peringkat teratas, tingkat pemain, dan rasio kemenangan
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => onOpenPvp('history')}
                className="group flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:text-[var(--accent)]"
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)] group-hover:text-[var(--accent)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Riwayat &amp; Statistik Akun
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    Lihat rekam jejak pertandingan dan perubahan ELO tiap partai
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenPvp('rooms')}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--accent)] bg-[var(--bg-surface)] px-5 text-sm font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
          >
            <span>Masuk Lobby PvP</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </article>
      </section>

      {/* Quiet secondary strip for Android source bundle */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5 text-sm">
        <div className="flex items-center gap-2.5 text-[var(--ink-muted)]">
          <Smartphone className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span>
            Tersedia juga kode sumber aplikasi Android Kotlin &amp; Jetpack Compose ({androidFileCount} file).
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAndroid}
          className="inline-flex items-center gap-1 font-semibold text-[var(--ink-main)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
        >
          Lihat Proyek Android
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
