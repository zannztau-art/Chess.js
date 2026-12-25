import test from 'node:test';
import assert from 'node:assert/strict';
import { PvpLobbyManager } from './pvpLobbyLogic';

test('PvpLobbyManager creates a room, allows opponent join, and starts playing', () => {
  const manager = new PvpLobbyManager();
  const created = manager.createRoom({
    name: 'Meja Uji',
    playerName: 'Andi',
    preferredColor: 'w',
  });
  assert.equal(created.seat, 'w');
  assert.equal(created.room.status, 'waiting');
  assert.equal(created.room.name, 'Meja Uji');

  const joined = manager.joinRoom({
    roomId: created.room.id,
    playerName: 'Budi',
  });
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  assert.equal(joined.seat, 'b');
  assert.equal(joined.room.status, 'playing');

  // Spectator joins when both seats are occupied
  const spec = manager.joinRoom({
    roomId: created.room.id,
    playerName: 'Cici',
  });
  assert.equal(spec.ok, true);
  if (!spec.ok) return;
  assert.equal(spec.seat, 'spectator');
  assert.equal(spec.room.spectatorCount, 1);
});

test('PvpLobbyManager enforces turn order, legal moves, and checkmate', () => {
  const manager = new PvpLobbyManager();
  const host = manager.createRoom({ playerName: 'Putih', preferredColor: 'w' });
  const guest = manager.joinRoom({ roomId: host.room.id, playerName: 'Hitam' });
  assert.equal(guest.ok, true);
  if (!guest.ok) return;

  // Black cannot move first
  const wrongTurn = manager.applyMove({
    roomId: host.room.id,
    playerToken: guest.playerToken,
    from: 'e7',
    to: 'e5',
  });
  assert.equal(wrongTurn.ok, false);

  // Fool's Mate sequence
  assert.equal(manager.applyMove({ roomId: host.room.id, playerToken: host.playerToken, from: 'f2', to: 'f3' }).ok, true);
  assert.equal(manager.applyMove({ roomId: host.room.id, playerToken: guest.playerToken, from: 'e7', to: 'e5' }).ok, true);
  assert.equal(manager.applyMove({ roomId: host.room.id, playerToken: host.playerToken, from: 'g2', to: 'g4' }).ok, true);
  const mate = manager.applyMove({ roomId: host.room.id, playerToken: guest.playerToken, from: 'd8', to: 'h4' });
  assert.equal(mate.ok, true);
  if (!mate.ok) return;
  assert.equal(mate.room.status, 'finished');
  assert.equal(mate.room.winner, 'b');
  assert.match(mate.room.resultText, /SKAKMAT/);
  assert.ok(mate.room.eloSummary);
  assert.equal(mate.room.eloSummary.whiteDelta, -16);
  assert.equal(mate.room.eloSummary.blackDelta, 16);
});

test('PvpLobbyManager supports reconnection via playerToken, resign, and rematch swap', () => {
  const manager = new PvpLobbyManager();
  const host = manager.createRoom({
    playerName: 'Host',
    preferredColor: 'w',
    rated: true,
    timeControl: 'blitz',
    uid: 'uid_host',
    elo: 1400,
  });
  const guest = manager.joinRoom({
    roomId: host.room.id,
    playerName: 'Guest',
    uid: 'uid_guest',
    elo: 1200,
  });
  assert.equal(guest.ok, true);
  if (!guest.ok) return;
  assert.equal(guest.room.timeControl, 'blitz');
  assert.equal(guest.room.players.w?.rankTier, 'Menengah');
  assert.equal(guest.room.gameNumber, 1);

  const afterDisc = manager.markDisconnected(host.room.id, 'w', host.playerToken);
  assert.equal(afterDisc?.players.w?.connected, false);

  const reconnected = manager.joinRoom({
    roomId: host.room.id,
    playerName: 'Host',
    playerToken: host.playerToken,
  });
  assert.equal(reconnected.ok, true);
  if (!reconnected.ok) return;
  assert.equal(reconnected.seat, 'w');
  assert.equal(reconnected.room.players.w?.connected, true);

  const resigned = manager.resign({ roomId: host.room.id, playerToken: host.playerToken });
  assert.equal(resigned.ok, true);
  if (!resigned.ok) return;
  assert.equal(resigned.room.status, 'finished');
  assert.equal(resigned.room.winner, 'b');
  assert.ok(resigned.room.eloSummary);
  assert.ok(resigned.room.eloSummary.blackDelta > resigned.room.eloSummary.whiteDelta);

  const rematch = manager.rematch({ roomId: host.room.id, playerToken: guest.playerToken });
  assert.equal(rematch.ok, true);
  if (!rematch.ok) return;
  assert.equal(rematch.room.status, 'playing');
  assert.equal(rematch.room.gameNumber, 2);
  // Seats swapped on rematch and carry forward updated ELO
  assert.equal(rematch.room.players.w?.name, 'Guest');
  assert.equal(rematch.room.players.b?.name, 'Host');
  assert.equal(rematch.room.players.w?.elo, resigned.room.eloSummary.blackAfter);
  assert.equal(rematch.room.players.b?.elo, resigned.room.eloSummary.whiteAfter);
});

test('PvpLobbyManager omits ELO summary for casual unrated rooms', () => {
  const manager = new PvpLobbyManager();
  const host = manager.createRoom({
    playerName: 'Santai 1',
    preferredColor: 'w',
    rated: false,
    timeControl: 'unlimited',
  });
  const guest = manager.joinRoom({ roomId: host.room.id, playerName: 'Santai 2' });
  assert.equal(guest.ok, true);
  if (!guest.ok) return;

  const resigned = manager.resign({ roomId: host.room.id, playerToken: host.playerToken });
  assert.equal(resigned.ok, true);
  if (!resigned.ok) return;
  assert.equal(resigned.room.rated, false);
  assert.equal(resigned.room.timeControl, 'unlimited');
  assert.equal(resigned.room.eloSummary, null);
});
