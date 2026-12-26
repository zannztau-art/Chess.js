import { useEffect, useRef, useState } from 'react';
import { Crown, Handshake, RotateCcw, Sparkles, TrendingDown, TrendingUp, X } from 'lucide-react';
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
  vsDenia?: boolean;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  onClose: () => void;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  color: string;
  shape: 'rect' | 'circle';
  alpha: number;
}

function FallenCrackedKingIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-9 w-9"
      fill="none"
      aria-hidden="true"
    >
      {/* Cross */}
      <path
        d="M24 6v7M20.5 9.5h7"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Crown & head */}
      <path
        d="M15 20c0-4.2 4-7.2 9-7.2s9 3 9 7.2c0 2.7-1.4 5-3.4 6.5l1.4 8.5H17l1.4-8.5C16.4 25 15 22.7 15 20Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.14"
      />
      {/* Base */}
      <path
        d="M13 38.5h22M15.5 35h17"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Subtle crack */}
      <path
        d="M25.5 14l-3 5.5 3.5 3.2-2.8 6.3 2 5.5"
        stroke="var(--bg-surface)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function VictoryConfettiCanvas({
  active,
  specialDenia,
}: {
  active: boolean;
  specialDenia: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = specialDenia
      ? ['#facc15', '#f59e0b', '#c084fc', '#a855f7', '#fafaf9', '#fde68a']
      : ['#f59e0b', '#fbbf24', '#fde68a', '#e7e5e4', '#a8a29e', '#ffffff'];

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = specialDenia ? 78 : 58;
    const originX = width * 0.5;
    const originY = height * 0.36;
    const particles: ConfettiParticle[] = Array.from({ length: count }, (_, i) => {
      const spread = (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = 3.2 + Math.random() * 7.8;
      return {
        x: originX + (Math.random() - 0.5) * 60,
        y: originY + (Math.random() - 0.5) * 30,
        vx: Math.sin(spread) * speed,
        vy: -Math.abs(Math.cos(spread)) * speed - 1.5 - Math.random() * 2.5,
        size: 5 + Math.random() * 6,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.24,
        color: palette[i % palette.length],
        shape: i % 3 === 0 ? 'circle' : 'rect',
        alpha: 1,
      };
    });

    const maxDurationMs = 3600;
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      if (elapsed >= maxDurationMs) {
        return;
      }

      const fadeProgress = elapsed > 2400 ? 1 - (elapsed - 2400) / (maxDurationMs - 2400) : 1;

      for (const p of particles) {
        p.vy += 0.16; // gentle gravity
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vr;
        p.alpha = Math.max(0, fadeProgress);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, specialDenia]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}

export function MatchOutcomeOverlay({
  open,
  kind,
  detailText,
  rated = false,
  eloBefore = null,
  eloAfter = null,
  eloDelta = null,
  isPractice = false,
  vsDenia = false,
  onPrimaryAction,
  primaryActionLabel,
  onClose,
}: MatchOutcomeOverlayProps) {
  const { t, lang } = useLanguage();
  const tierLabel = useLocalizedTierLabel();

  const hasEloAnim =
    rated &&
    typeof eloBefore === 'number' &&
    typeof eloAfter === 'number' &&
    typeof eloDelta === 'number';

  const [displayElo, setDisplayElo] = useState<number>(eloBefore ?? 1200);
  const [displayDelta, setDisplayDelta] = useState<number>(0);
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
    if (!open || !hasEloAnim || eloBefore === null || eloAfter === null || eloDelta === null) {
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      setDisplayElo(eloAfter);
      setDisplayDelta(eloDelta);
      setBarElo(eloAfter);
      return;
    }

    setDisplayElo(eloBefore);
    setDisplayDelta(0);
    setBarElo(eloBefore);

    const start = performance.now();
    const duration = 1050;
    let rafId = 0;

    const barTimer = window.setTimeout(() => {
      setBarElo(eloAfter);
    }, 180);

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayElo(Math.round(eloBefore + (eloAfter - eloBefore) * eased));
      setDisplayDelta(Math.round(eloDelta * eased));
      if (elapsed < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(barTimer);
    };
  }, [open, hasEloAnim, eloBefore, eloAfter, eloDelta]);

  if (!open) return null;

  const isVictory = kind === 'win' || kind === 'white_win' || kind === 'black_win';
  const isLoss = kind === 'loss';
  const isDraw = !isVictory && !isLoss;
  const isDeniaVictory = isVictory && vsDenia;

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

  const subtitle = isDeniaVictory
    ? lang === 'en'
      ? 'You defeated Denia, Boss Elo 9999!'
      : 'Anda menumbangkan Denia, Boss Elo 9999!'
    : isVictory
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

  const emblemClasses = isDeniaVictory
    ? 'border-purple-400/70 bg-gradient-to-br from-purple-950 via-purple-900 to-amber-900 text-amber-200 outcome-emblem-win outcome-denia-glow'
    : isVictory
      ? 'border-amber-500/60 bg-amber-100 text-amber-700 dark:border-amber-400/60 dark:bg-amber-950/75 dark:text-amber-200 outcome-emblem-win outcome-crown-glow'
      : isLoss
        ? 'border-[var(--err)]/45 bg-[var(--err-soft)] text-[var(--err)] outcome-king-fall'
        : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--ink-main)] outcome-emblem-win';

  const backdropTint = isDeniaVictory
    ? 'bg-gradient-to-b from-purple-950/70 via-stone-950/70 to-amber-950/65'
    : isVictory
      ? 'bg-emerald-950/55'
      : isLoss
        ? 'outcome-defeat-vignette bg-stone-950/65'
        : 'bg-slate-950/55';

  const cardClasses = isDeniaVictory
    ? 'outcome-card-win border-amber-400/65 ring-1 ring-purple-400/45'
    : isVictory
      ? 'outcome-card-win border-amber-500/50 dark:border-amber-400/45'
      : isLoss
        ? 'outcome-card-loss-cinematic border-[var(--err)]/45'
        : 'outcome-card-win border-[var(--border-strong)]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-outcome-title"
      onClick={onClose}
      className={`outcome-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px] ${backdropTint}`}
    >
      {/* Lightweight canvas confetti (auto-stops after 3.6s) */}
      <VictoryConfettiCanvas active={open && isVictory} specialDenia={isDeniaVictory} />

      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 w-full max-w-md overflow-hidden rounded-2xl border bg-[var(--bg-surface)] p-6 text-center shadow-2xl sm:p-7 ${cardClasses}`}
      >
        {/* Subtle shimmer sweep on victory */}
        {isVictory && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div
              className={`outcome-shimmer-bar absolute -inset-y-8 w-24 ${
                isDeniaVictory
                  ? 'bg-gradient-to-r from-transparent via-amber-300/25 to-transparent'
                  : 'bg-gradient-to-r from-transparent via-amber-200/18 to-transparent'
              }`}
            />
          </div>
        )}

        {/* Calm symmetrical neutral waves on draw */}
        {isDraw && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden="true">
            <span className="outcome-draw-wave absolute h-40 w-40 rounded-full border border-[var(--border-strong)]/40" />
            <span className="outcome-draw-wave-delay absolute h-40 w-40 rounded-full border border-[var(--border-strong)]/30" />
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label={t('outcomeCloseBtn')}
          className="absolute right-3.5 top-3.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-muted)] hover:bg-[var(--bg-inset)] hover:text-[var(--ink-main)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="relative space-y-4">
          {isDeniaVictory && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-purple-950/90 px-3 py-1 text-[11px] font-bold tracking-wide text-amber-200 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {lang === 'en' ? 'BOSS SLAYER · DENIA 9999' : 'PENAKLUK BOSS · DENIA 9999'}
            </div>
          )}

          <div className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-2xl">
            <div className={`flex h-full w-full items-center justify-center rounded-2xl border-2 ${emblemClasses}`}>
              {isVictory ? (
                <Crown className="h-9 w-9" aria-hidden="true" />
              ) : isLoss ? (
                <FallenCrackedKingIcon />
              ) : (
                <Handshake className="h-8 w-8" aria-hidden="true" />
              )}
            </div>
          </div>

          <div className="space-y-1">
            <h2
              id="match-outcome-title"
              className={`font-display text-3xl font-bold tracking-tight sm:text-4xl ${
                isDeniaVictory
                  ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-purple-300 bg-clip-text text-transparent'
                  : isVictory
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
                  {formatEloDelta(displayDelta)}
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
