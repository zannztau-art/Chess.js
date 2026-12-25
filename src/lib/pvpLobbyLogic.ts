import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import crypto from 'node:crypto';

export type SeatRole = 'w' | 'b' | 'spectator';
export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface PlayerSeat {
  name: string;
  connected: boolean;
  token: string;
}

export interface RoomChatEntry {
  id: string;
  senderName: string;
  seat: SeatRole;
  text: string;
  timestamp: number;
}

export interface PublicPlayerInfo {
  name: string;
  connected: boolean;
}

export interface PublicRoomState {
  id: string;
  name: string;
  status: RoomStatus;
  fen: string;
  pgn: string;
  turn: Color;
  history: string[];
  lastMove: { from: Square; to: Square } | null;
  inCheck: boolean;
  resultText: string;
  players: {
    w: PublicPlayerInfo | null;
    b: PublicPlayerInfo | null;
  };
  spectatorCount: number;
  createdAt: number;
  updatedAt: number;
}

interface InternalRoom {
  id: string;
  name: string;
  game: Chess;
  status: RoomStatus;
  lastMove: { from: Square; to: Square } | null;
  resultText: string;
  players: {
    w: PlayerSeat | null;
    b: PlayerSeat | null;
  };
  spectatorCount: number;
  chat: RoomChatEntry[];
  createdAt: number;
  updatedAt: number;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 30 * 60 * 1000;

export function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
  return cleaned || fallback;
}

