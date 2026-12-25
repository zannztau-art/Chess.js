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
  assert.match(mate.room.resultText, /SKAKMAT/);
});

test('PvpLobbyManager supports reconnection via playerToken, resign, and rematch swap', () => {
  const manager = new PvpLobbyManager();
  const host = manager.createRoom({ playerName: 'Host', preferredColor: 'w' });
  const guest = manager.joinRoom({ roomId: host.room.id, playerName: 'Guest' });
  assert.equal(guest.ok, true);
  if (!guest.ok) return;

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

  const rematch = manager.rematch({ roomId: host.room.id, playerToken: guest.playerToken });
  assert.equal(rematch.ok, true);
  if (!rematch.ok) return;
  assert.equal(rematch.room.status, 'playing');
  // Seats swapped on rematch
  assert.equal(rematch.room.players.w?.name, 'Guest');
  assert.equal(rematch.room.players.b?.name, 'Host');
});
