import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEloChange,
  clampElo,
  expectedScore,
  formatEloDelta,
  formatWinRate,
  getEloWinLossMultipliers,
  getProjectedEloGainLoss,
  getRankProgress,
  getRankTier,
  INITIAL_ELO,
  MAX_ELO_DELTA,
} from './elo';

test('expectedScore is symmetric and 0.5 for equal ratings', () => {
  assert.equal(expectedScore(1200, 1200), 0.5);
  const a = expectedScore(1400, 1200);
  const b = expectedScore(1200, 1400);
  assert.ok(Math.abs(a + b - 1) < 1e-9);
  assert.ok(a > b);
});

test('calculateEloChange computes expected gains, losses, and draws', () => {
  const win = calculateEloChange({
    whiteElo: 1200,
    blackElo: 1200,
    outcome: 'w',
    whiteGames: 0,
    blackGames: 0,
  });
  assert.equal(win.whiteDelta, 16);
  assert.equal(win.blackDelta, -16);
  assert.equal(win.whiteNew, 1216);
  assert.equal(win.blackNew, 1184);

  const upset = calculateEloChange({
    whiteElo: 1000,
    blackElo: 1400,
    outcome: 'w',
    whiteGames: 5,
    blackGames: 5,
  });
  assert.ok(upset.whiteDelta > 25);
  assert.ok(upset.blackDelta < -25);

  const draw = calculateEloChange({
    whiteElo: 1200,
    blackElo: 1200,
    outcome: 'd',
  });
  assert.equal(draw.whiteDelta, 0);
  assert.equal(draw.blackDelta, 0);
});

test('higher ELO gives smaller gains and larger losses within Firestore bounds', () => {
  const lowMult = getEloWinLossMultipliers(900);
  const midMult = getEloWinLossMultipliers(1200);
  const highMult = getEloWinLossMultipliers(1800);
  const masterMult = getEloWinLossMultipliers(2300);

  assert.ok(lowMult.winScale > midMult.winScale);
  assert.ok(midMult.winScale > highMult.winScale);
  assert.ok(highMult.winScale > masterMult.winScale);

  assert.ok(lowMult.lossScale < midMult.lossScale);
  assert.ok(midMult.lossScale < highMult.lossScale);
  assert.ok(highMult.lossScale < masterMult.lossScale);

  const p1200 = getProjectedEloGainLoss(1200, 1200, 0);
  const p1800 = getProjectedEloGainLoss(1800, 1800, 0);
  const p2200 = getProjectedEloGainLoss(2200, 2200, 0);

  assert.ok(p1200.winDelta > p1800.winDelta);
  assert.ok(p1800.winDelta > p2200.winDelta);
  assert.ok(Math.abs(p1200.lossDelta) < Math.abs(p1800.lossDelta));
  assert.ok(Math.abs(p1800.lossDelta) < Math.abs(p2200.lossDelta));

  // Strictly inside Firestore rules [-40, 40]
  assert.ok(p2200.winDelta <= MAX_ELO_DELTA && p2200.lossDelta >= -MAX_ELO_DELTA);
  const extreme = calculateEloChange({
    whiteElo: 2500,
    blackElo: 1200,
    outcome: 'b',
    whiteGames: 0,
    blackGames: 0,
  });
  assert.ok(extreme.whiteDelta >= -MAX_ELO_DELTA && extreme.blackDelta <= MAX_ELO_DELTA);
});

test('getRankProgress reports tier thresholds and completion accurately', () => {
  const beginner = getRankProgress(500);
  assert.equal(beginner.tier, 'Pemula');
  assert.equal(beginner.nextTier, 'Amatir');
  assert.equal(beginner.percent, 50);
  assert.equal(beginner.toNext, 400);

  const mid = getRankProgress(1350);
  assert.equal(mid.tier, 'Menengah');
  assert.equal(mid.nextTier, 'Mahir');
  assert.equal(mid.percent, 50);
  assert.equal(mid.toNext, 150);

  const master = getRankProgress(2400);
  assert.equal(master.tier, 'Master Klub');
  assert.equal(master.nextTier, null);
  assert.equal(master.percent, 100);
  assert.equal(master.toNext, 0);
});

test('clampElo, rank tiers, and formatters handle edge cases', () => {
  assert.equal(clampElo(NaN), INITIAL_ELO);
  assert.equal(clampElo(50), 100);
  assert.equal(clampElo(9999), 3500);
  assert.equal(getRankTier(850), 'Pemula');
  assert.equal(getRankTier(1200), 'Menengah');
  assert.equal(getRankTier(1950), 'Kandidat Master');
  assert.equal(getRankTier(2200), 'Master Klub');
  assert.equal(formatEloDelta(16), '+16');
  assert.equal(formatEloDelta(-12), '-12');
  assert.equal(formatWinRate(3, 6), '50%');
  assert.equal(formatWinRate(0, 0), '0%');
});