export function normalizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function generateRoomId(existing: Set<string>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_CHARS[crypto.randomInt(ROOM_CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function generateToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

export class PvpLobbyManager {
  private rooms = new Map<string, InternalRoom>();

  private toPublic(room: InternalRoom): PublicRoomState {
    return {
      id: room.id,
      name: room.name,
      status: room.status,
      fen: room.game.fen(),
      pgn: room.game.pgn() || '*',
      turn: room.game.turn(),
      history: room.game.history(),
      lastMove: room.lastMove,
      inCheck: room.game.inCheck(),
      resultText: room.resultText,
      players: {
        w: room.players.w
          ? { name: room.players.w.name, connected: room.players.w.connected }
          : null,
        b: room.players.b
          ? { name: room.players.b.name, connected: room.players.b.connected }
          : null,
      },
      spectatorCount: room.spectatorCount,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  public pruneExpired(now = Date.now()): void {
    for (const [id, room] of this.rooms.entries()) {
      const anyConnected =
        Boolean(room.players.w?.connected) ||
        Boolean(room.players.b?.connected) ||
        room.spectatorCount > 0;
      if (!anyConnected && now - room.updatedAt > ROOM_TTL_MS) {
        this.rooms.delete(id);
      }
    }
  }

  public listRooms(): PublicRoomState[] {
    this.pruneExpired();
    return Array.from(this.rooms.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((room) => this.toPublic(room));
  }

  public getRoomState(roomId: string): PublicRoomState | null {
    const room = this.rooms.get(normalizeRoomId(roomId));
    return room ? this.toPublic(room) : null;
  }

  public getRoomChat(roomId: string): RoomChatEntry[] {
    const room = this.rooms.get(normalizeRoomId(roomId));
    return room ? [...room.chat] : [];
  }

  public createRoom(params: {
    name?: unknown;
    playerName?: unknown;
    preferredColor?: unknown;
  }): { room: PublicRoomState; seat: 'w' | 'b'; playerToken: string } {
    this.pruneExpired();
    const id = generateRoomId(new Set(this.rooms.keys()));
    const roomName = sanitizeText(params.name, `Meja ${id}`, 40);
    const hostName = sanitizeText(params.playerName, 'Pemain 1', 24);
    const pref = params.preferredColor;
    const seat: 'w' | 'b' =
      pref === 'w' ? 'w' : pref === 'b' ? 'b' : crypto.randomInt(2) === 0 ? 'w' : 'b';
    const playerToken = generateToken();
    const now = Date.now();

    const room: InternalRoom = {
      id,
      name: roomName,
      game: new Chess(),
      status: 'waiting',
      lastMove: null,
      resultText: '',
      players: {
        w: seat === 'w' ? { name: hostName, connected: true, token: playerToken } : null,
        b: seat === 'b' ? { name: hostName, connected: true, token: playerToken } : null,
      },
      spectatorCount: 0,
      chat: [],
      createdAt: now,
      updatedAt: now,
    };

    this.rooms.set(id, room);
    return { room: this.toPublic(room), seat, playerToken };
  }

  public joinRoom(params: {
    roomId: unknown;
    playerName?: unknown;
    playerToken?: unknown;
  }):
    | { ok: true; room: PublicRoomState; seat: SeatRole; playerToken: string; chat: RoomChatEntry[] }
    | { ok: false; error: string } {
    const id = normalizeRoomId(params.roomId);
    const room = this.rooms.get(id);
    if (!room) {
      return { ok: false, error: `Meja "${id || params.roomId}" tidak ditemukan.` };
    }

    const name = sanitizeText(params.playerName, 'Tamu', 24);
    const token = typeof params.playerToken === 'string' ? params.playerToken : '';
    const now = Date.now();

    // Reconnection check via matching seat token
    if (token && room.players.w?.token === token) {
      room.players.w.connected = true;
      room.players.w.name = name || room.players.w.name;
      room.updatedAt = now;
      return {
        ok: true,
        room: this.toPublic(room),
        seat: 'w',
        playerToken: room.players.w.token,
        chat: [...room.chat],
      };
    }
    if (token && room.players.b?.token === token) {
      room.players.b.connected = true;
      room.players.b.name = name || room.players.b.name;
      room.updatedAt = now;
      return {
        ok: true,
        room: this.toPublic(room),
        seat: 'b',
        playerToken: room.players.b.token,
        chat: [...room.chat],
      };
    }

    // Take open seat if available
    if (!room.players.w) {
      const newToken = generateToken();
      room.players.w = { name, connected: true, token: newToken };
      if (room.players.b && room.status === 'waiting') {
        room.status = 'playing';
      }
      room.updatedAt = now;
      return {
        ok: true,
        room: this.toPublic(room),
        seat: 'w',
        playerToken: newToken,
        chat: [...room.chat],
      };
    }
    if (!room.players.b) {
      const newToken = generateToken();
      room.players.b = { name, connected: true, token: newToken };
      if (room.players.w && room.status === 'waiting') {
        room.status = 'playing';
      }
      room.updatedAt = now;
      return {
        ok: true,
        room: this.toPublic(room),
        seat: 'b',
        playerToken: newToken,
        chat: [...room.chat],
      };
    }

    // Join as spectator
    room.spectatorCount += 1;
    room.updatedAt = now;
    return {
      ok: true,
      room: this.toPublic(room),
      seat: 'spectator',
      playerToken: generateToken(),
      chat: [...room.chat],
    };
  }

  public getSeatByToken(roomId: string, playerToken: string): SeatRole | null {
    const room = this.rooms.get(normalizeRoomId(roomId));
    if (!room || !playerToken) return null;
    if (room.players.w?.token === playerToken) return 'w';
    if (room.players.b?.token === playerToken) return 'b';
    return 'spectator';
  }

  public markDisconnected(roomId: string, seat: SeatRole, playerToken: string): PublicRoomState | null {
    const room = this.rooms.get(normalizeRoomId(roomId));
    if (!room) return null;
    if (seat === 'w' && room.players.w?.token === playerToken) {
      room.players.w.connected = false;
    } else if (seat === 'b' && room.players.b?.token === playerToken) {
      room.players.b.connected = false;
    } else if (seat === 'spectator' && room.spectatorCount > 0) {
      room.spectatorCount -= 1;
    }
    room.updatedAt = Date.now();
    return this.toPublic(room);
  }

  public applyMove(params: {
    roomId: string;
    playerToken: string;
    from: unknown;
    to: unknown;
    promotion?: unknown;
  }): { ok: true; room: PublicRoomState; move: Move } | { ok: false; error: string } {
    const room = this.rooms.get(normalizeRoomId(params.roomId));
    if (!room) return { ok: false, error: 'Meja tidak ditemukan.' };
    if (room.status === 'waiting') {
      return { ok: false, error: 'Menunggu lawan bergabung sebelum memulai.' };
    }
    if (room.status === 'finished') {
      return { ok: false, error: 'Permainan sudah berakhir.' };
    }

    const seat = this.getSeatByToken(room.id, params.playerToken);
    if (seat !== 'w' && seat !== 'b') {
      return { ok: false, error: 'Penonton tidak dapat menggerakkan bidak.' };
    }
    if (room.game.turn() !== seat) {
      return { ok: false, error: 'Belum giliran Anda melangkah.' };
    }

    const from = typeof params.from === 'string' ? params.from.trim().toLowerCase() : '';
    const to = typeof params.to === 'string' ? params.to.trim().toLowerCase() : '';
    const validPromo =
      params.promotion === 'q' ||
      params.promotion === 'r' ||
      params.promotion === 'b' ||
      params.promotion === 'n'
        ? (params.promotion as PieceSymbol)
        : undefined;

    if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) {
      return { ok: false, error: 'Koordinat langkah tidak valid.' };
    }

    let move: Move | null = null;
    try {
      move = room.game.move({
        from: from as Square,
        to: to as Square,
        ...(validPromo ? { promotion: validPromo } : {}),
      });
    } catch {
      return { ok: false, error: 'Langkah tersebut tidak legal.' };
    }

    if (!move) {
      return { ok: false, error: 'Langkah tersebut tidak legal.' };
    }

    room.lastMove = { from: move.from, to: move.to };
    room.updatedAt = Date.now();

    if (room.game.isCheckmate()) {
      room.status = 'finished';
      const winner = room.game.turn() === 'w' ? 'Hitam' : 'Putih';
      room.resultText = `SKAKMAT: ${winner} menang.`;
    } else if (room.game.isStalemate()) {
      room.status = 'finished';
      room.resultText = 'Seri (Stalemate).';
    } else if (room.game.isDraw()) {
      room.status = 'finished';
      room.resultText = 'Seri (Remis).';
    }

    return { ok: true, room: this.toPublic(room), move };
  }

  public resign(params: {
    roomId: string;
    playerToken: string;
  }): { ok: true; room: PublicRoomState } | { ok: false; error: string } {
    const room = this.rooms.get(normalizeRoomId(params.roomId));
    if (!room) return { ok: false, error: 'Meja tidak ditemukan.' };
    if (room.status !== 'playing') return { ok: false, error: 'Tidak ada permainan aktif.' };

    const seat = this.getSeatByToken(room.id, params.playerToken);
    if (seat !== 'w' && seat !== 'b') {
      return { ok: false, error: 'Hanya pemain yang dapat menyerah.' };
    }

    room.status = 'finished';
    const winner = seat === 'w' ? 'Hitam' : 'Putih';
    const loser = seat === 'w' ? 'Putih' : 'Hitam';
    room.resultText = `${loser} menyerah. ${winner} menang.`;
    room.updatedAt = Date.now();
    return { ok: true, room: this.toPublic(room) };
  }

  public rematch(params: {
    roomId: string;
    playerToken: string;
  }): { ok: true; room: PublicRoomState } | { ok: false; error: string } {
    const room = this.rooms.get(normalizeRoomId(params.roomId));
    if (!room) return { ok: false, error: 'Meja tidak ditemukan.' };

    const seat = this.getSeatByToken(room.id, params.playerToken);
    if (seat !== 'w' && seat !== 'b') {
      return { ok: false, error: 'Hanya pemain di meja yang dapat memulai ulang.' };
    }

    room.game = new Chess();
    room.lastMove = null;
    room.resultText = '';
    const oldWhite = room.players.w;
    room.players.w = room.players.b;
    room.players.b = oldWhite;
    room.status = room.players.w && room.players.b ? 'playing' : 'waiting';
    room.updatedAt = Date.now();
    return { ok: true, room: this.toPublic(room) };
  }

  public addChatMessage(params: {
    roomId: string;
    playerToken: string;
    text: unknown;
  }): { ok: true; entry: RoomChatEntry } | { ok: false; error: string } {
    const room = this.rooms.get(normalizeRoomId(params.roomId));
    if (!room) return { ok: false, error: 'Meja tidak ditemukan.' };

    const text = sanitizeText(params.text, '', 300);
    if (!text) return { ok: false, error: 'Pesan tidak boleh kosong.' };

    const seat = this.getSeatByToken(room.id, params.playerToken) || 'spectator';
    const senderName =
      seat === 'w'
        ? room.players.w?.name || 'Putih'
        : seat === 'b'
          ? room.players.b?.name || 'Hitam'
          : 'Penonton';

    const entry: RoomChatEntry = {
      id: crypto.randomBytes(6).toString('hex'),
      senderName,
      seat,
      text,
      timestamp: Date.now(),
    };
    room.chat.push(entry);
    if (room.chat.length > 50) {
      room.chat = room.chat.slice(-50);
    }
    room.updatedAt = Date.now();
    return { ok: true, entry };
  }
}
