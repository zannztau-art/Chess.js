export const INITIAL_ELO = 1200;
export const MIN_ELO = 100;
export const MAX_ELO = 3500;
export const K_FACTOR_PROVISIONAL = 32;
export const K_FACTOR_STANDARD = 20;

export type RankTier =
  | 'Pemula'
  | 'Amatir'
  | 'Menengah'
  | 'Mahir'
  | 'Kandidat Master'
  | 'Master Klub';

export type TimeControl = 'bullet' | 'blitz' | 'rapid' | 'classic' | 'unlimited';

export const TIME_CONTROL_LABELS: Record<TimeControl, string> = {
  bullet: 'Bullet (1+0)',
  blitz: 'Blitz (3+2)',
  rapid: 'Rapid (10+0)',
  classic: 'Klasik (30+0)',
  unlimited: 'Tanpa Batas',
};

export interface EloCalculationResult {
  whiteNew: number;
  blackNew: number;
  whiteDelta: number;
  blackDelta: number;
}

export function clampElo(value: number): number {
  if (!Number.isFinite(value)) return INITIAL_ELO;
  return Math.max(MIN_ELO, Math.min(MAX_ELO, Math.round(value)));
}

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function getKFactor(gamesPlayed: number): number {
  return gamesPlayed < 30 ? K_FACTOR_PROVISIONAL : K_FACTOR_STANDARD;
}

export function calculateEloChange(params: {
  whiteElo: number;
  blackElo: number;
  outcome: 'w' | 'b' | 'd';
  whiteGames?: number;
  blackGames?: number;
}): EloCalculationResult {
  const wElo = clampElo(params.whiteElo);
  const bElo = clampElo(params.blackElo);
  const wExp = expectedScore(wElo, bElo);
  const bExp = 1 - wExp;
  const wActual = params.outcome === 'w' ? 1 : params.outcome === 'd' ? 0.5 : 0;
  const bActual = 1 - wActual;
  const kW = getKFactor(params.whiteGames ?? 0);
  const kB = getKFactor(params.blackGames ?? 0);

  const whiteNew = clampElo(wElo + kW * (wActual - wExp));
  const blackNew = clampElo(bElo + kB * (bActual - bExp));

  return {
    whiteNew,
    blackNew,
    whiteDelta: whiteNew - wElo,
    blackDelta: blackNew - bElo,
  };
}

export function getRankTier(elo: number): RankTier {
  if (elo < 900) return 'Pemula';
  if (elo < 1200) return 'Amatir';
  if (elo < 1500) return 'Menengah';
  if (elo < 1800) return 'Mahir';
  if (elo < 2100) return 'Kandidat Master';
  return 'Master Klub';
}

export function formatEloDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  return String(delta);
}

export function formatWinRate(wins: number, gamesPlayed: number): string {
  if (gamesPlayed <= 0) return '0%';
  return `${Math.round((wins / gamesPlayed) * 100)}%`;
}
