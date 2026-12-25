export const INITIAL_ELO = 1200;
export const MIN_ELO = 100;
export const MAX_ELO = 3500;
export const MAX_ELO_DELTA = 40;
export const K_FACTOR_PROVISIONAL = 32;
export const K_FACTOR_STANDARD = 20;

export type RankTier =
  | 'Pemula'
  | 'Amatir'
  | 'Menengah'
  | 'Mahir'
  | 'Kandidat Master'
  | 'Master Klub';

export interface RankTierThreshold {
  tier: RankTier;
  floor: number;
  ceiling: number | null;
}

export const RANK_TIER_THRESHOLDS: RankTierThreshold[] = [
  { tier: 'Pemula', floor: MIN_ELO, ceiling: 900 },
  { tier: 'Amatir', floor: 900, ceiling: 1200 },
  { tier: 'Menengah', floor: 1200, ceiling: 1500 },
  { tier: 'Mahir', floor: 1500, ceiling: 1800 },
  { tier: 'Kandidat Master', floor: 1800, ceiling: 2100 },
  { tier: 'Master Klub', floor: 2100, ceiling: null },
];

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

export interface EloMultipliers {
  winScale: number;
  lossScale: number;
}

export interface RankProgressInfo {
  tier: RankTier;
  nextTier: RankTier | null;
  floor: number;
  ceiling: number | null;
  percent: number;
  toNext: number;
}

export interface ProjectedEloPreview {
  winDelta: number;
  lossDelta: number;
  drawDelta: number;
  winScale: number;
  lossScale: number;
}

export function clampElo(value: number): number {
  if (!Number.isFinite(value)) return INITIAL_ELO;
  return Math.max(MIN_ELO, Math.min(MAX_ELO, Math.round(value)));
}

export function clampEloDelta(delta: number): number {
  if (!Number.isFinite(delta)) return 0;
  return Math.max(-MAX_ELO_DELTA, Math.min(MAX_ELO_DELTA, Math.round(delta)));
}

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function getKFactor(gamesPlayed: number): number {
  return gamesPlayed < 30 ? K_FACTOR_PROVISIONAL : K_FACTOR_STANDARD;
}

/**
 * Asymmetric rating pressure:
 * - At 1200 ELO: winScale = 1.00, lossScale = 1.00 (balanced baseline)
 * - Above 1200 ELO: gains shrink smoothly down to 0.35x while losses steepen up to 1.65x
 * - Below 1200 ELO: gains are slightly boosted up to 1.20x while losses soften down to 0.75x
 */
export function getEloWinLossMultipliers(elo: number): EloMultipliers {
  const clamped = clampElo(elo);
  const offset = clamped - INITIAL_ELO;
  if (offset >= 0) {
    const t = Math.min(1, offset / 1200);
    return {
      winScale: Number((1 - 0.65 * t).toFixed(3)),
      lossScale: Number((1 + 0.65 * t).toFixed(3)),
    };
  }
  const t = Math.min(1, Math.abs(offset) / 600);
  return {
    winScale: Number((1 + 0.2 * t).toFixed(3)),
    lossScale: Number((1 - 0.25 * t).toFixed(3)),
  };
}

function applyAsymmetricDelta(rawDelta: number, elo: number): number {
  if (rawDelta === 0) return 0;
  const { winScale, lossScale } = getEloWinLossMultipliers(elo);
  const scaled = rawDelta > 0 ? rawDelta * winScale : rawDelta * lossScale;
  return clampEloDelta(scaled);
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

  const wRaw = kW * (wActual - wExp);
  const bRaw = kB * (bActual - bExp);

  const whiteDelta = applyAsymmetricDelta(wRaw, wElo);
  const blackDelta = applyAsymmetricDelta(bRaw, bElo);

  const whiteNew = clampElo(wElo + whiteDelta);
  const blackNew = clampElo(bElo + blackDelta);

  return {
    whiteNew,
    blackNew,
    whiteDelta: whiteNew - wElo,
    blackDelta: blackNew - bElo,
  };
}

export function getProjectedEloGainLoss(
  playerElo: number,
  opponentElo = playerElo,
  gamesPlayed = 0
): ProjectedEloPreview {
  const pElo = clampElo(playerElo);
  const oElo = clampElo(opponentElo);
  const win = calculateEloChange({
    whiteElo: pElo,
    blackElo: oElo,
    outcome: 'w',
    whiteGames: gamesPlayed,
    blackGames: gamesPlayed,
  });
  const loss = calculateEloChange({
    whiteElo: pElo,
    blackElo: oElo,
    outcome: 'b',
    whiteGames: gamesPlayed,
    blackGames: gamesPlayed,
  });
  const draw = calculateEloChange({
    whiteElo: pElo,
    blackElo: oElo,
    outcome: 'd',
    whiteGames: gamesPlayed,
    blackGames: gamesPlayed,
  });
  const mult = getEloWinLossMultipliers(pElo);
  return {
    winDelta: win.whiteDelta,
    lossDelta: loss.whiteDelta,
    drawDelta: draw.whiteDelta,
    winScale: mult.winScale,
    lossScale: mult.lossScale,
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

export function getRankProgress(elo: number): RankProgressInfo {
  const safe = clampElo(elo);
  let idx = 0;
  for (let i = 0; i < RANK_TIER_THRESHOLDS.length; i++) {
    const t = RANK_TIER_THRESHOLDS[i];
    if (t.ceiling === null || safe < t.ceiling) {
      idx = i;
      break;
    }
  }
  const current = RANK_TIER_THRESHOLDS[idx];
  const next = RANK_TIER_THRESHOLDS[idx + 1] ?? null;
  if (current.ceiling === null || !next) {
    return {
      tier: current.tier,
      nextTier: null,
      floor: current.floor,
      ceiling: null,
      percent: 100,
      toNext: 0,
    };
  }
  const span = Math.max(1, current.ceiling - current.floor);
  const progress = Math.max(0, Math.min(1, (safe - current.floor) / span));
  return {
    tier: current.tier,
    nextTier: next.tier,
    floor: current.floor,
    ceiling: current.ceiling,
    percent: Math.round(progress * 100),
    toNext: Math.max(0, current.ceiling - safe),
  };
}

export function formatEloDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  return String(delta);
}

export function formatWinRate(wins: number, gamesPlayed: number): string {
  if (gamesPlayed <= 0) return '0%';
  return `${Math.round((wins / gamesPlayed) * 100)}%`;
}

