import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEloChange,
  clampElo,
  expectedScore,
  formatEloDelta,
  formatWinRate,
  getRankTier,
  INITIAL_ELO,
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
