import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInitialRoomDoc,
  computeRoomEloData,
  firestoreDocToChatEntry,
  firestoreDocToRoomState,
  generateRoomCode,
  isFirestorePermissionDenied,
  normalizeRoomCode,
  sortRoomsByUpdatedDesc,
  START_FEN,
} from './pvpFirestore';

test('normalizeRoomCode and generateRoomCode produce clean uppercase room IDs', () => {
  assert.equal(normalizeRoomCode(' ab-12_cd '), 'AB12CD');
  assert.equal(normalizeRoomCode('abcdefghijklmnop'), 'ABCDEFGHIJKL');
  const code = generateRoomCode(6);
  assert.match(code, /^[A-Z0-9]{6}$/);
});

test('buildInitialRoomDoc creates a valid waiting room document for either seat', () => {
  const docW = buildInitialRoomDoc({
    id: 'K7M4P2',
    name: '  Duel Malam  ',
    hostUid: 'uid_host',
    playerName: 'Andi',
    seat: 'w',
    elo: 1350,
    rated: true,
    timeControl: 'blitz',
  });
  assert.equal(docW.id, 'K7M4P2');
  assert.equal(docW.name, 'Duel Malam');
  assert.equal(docW.status, 'waiting');
  assert.equal(docW.fen, START_FEN);
  assert.equal(docW.whiteUid, 'uid_host');
  assert.equal(docW.whiteElo, 1350);
  assert.equal(docW.whiteRankTier, 'Menengah');
  assert.equal(docW.blackUid, '');
  assert.equal(docW.winner, '');
  assert.equal(docW.hasEloSummary, false);
});

test('firestoreDocToRoomState maps flattened Firestore doc back to PublicRoomState', () => {
  const room = firestoreDocToRoomState('AB23CD', {
    id: 'AB23CD',
    name: 'Meja Klub',
    status: 'playing',
    rated: true,
    timeControl: 'rapid',
    gameNumber: 2,
    fen: START_FEN,
    pgn: '1. e4 e5',
    turn: 'w',
    history: ['e4', 'e5'],
    lastMoveFrom: 'e7',
    lastMoveTo: 'e5',
    inCheck: false,
    winner: '',
    resultText: '',
    whiteUid: 'u1',
    whiteName: 'Putih',
    whiteElo: 1200,
    whiteRankTier: 'Menengah',
    blackUid: 'u2',
    blackName: 'Hitam',
    blackElo: 1400,
    blackRankTier: 'Menengah',
    hasEloSummary: false,
    spectatorCount: 0,
    createdAt: 1000,
    updatedAt: 2000,
  });

  assert.equal(room.id, 'AB23CD');
  assert.equal(room.status, 'playing');
  assert.equal(room.gameNumber, 2);
  assert.deepEqual(room.lastMove, { from: 'e7', to: 'e5' });
  assert.equal(room.players.w?.name, 'Putih');
  assert.equal(room.players.b?.elo, 1400);
  assert.equal(room.winner, null);
  assert.equal(room.eloSummary, null);
});

test('computeRoomEloData calculates rated deltas and zeroes casual games', () => {
  const rated = computeRoomEloData(true, 1200, 1200, 'w');
  assert.equal(rated.hasEloSummary, true);
  assert.equal(rated.whiteEloDelta, 16);
  assert.equal(rated.blackEloDelta, -16);
  assert.equal(rated.whiteEloAfter, 1216);
  assert.equal(rated.blackEloAfter, 1184);

  const casual = computeRoomEloData(false, 1200, 1200, 'w');
  assert.equal(casual.hasEloSummary, false);
  assert.equal(casual.whiteEloDelta, 0);
  assert.equal(casual.blackEloDelta, 0);
});

test('sortRoomsByUpdatedDesc orders newest updated rooms first', () => {
  const base = firestoreDocToRoomState('ROOM01', { updatedAt: 100 });
  const newer = firestoreDocToRoomState('ROOM02', { updatedAt: 500 });
  const mid = firestoreDocToRoomState('ROOM03', { updatedAt: 300 });
  const sorted = sortRoomsByUpdatedDesc([base, newer, mid]);
  assert.deepEqual(
    sorted.map((r) => r.id),
    ['ROOM02', 'ROOM03', 'ROOM01']
  );
});

test('firestoreDocToChatEntry and isFirestorePermissionDenied handle edge cases safely', () => {
  const entry = firestoreDocToChatEntry('m1', {
    id: 'm1',
    senderName: 'Budi',
    seat: 'b',
    text: 'Selamat bertanding!',
    createdAt: 9999,
  });
  assert.equal(entry.seat, 'b');
  assert.equal(entry.timestamp, 9999);
  assert.equal(isFirestorePermissionDenied({ code: 'permission-denied' }), true);
  assert.equal(isFirestorePermissionDenied(new Error('Missing or insufficient permissions')), true);
  assert.equal(isFirestorePermissionDenied(new Error('network error')), false);
});
