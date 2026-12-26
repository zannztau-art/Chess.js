import { useEffect, useState } from 'react';
import { Award, Crown, Flame, Shield, Star, Swords, Trophy, Zap } from 'lucide-react';
import {
  formatEloDelta,
  formatWinRate,
  getProjectedEloGainLoss,
  getRankProgress,
  type RankTier,
} from '../lib/elo';
import {
  getBadgeToneClasses,
  getFeaturedBadge,
  getPlayerBadges,
  getUnlockedBadges,
  TIER_VISUALS,
  type BadgeId,
  type BadgeStatsInput,
  type PlayerBadgeStatus,
} from '../lib/badges';
import { useLanguage } from '../contexts/LanguageContext';
import type { TranslationDict } from '../lib/i18n';
import { getAvatarGlyph, type PlayerProfile } from '../lib/profileService';

const TIER_KEYS: Record<RankTier, keyof TranslationDict> = {
  Pemula: 'tierPemula',
  Amatir: 'tierAmatir',
  Menengah: 'tierMenengah',
  Mahir: 'tierMahir',
  'Kandidat Master': 'tierKandidatMaster',
  'Master Klub': 'tierMasterKlub',
};

const BADGE_LABEL_KEYS: Record<BadgeId, keyof TranslationDict> = {
  first_win: 'badgeFirstWin',
  streak_3: 'badgeStreak3',
  streak_5: 'badgeStreak5',
  veteran_10: 'badgeVeteran10',
  tactician_50: 'badgeTactician50',
  elo_1500: 'badgeElo1500',
  elo_1800: 'badgeElo1800',
  elo_2100: 'badgeElo2100',
};

export function useLocalizedTierLabel() {
  const { t } = useLanguage();
  return (tier: RankTier) => t(TIER_KEYS[tier]);
}

function BadgeGlyphIcon({
  icon,
  className = 'h-3.5 w-3.5',
}: {
  icon: PlayerBadgeStatus['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'trophy':
      return <Trophy className={className} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'swords':
      return <Swords className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'star':
      return <Star className={className} aria-hidden="true" />;
    case 'crown':
      return <Crown className={className} aria-hidden="true" />;
  }
}

export function TierTag({
  tier,
  compact = false,
}: {
  tier: RankTier;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const visual = TIER_VISUALS[tier];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border font-semibold ${visual.borderClass} ${visual.bgClass} ${visual.textClass} ${
        compact ? 'px-1.5 py-0.5 text-[10px] leading-tight' : 'px-2 py-0.5 text-[11px]'
      }`}
    >
      <span aria-hidden="true" className="leading-none">
        {visual.badgeGlyph}
      </span>
      <span>{t(TIER_KEYS[tier])}</span>
    </span>
  );
}

export function AchievementBadgeChip({
  badge,
  compact = false,
}: {
  badge: PlayerBadgeStatus;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const toneClasses = getBadgeToneClasses(badge.tone);
  return (
    <span
      title={t(BADGE_LABEL_KEYS[badge.id])}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border font-semibold ${toneClasses} ${
        compact ? 'px-1.5 py-0.5 text-[10px] leading-tight' : 'px-2 py-0.5 text-[11px]'
      }`}
    >
      <BadgeGlyphIcon icon={badge.icon} className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
      <span>{t(BADGE_LABEL_KEYS[badge.id])}</span>
    </span>
  );
}

export function FeaturedBadgeInline({ stats }: { stats: BadgeStatsInput }) {
  const featured = getFeaturedBadge(stats);
  if (!featured) return null;
  return <AchievementBadgeChip badge={featured} compact />;
}

