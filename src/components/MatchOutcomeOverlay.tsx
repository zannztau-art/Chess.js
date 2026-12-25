import { useEffect, useState, type CSSProperties } from 'react';
import { Crown, Handshake, RotateCcw, ShieldAlert, TrendingDown, TrendingUp, X } from 'lucide-react';
import { formatEloDelta, getRankProgress, getRankTier } from '../lib/elo';
import { useLanguage } from '../contexts/LanguageContext';
import { RankProgressBar, TierTag, useLocalizedTierLabel } from './ProfileBadgeSet';

export type MatchOutcomeKind = 'win' | 'loss' | 'draw' | 'white_win' | 'black_win';

interface MatchOutcomeOverlayProps {
  open: boolean;
  kind: MatchOutcomeKind;
  detailText?: string;
  rated?: boolean;
  eloBefore?: number | null;
  eloAfter?: number | null;
  eloDelta?: number | null;
  isPractice?: boolean;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  onClose: () => void;
}

const WIN_PARTICLES = [
  { x: '-140px', y: '-125px', r: '140deg', d: '40ms', g: '♛' },
  { x: '-85px', y: '-150px', r: '-120deg', d: '90ms', g: '✦' },
  { x: '-20px', y: '-165px', r: '190deg', d: '20ms', g: '♚' },
  { x: '45px', y: '-155px', r: '-160deg', d: '110ms', g: '✦' },
  { x: '115px', y: '-130px', r: '210deg', d: '60ms', g: '♜' },
  { x: '155px', y: '-95px', r: '-140deg', d: '140ms', g: '✦' },
  { x: '-155px', y: '-70px', r: '170deg', d: '120ms', g: '♞' },
  { x: '90px', y: '-105px', r: '150deg', d: '160ms', g: '✦' },
];

const LOSS_PARTICLES = [
  { x: '-120px', y: '95px', d: '0ms', g: '·' },
  { x: '-65px', y: '115px', d: '120ms', g: '♟' },
  { x: '10px', y: '105px', d: '60ms', g: '·' },
  { x: '75px', y: '120px', d: '160ms', g: '·' },
  { x: '130px', y: '90px', d: '90ms', g: '♟' },
];

