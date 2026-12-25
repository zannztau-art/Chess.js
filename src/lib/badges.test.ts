import test from 'node:test';
import assert from 'node:assert/strict';
import { getFeaturedBadge, getPlayerBadges, getUnlockedBadges } from './badges';

test('getPlayerBadges unlocks badges strictly from real player stats', () => {
  const rookie = getPlayerBadges({
    elo: 1200,
    peakElo: 1200,
    gamesPlayed: 0,
    wins: 0,
    bestStreak: 0,
  });
  assert.equal(rookie.every((b) => !b.unlocked), true);
  assert.equal(
    getFeaturedBadge({ elo: 1200, peakElo: 1200, gamesPlayed: 0, wins: 0 }),
    null
  );

  const rising = getUnlockedBadges({
    elo: 1520,
    peakElo: 1540,
    gamesPlayed: 12,
    wins: 8,
    bestStreak: 4,
  }).map((b) => b.id);

  assert.deepEqual(rising, ['first_win', 'streak_3', 'veteran_10', 'elo_1500']);
  assert.equal(
    getFeaturedBadge({
      elo: 1520,
      peakElo: 1540,
      gamesPlayed: 12,
      wins: 8,
      bestStreak: 4,
    })?.id,
    'elo_1500'
  );
});

test('getFeaturedBadge prioritizes highest ELO tier mastery badge', () => {
  const master = getFeaturedBadge({
    elo: 2150,
    peakElo: 2180,
    gamesPlayed: 60,
    wins: 45,
    bestStreak: 7,
  });
  assert.equal(master?.id, 'elo_2100');
});
