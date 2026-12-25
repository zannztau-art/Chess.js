import type { RankTier } from './elo';

export type BadgeId =
  | 'first_win'
  | 'streak_3'
  | 'streak_5'
  | 'veteran_10'
  | 'tactician_50'
  | 'elo_1500'
  | 'elo_1800'
  | 'elo_2100';

export interface BadgeStatsInput {
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  currentStreak?: number;
  bestStreak?: number;
}

export interface PlayerBadgeStatus {
  id: BadgeId;
  unlocked: boolean;
  current: number;
  target: number;
  icon: 'trophy' | 'flame' | 'zap' | 'shield' | 'award' | 'star' | 'crown' | 'swords';
  tone: 'emerald' | 'amber' | 'crimson' | 'slate' | 'blue';
}

export interface TierVisualStyle {
  badgeGlyph: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  barColor: string;
}

export const TIER_VISUALS: Record<RankTier, TierVisualStyle> = {
  Pemula: {
    badgeGlyph: '♟',
    textClass: 'text-stone-700 dark:text-stone-300',
    bgClass: 'bg-stone-200/70 dark:bg-stone-800/70',
    borderClass: 'border-stone-400/60 dark:border-stone-600/60',
    barColor: '#78716c',
  },
  Amatir: {
    badgeGlyph: '♞',
    textClass: 'text-emerald-800 dark:text-emerald-300',
    bgClass: 'bg-emerald-100/80 dark:bg-emerald-950/60',
    borderClass: 'border-emerald-600/40 dark:border-emerald-500/40',
    barColor: '#059669',
  },
  Menengah: {
    badgeGlyph: '♝',
    textClass: 'text-sky-800 dark:text-sky-300',
    bgClass: 'bg-sky-100/80 dark:bg-sky-950/60',
    borderClass: 'border-sky-600/40 dark:border-sky-500/40',
    barColor: '#0284c7',
  },
  Mahir: {
    badgeGlyph: '♜',
    textClass: 'text-amber-800 dark:text-amber-300',
    bgClass: 'bg-amber-100/80 dark:bg-amber-950/60',
    borderClass: 'border-amber-600/45 dark:border-amber-500/45',
    barColor: '#b45309',
  },
  'Kandidat Master': {
    badgeGlyph: '♛',
    textClass: 'text-rose-800 dark:text-rose-300',
    bgClass: 'bg-rose-100/80 dark:bg-rose-950/60',
    borderClass: 'border-rose-700/45 dark:border-rose-500/45',
    barColor: '#9f1239',
  },
  'Master Klub': {
    badgeGlyph: '♚',
    textClass: 'text-yellow-900 dark:text-yellow-200',
    bgClass: 'bg-yellow-200/80 dark:bg-yellow-900/50',
    borderClass: 'border-yellow-700/50 dark:border-yellow-500/55',
    barColor: '#a16207',
  },
};

export function getPlayerBadges(stats: BadgeStatsInput): PlayerBadgeStatus[] {
  const bestPeak = Math.max(stats.elo, stats.peakElo);
  const bestStreak = Math.max(stats.currentStreak ?? 0, stats.bestStreak ?? 0);

  return [
    {
      id: 'first_win',
      unlocked: stats.wins >= 1,
      current: Math.min(1, Math.max(0, stats.wins)),
      target: 1,
      icon: 'trophy',
      tone: 'emerald',
    },
    {
      id: 'streak_3',
      unlocked: bestStreak >= 3,
      current: Math.min(3, Math.max(0, bestStreak)),
      target: 3,
      icon: 'flame',
      tone: 'amber',
    },
    {
      id: 'streak_5',
      unlocked: bestStreak >= 5,
      current: Math.min(5, Math.max(0, bestStreak)),
      target: 5,
      icon: 'zap',
      tone: 'crimson',
    },
    {
      id: 'veteran_10',
      unlocked: stats.gamesPlayed >= 10,
      current: Math.min(10, Math.max(0, stats.gamesPlayed)),
      target: 10,
      icon: 'swords',
      tone: 'blue',
    },
    {
      id: 'tactician_50',
      unlocked: stats.gamesPlayed >= 50,
      current: Math.min(50, Math.max(0, stats.gamesPlayed)),
      target: 50,
      icon: 'shield',
      tone: 'slate',
    },
    {
      id: 'elo_1500',
      unlocked: bestPeak >= 1500,
      current: Math.min(1500, Math.max(0, bestPeak)),
      target: 1500,
      icon: 'award',
      tone: 'amber',
    },
    {
      id: 'elo_1800',
      unlocked: bestPeak >= 1800,
      current: Math.min(1800, Math.max(0, bestPeak)),
      target: 1800,
      icon: 'star',
      tone: 'crimson',
    },
    {
      id: 'elo_2100',
      unlocked: bestPeak >= 2100,
      current: Math.min(2100, Math.max(0, bestPeak)),
      target: 2100,
      icon: 'crown',
      tone: 'amber',
    },
  ];
}

export function getUnlockedBadges(stats: BadgeStatsInput): PlayerBadgeStatus[] {
  return getPlayerBadges(stats).filter((b) => b.unlocked);
}

/**
 * Returns the highest-prestige unlocked achievement badge for compact display next to player names.
 */
export function getFeaturedBadge(stats: BadgeStatsInput): PlayerBadgeStatus | null {
  const priority: BadgeId[] = [
    'elo_2100',
    'elo_1800',
    'elo_1500',
    'streak_5',
    'tactician_50',
    'streak_3',
    'veteran_10',
    'first_win',
  ];
  const badges = getPlayerBadges(stats);
  for (const id of priority) {
    const found = badges.find((b) => b.id === id && b.unlocked);
    if (found) return found;
  }
  return null;
}

export function getBadgeToneClasses(tone: PlayerBadgeStatus['tone']): string {
  switch (tone) {
    case 'emerald':
      return 'border-emerald-700/35 bg-emerald-100/80 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200';
    case 'amber':
      return 'border-amber-700/35 bg-amber-100/80 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200';
    case 'crimson':
      return 'border-rose-700/35 bg-rose-100/80 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-200';
    case 'blue':
      return 'border-sky-700/35 bg-sky-100/80 text-sky-900 dark:border-sky-500/40 dark:bg-sky-950/60 dark:text-sky-200';
    case 'slate':
    default:
      return 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--ink-main)]';
  }
}