export function MatchOutcomeOverlay({
  open,
  kind,
  detailText,
  rated = false,
  eloBefore = null,
  eloAfter = null,
  eloDelta = null,
  isPractice = false,
  onPrimaryAction,
  primaryActionLabel,
  onClose,
}: MatchOutcomeOverlayProps) {
  const { t } = useLanguage();
  const tierLabel = useLocalizedTierLabel();

  const hasEloAnim =
    rated &&
    typeof eloBefore === 'number' &&
    typeof eloAfter === 'number' &&
    typeof eloDelta === 'number';

  const [displayElo, setDisplayElo] = useState<number>(eloBefore ?? 1200);
  const [barElo, setBarElo] = useState<number>(eloBefore ?? 1200);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !hasEloAnim || eloBefore === null || eloAfter === null) return;
    setDisplayElo(eloBefore);
    setBarElo(eloBefore);

    const start = performance.now();
    const duration = 950;
    let rafId = 0;

    const barTimer = window.setTimeout(() => {
      setBarElo(eloAfter);
    }, 180);

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const nextVal = Math.round(eloBefore + (eloAfter - eloBefore) * eased);
      setDisplayElo(nextVal);
      if (elapsed < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(barTimer);
    };
  }, [open, hasEloAnim, eloBefore, eloAfter]);

  if (!open) return null;

  const isVictory = kind === 'win' || kind === 'white_win' || kind === 'black_win';
  const isLoss = kind === 'loss';

  const title =
    kind === 'win'
      ? t('outcomeWinTitle')
      : kind === 'loss'
        ? t('outcomeLossTitle')
        : kind === 'white_win'
          ? t('outcomeWhiteWinTitle')
          : kind === 'black_win'
            ? t('outcomeBlackWinTitle')
            : t('outcomeDrawTitle');

  const subtitle = isVictory
    ? t('outcomeWinSub')
    : isLoss
      ? t('outcomeLossSub')
      : t('outcomeDrawSub');

  const tierBefore = hasEloAnim && eloBefore !== null ? getRankTier(eloBefore) : null;
  const tierAfter = hasEloAnim && eloAfter !== null ? getRankTier(eloAfter) : null;
  const tierChanged = tierBefore && tierAfter && tierBefore !== tierAfter;
  const tierMovedUp =
    tierChanged &&
    eloAfter !== null &&
    eloBefore !== null &&
    eloAfter > eloBefore;
  const currentProgress = hasEloAnim ? getRankProgress(barElo) : null;

  const emblemClasses = isVictory
    ? 'border-amber-600/50 bg-amber-100 text-amber-800 dark:border-amber-400/50 dark:bg-amber-950/70 dark:text-amber-200 outcome-emblem-win'
    : isLoss
      ? 'border-[var(--err)]/50 bg-[var(--err-soft)] text-[var(--err)] outcome-emblem-loss'
      : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--ink-main)] outcome-emblem-win';

  const backdropTint = isVictory
    ? 'bg-emerald-950/55'
    : isLoss
      ? 'bg-stone-950/65'
      : 'bg-black/55';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-outcome-title"
      onClick={onClose}
      className={`outcome-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px] ${backdropTint}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md overflow-hidden rounded-2xl border bg-[var(--bg-surface)] p-6 text-center shadow-2xl sm:p-7 ${
          isVictory
            ? 'outcome-card-win border-amber-600/45 dark:border-amber-400/40'
            : isLoss
              ? 'outcome-card-loss border-[var(--err)]/50'
              : 'outcome-card-win border-[var(--border-strong)]'
        }`}
      >
        {/* Subtle decorative particles (compositor-only transforms) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden="true">
          {isVictory &&
            WIN_PARTICLES.map((p, idx) => (
              <span
                key={idx}
                className="win-particle absolute text-lg font-bold text-amber-500/80 dark:text-amber-300/85"
                style={
                  {
                    '--px': p.x,
                    '--py': p.y,
                    '--pr': p.r,
                    '--pd': p.d,
                  } as CSSProperties
                }
              >
                {p.g}
              </span>
            ))}
          {isLoss &&
            LOSS_PARTICLES.map((p, idx) => (
              <span
                key={idx}
                className="loss-particle absolute text-base font-bold text-[var(--err)]/60"
                style={
                  {
                    '--px': p.x,
                    '--py': p.y,
                    '--pd': p.d,
                  } as CSSProperties
                }
              >
                {p.g}
              </span>
            ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t('outcomeCloseBtn')}
          className="absolute right-3.5 top-3.5 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-muted)] hover:bg-[var(--bg-inset)] hover:text-[var(--ink-main)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="relative space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 shadow-sm">
            <div className={`flex h-full w-full items-center justify-center rounded-[14px] ${emblemClasses}`}>
              {isVictory ? (
                <Crown className="h-8 w-8" aria-hidden="true" />
              ) : isLoss ? (
                <ShieldAlert className="h-8 w-8" aria-hidden="true" />
              ) : (
                <Handshake className="h-8 w-8" aria-hidden="true" />
              )}
            </div>
          </div>

          <div className="space-y-1">
            <h2
              id="match-outcome-title"
              className={`font-display text-3xl font-bold tracking-tight sm:text-4xl ${
                isVictory
                  ? 'text-[var(--ok)]'
                  : isLoss
                    ? 'text-[var(--err)]'
                    : 'text-[var(--ink-main)]'
              }`}
            >
              {title}
            </h2>
            <p className="text-sm text-[var(--ink-muted)]">{subtitle}</p>
            {detailText && (
              <p className="text-xs font-medium text-[var(--ink-main)]">{detailText}</p>
            )}
          </div>

          {hasEloAnim && eloDelta !== null && eloAfter !== null && (
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-page)] p-4">
              <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                {t('outcomeEloLabel')}
              </div>

              <div className="flex items-center justify-center gap-3 tabular-nums">
                <span className="font-mono text-3xl font-bold text-[var(--ink-main)]">
                  {displayElo}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-lg font-bold ${
                    eloDelta > 0
                      ? 'elo-delta-rise border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ok)]'
                      : eloDelta < 0
                        ? 'elo-delta-drop border-[var(--err)]/40 bg-[var(--err-soft)] text-[var(--err)]'
                        : 'border-[var(--border)] bg-[var(--bg-inset)] text-[var(--ink-muted)]'
                  }`}
                >
                  {eloDelta > 0 ? (
                    <TrendingUp className="h-4 w-4" aria-hidden="true" />
                  ) : eloDelta < 0 ? (
                    <TrendingDown className="h-4 w-4" aria-hidden="true" />
                  ) : null}
                  {formatEloDelta(eloDelta)}
                </span>
              </div>

              {tierChanged && tierAfter && (
                <div className="flex items-center justify-center gap-2 text-xs font-bold">
                  <span className={tierMovedUp ? 'text-[var(--ok)]' : 'text-[var(--err)]'}>
                    {tierMovedUp
                      ? t('outcomeTierUp', { tier: tierLabel(tierAfter) })
                      : t('outcomeTierDown', { tier: tierLabel(tierAfter) })}
                  </span>
                  <TierTag tier={tierAfter} compact />
                </div>
              )}

              {currentProgress && (
                <div className="pt-1 text-left">
                  <RankProgressBar elo={barElo} showDetails />
                </div>
              )}

              <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                {t('outcomeEloScaleNote')}
              </p>
            </div>
          )}

          {isPractice && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 py-2 text-xs text-[var(--ink-muted)]">
              {t('outcomePracticeNote')}
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            {onPrimaryAction && (
              <button
                type="button"
                onClick={onPrimaryAction}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {primaryActionLabel || t('outcomePlayAgain')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 text-sm font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)]"
            >
              {t('outcomeCloseBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