export function AchievementBadgesGrid({ stats }: { stats: BadgeStatsInput }) {
  const { t } = useLanguage();
  const badges = getPlayerBadges(stats);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-[var(--ink-muted)]">{t('badgesTitle')}</h3>
        <span className="font-mono text-[11px] font-semibold text-[var(--accent)] tabular-nums">
          {t('badgesCount', { unlocked: unlockedCount, total: badges.length })}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {badges.map((badge) => {
          const toneClasses = badge.unlocked
            ? getBadgeToneClasses(badge.tone)
            : 'border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-muted)] opacity-60';
          return (
            <div
              key={badge.id}
              className={`flex flex-col items-start gap-1 rounded-lg border px-2.5 py-2 ${toneClasses}`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <BadgeGlyphIcon icon={badge.icon} className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono text-[10px] font-semibold tabular-nums">
                  {badge.current}/{badge.target}
                </span>
              </div>
              <span className="text-[11px] font-semibold leading-tight">
                {t(BADGE_LABEL_KEYS[badge.id])}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RankProgressBar({
  elo,
  showDetails = true,
}: {
  elo: number;
  showDetails?: boolean;
}) {
  const { t } = useLanguage();
  const prog = getRankProgress(elo);
  const visual = TIER_VISUALS[prog.tier];
  const nextLabel = prog.nextTier ? t(TIER_KEYS[prog.nextTier]) : '';

  return (
    <div className="space-y-1">
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-inset)]">
        <div
          className="h-full rounded-full transition-transform duration-700 ease-out"
          style={{
            width: '100%',
            backgroundColor: visual.barColor,
            transform: `scaleX(${Math.max(0.03, prog.percent / 100)})`,
            transformOrigin: 'left center',
          }}
        />
      </div>
      {showDetails && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)] tabular-nums">
          <span>
            {prog.nextTier
              ? t('eloToNextTier', { pts: prog.toNext, tier: nextLabel })
              : t('eloMaxTier')}
          </span>
          <span className="font-mono font-semibold">{prog.percent}%</span>
        </div>
      )}
    </div>
  );
}

export function PlayerProfileAvatar({
  displayName,
  photoURL,
  avatarId,
  sizeClass = 'h-10 w-10 text-base',
}: {
  displayName: string;
  photoURL?: string;
  avatarId?: PlayerProfile['avatarId'];
  sizeClass?: string;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [photoURL]);

  const glyph = avatarId ? getAvatarGlyph(avatarId) : '';
  if (glyph) {
    return (
      <span
        className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--accent)] font-bold text-[var(--accent-fg)]`}
        aria-hidden="true"
      >
        {glyph}
      </span>
    );
  }
  if (photoURL && !imgError) {
    return (
      <img
        src={photoURL}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-[var(--border-strong)] object-cover`}
      />
    );
  }
  return (
    <span
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--accent)] font-bold text-[var(--accent-fg)]`}
    >
      {(displayName || 'P').slice(0, 1).toUpperCase()}
    </span>
  );
}

export function PlayerProfileStrip({
  profile,
  onOpenAccount,
}: {
  profile: PlayerProfile;
  onOpenAccount: () => void;
}) {
  const { t } = useLanguage();
  const badges = getUnlockedBadges(profile).slice(0, 3);
  const stakes = getProjectedEloGainLoss(profile.elo, profile.elo, profile.gamesPlayed);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <PlayerProfileAvatar
          displayName={profile.displayName}
          photoURL={profile.photoURL}
          avatarId={profile.avatarId}
          sizeClass="h-12 w-12 text-lg"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate font-display text-base font-bold text-[var(--ink-main)]">
              {profile.displayName}
            </span>
            <TierTag tier={profile.rankTier} compact />
            {profile.currentStreak >= 2 && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                <Flame className="h-3 w-3" aria-hidden="true" />
                {t('profileStreakTag', { n: profile.currentStreak })}
              </span>
            )}
          </div>
          <div className="max-w-xs">
            <RankProgressBar elo={profile.elo} showDetails />
          </div>
          {badges.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {badges.map((b) => (
                <AchievementBadgeChip key={b.id} badge={b} compact />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="grid grid-cols-3 gap-3 border-l border-[var(--border)] pl-4 text-right tabular-nums">
          <div>
            <div className="text-[10px] font-semibold text-[var(--ink-muted)]">ELO</div>
            <div className="font-mono text-lg font-bold leading-tight text-[var(--accent)]">
              {profile.elo}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold text-[var(--ink-muted)]">
              {t('accStatWinRate')}
            </div>
            <div className="font-mono text-lg font-bold leading-tight text-[var(--ink-main)]">
              {formatWinRate(profile.wins, profile.gamesPlayed)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold text-[var(--ink-muted)]">
              {t('eloStakesLabel')}
            </div>
            <div className="font-mono text-sm font-bold leading-tight">
              <span className="text-[var(--ok)]">{formatEloDelta(stakes.winDelta)}</span>
              <span className="mx-1 text-[var(--ink-muted)]">/</span>
              <span className="text-[var(--err)]">{formatEloDelta(stakes.lossDelta)}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAccount}
          className="inline-flex min-h-[38px] shrink-0 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3.5 text-xs font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-page)]"
        >
          {t('profileTitleBtn')}
        </button>
      </div>
    </div>
  );
}
