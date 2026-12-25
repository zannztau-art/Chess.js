import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bot,
  ChevronRight,
  Clock,
  Megaphone,
  Shield,
  Smartphone,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameMode } from '../lib/chessLogic';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { subscribeLobbyCounts, type RoomSummaryCounts } from '../lib/pvpFirestore';
import { getUnlockedBadges } from '../lib/badges';
import {
  AchievementBadgeChip,
  PlayerProfileAvatar,
  RankProgressBar,
  TierTag,
} from './ProfileBadgeSet';

export type PvPStartTab = 'rooms' | 'leaderboard' | 'history';

interface LobbyHubViewProps {
  androidFileCount: number;
  onOpenSimulator: (mode?: GameMode, bossDenia?: boolean) => void;
  onOpenPvp: (tab?: PvPStartTab) => void;
  onOpenAndroid: () => void;
  onOpenAccount: () => void;
  onOpenAdmin?: () => void;
}

export function LobbyHubView({
  androidFileCount,
  onOpenSimulator,
  onOpenPvp,
  onOpenAndroid,
  onOpenAccount,
  onOpenAdmin,
}: LobbyHubViewProps) {
  const { user, profile, isAdmin, appSettings } = useAuth();
  const { t } = useLanguage();
  const [counts, setCounts] = useState<RoomSummaryCounts>({ total: 0, waiting: 0, playing: 0 });
  const [countsLoaded, setCountsLoaded] = useState(false);

  useEffect(() => {
    const unsub = subscribeLobbyCounts(
      (nextCounts) => {
        setCounts(nextCounts);
        setCountsLoaded(true);
      },
      () => {
        setCountsLoaded(true);
      }
    );
    return () => {
      unsub();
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
      {/* Live Admin Announcement Banner */}
      {appSettings.announcementEnabled && appSettings.announcementText.trim() && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-4 py-3 text-sm text-[var(--ink-main)]"
        >
          <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <p className="leading-relaxed">{appSettings.announcementText}</p>
        </div>
      )}

      {/* Live Maintenance Notice */}
      {appSettings.maintenanceMode && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <p className="leading-relaxed">
            {isAdmin
              ? 'Mode Maintenance sedang aktif. Sebagai Admin, Anda tetap dapat mengakses seluruh fitur dan menonaktifkannya lewat Admin Panel.'
              : 'Aplikasi sedang dalam pemeliharaan sementara (Mode Maintenance). Silakan kembali beberapa saat lagi.'}
          </p>
        </div>
      )}

      {/* Editorial Hub Header */}
      <section className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--border)] pb-6">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink-main)] sm:text-5xl sm:leading-[1.08]">
            {profile ? t('hubTitleUser', { name: profile.displayName }) : t('hubTitleGuest')}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
            {t('hubSubtitle')}
          </p>
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="mt-2 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3.5 text-xs font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Admin Panel
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user && profile ? (
            <button
              type="button"
              onClick={onOpenAccount}
              className="flex min-w-[260px] max-w-full flex-col gap-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-left transition-colors hover:border-[var(--accent)]"
            >
              <div className="flex items-center gap-3">
                <PlayerProfileAvatar
                  displayName={profile.displayName}
                  photoURL={profile.photoURL}
                  avatarId={profile.avatarId}
                  sizeClass="h-11 w-11 text-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-[var(--ink-main)]">
                      {profile.displayName}
                    </span>
                    <TierTag tier={profile.rankTier} compact />
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-2 font-mono text-base font-bold text-[var(--ink-main)] tabular-nums">
                    <span>
                      {profile.elo} <span className="font-sans text-[11px] font-semibold text-[var(--accent)]">ELO</span>
                    </span>
                    {profile.currentStreak >= 2 && (
                      <span className="font-sans text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        {t('profileStreakTag', { n: profile.currentStreak })}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <RankProgressBar elo={profile.elo} showDetails />
              {(() => {
                const earned = getUnlockedBadges(profile).slice(0, 2);
                if (earned.length === 0) return null;
                return (
                  <div className="flex flex-wrap gap-1.5">
                    {earned.map((b) => (
                      <AchievementBadgeChip key={b.id} badge={b} compact />
                    ))}
                  </div>
                );
              })()}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAccount}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)]"
            >
              <Award className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              {t('hubLoginCta')}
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
                  {t('hubFeature1')}
                </span>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
                  {t('hubSimTitle')}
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
              {t('hubSimDesc')}
            </p>

            {/* Quick mode launchers */}
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {(
                [
                  ['sandbox', false, t('hubSimSandbox'), t('hubSimSandboxDesc')],
                  ['ai-black', false, t('hubSimEngine'), t('hubSimEngineDesc')],
                  ['ai-black', true, t('hubSimDenia'), t('hubSimDeniaDesc')],
                  ['ai-vs-ai', false, t('hubSimAiVsAi'), t('hubSimAiVsAiDesc')],
                ] as const
              ).map(([mode, isDenia, title, desc]) => (
                <button
                  key={`${mode}-${String(isDenia)}`}
                  type="button"
                  onClick={() => onOpenSimulator(mode, isDenia)}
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
            <span>{t('hubOpenSim')}</span>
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
                  {t('hubFeature2')}
                </span>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
                  {t('hubPvpTitle')}
                </h2>
              </div>

              {/* Clean typographic live room counter */}
              <div className="flex h-20 w-24 shrink-0 flex-col items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center">
                <span className="font-mono text-2xl font-bold leading-none text-[var(--ink-main)] tabular-nums">
                  {countsLoaded ? counts.total : '–'}
                </span>
                <span className="mt-1 text-[11px] font-medium text-[var(--ink-muted)]">
                  {t('hubActiveTables')}
                </span>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
              {t('hubPvpDesc')}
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
                    {t('hubRoomsTitle')}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {countsLoaded
                      ? counts.waiting > 0
                        ? t('hubRoomsWaiting', { waiting: counts.waiting, playing: counts.playing })
                        : counts.playing > 0
                          ? t('hubRoomsPlayingOnly', { playing: counts.playing })
                          : t('hubRoomsEmpty')
                      : t('hubRoomsChecking')}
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
                    {t('hubLeaderboardTitle')}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {t('hubLeaderboardDesc')}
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
                    {t('hubHistoryTitle')}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {t('hubHistoryDesc')}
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
            <span>{t('hubEnterPvp')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </article>
      </section>

      {/* Quiet secondary strip for Android source bundle */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5 text-sm">
        <div className="flex items-center gap-2.5 text-[var(--ink-muted)]">
          <Smartphone className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span>{t('hubAndroidNote', { count: androidFileCount })}</span>
        </div>
        <button
          type="button"
          onClick={onOpenAndroid}
          className="inline-flex items-center gap-1 font-semibold text-[var(--ink-main)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
        >
          {t('hubAndroidLink')}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
