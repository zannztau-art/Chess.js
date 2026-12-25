import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  calculateEloChange,
  clampElo,
  getRankTier,
  INITIAL_ELO,
  type RankTier,
  type TimeControl,
} from './elo';
import { db, formatQuotaErrorMessage, isQuotaExceededError } from './firebase';
import type {
  EloSummary,
  MatchWinner,
  PublicPlayerInfo,
  PublicRoomState,
  RoomChatEntry,
  RoomStatus,
  SeatRole,
} from './pvpLobbyLogic';

export const PVP_ROOMS_COLLECTION = 'pvp_rooms';
export const PVP_MESSAGES_SUBCOLLECTION = 'messages';
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MSG_ID_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const VALID_TIME_CONTROLS = new Set<TimeControl>([
  'bullet',
  'blitz',
  'rapid',
  'classic',
  'unlimited',
]);
const VALID_RANK_TIERS = new Set<RankTier>([
  'Pemula',
  'Amatir',
  'Menengah',
  'Mahir',
  'Kandidat Master',
  'Master Klub',
]);
const SQUARE_RE = /^[a-h][1-8]$/;

export type FirestoreConnectionState = 'connecting' | 'connected' | 'disconnected';

export interface PvpRoomDoc {
  id: string;
  name: string;
  hostUid: string;
  status: RoomStatus;
  rated: boolean;
  timeControl: TimeControl;
  gameNumber: number;
  fen: string;
  pgn: string;
  turn: Color;
  history: string[];
  lastMoveFrom: string;
  lastMoveTo: string;
  inCheck: boolean;
  winner: 'w' | 'b' | 'd' | '';
  resultText: string;
  whiteUid: string;
  whiteName: string;
  whiteElo: number;
  whiteRankTier: RankTier;
  blackUid: string;
  blackName: string;
  blackElo: number;
  blackRankTier: RankTier;
  hasEloSummary: boolean;
  whiteEloBefore: number;
  whiteEloAfter: number;
  whiteEloDelta: number;
  blackEloBefore: number;
  blackEloAfter: number;
  blackEloDelta: number;
  spectatorCount: number;
}

export interface RoomSummaryCounts {
  total: number;
  waiting: number;
  playing: number;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

export function sanitizeDisplayText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
  return cleaned || fallback;
}

export function sanitizeRoomTimeControl(raw: unknown): TimeControl {
  if (typeof raw === 'string' && VALID_TIME_CONTROLS.has(raw as TimeControl)) {
    return raw as TimeControl;
  }
  return 'rapid';
}

function safeRandomInt(max: number): number {
  const arr = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arr);
  return arr[0] % max;
}

export function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ROOM_CODE_CHARS[safeRandomInt(ROOM_CODE_CHARS.length)];
  }
  return code;
}

export function generateMessageId(length = 16): string {
  let id = '';
  for (let i = 0; i < length; i++) {
    id += MSG_ID_CHARS[safeRandomInt(MSG_ID_CHARS.length)];
  }
  return id;
}

function toTimestampMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function toSafeElo(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? clampElo(Math.round(n)) : INITIAL_ELO;
}

function toSafeRankTier(value: unknown, elo: number): RankTier {
  if (typeof value === 'string' && VALID_RANK_TIERS.has(value as RankTier)) {
    return value as RankTier;
  }
  return getRankTier(elo);
}

function toSafeStatus(value: unknown): RoomStatus {
  if (value === 'waiting' || value === 'playing' || value === 'finished') return value;
  return 'waiting';
}

function toSafeWinner(value: unknown): MatchWinner {
  if (value === 'w' || value === 'b' || value === 'd') return value;
  return null;
}

function toSafeSeat(value: unknown): SeatRole {
  if (value === 'w' || value === 'b' || value === 'spectator') return value;
  return 'spectator';
}

function buildPublicPlayer(
  uid: unknown,
  name: unknown,
  elo: unknown,
  rankTier: unknown
): PublicPlayerInfo | null {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (!cleanUid) return null;
  const safeElo = toSafeElo(elo);
  return {
    uid: cleanUid,
    name: sanitizeDisplayText(name, 'Pemain', 40),
    elo: safeElo,
    rankTier: toSafeRankTier(rankTier, safeElo),
    connected: true,
  };
}

export function computeRoomEloData(
  rated: boolean,
  whiteElo: number,
  blackElo: number,
  winner: 'w' | 'b' | 'd'
): {
  hasEloSummary: boolean;
  whiteEloBefore: number;
  whiteEloAfter: number;
  whiteEloDelta: number;
  blackEloBefore: number;
  blackEloAfter: number;
  blackEloDelta: number;
} {
  const wElo = clampElo(Math.round(whiteElo));
  const bElo = clampElo(Math.round(blackElo));
  if (!rated) {
    return {
      hasEloSummary: false,
      whiteEloBefore: wElo,
      whiteEloAfter: wElo,
      whiteEloDelta: 0,
      blackEloBefore: bElo,
      blackEloAfter: bElo,
      blackEloDelta: 0,
    };
  }
  const res = calculateEloChange({
    whiteElo: wElo,
    blackElo: bElo,
    outcome: winner,
  });
  return {
    hasEloSummary: true,
    whiteEloBefore: wElo,
    whiteEloAfter: res.whiteNew,
    whiteEloDelta: res.whiteDelta,
    blackEloBefore: bElo,
    blackEloAfter: res.blackNew,
    blackEloDelta: res.blackDelta,
  };
}

export function firestoreDocToRoomState(
  docId: string,
  data: Record<string, unknown>
): PublicRoomState {
  const from = typeof data.lastMoveFrom === 'string' ? data.lastMoveFrom : '';
  const to = typeof data.lastMoveTo === 'string' ? data.lastMoveTo : '';
  const lastMove =
    SQUARE_RE.test(from) && SQUARE_RE.test(to)
      ? { from: from as Square, to: to as Square }
      : null;

  const hasEloSummary = data.hasEloSummary === true;
  const eloSummary: EloSummary | null = hasEloSummary
    ? {
        whiteBefore: toSafeElo(data.whiteEloBefore),
        whiteAfter: toSafeElo(data.whiteEloAfter),
        whiteDelta: typeof data.whiteEloDelta === 'number' ? data.whiteEloDelta : 0,
        blackBefore: toSafeElo(data.blackEloBefore),
        blackAfter: toSafeElo(data.blackEloAfter),
        blackDelta: typeof data.blackEloDelta === 'number' ? data.blackEloDelta : 0,
      }
    : null;

  const history = Array.isArray(data.history)
    ? data.history.filter((m): m is string => typeof m === 'string')
    : [];

  return {
    id: normalizeRoomCode(typeof data.id === 'string' ? data.id : docId),
    name: sanitizeDisplayText(data.name, `Meja ${docId}`, 40),
    status: toSafeStatus(data.status),
    rated: typeof data.rated === 'boolean' ? data.rated : true,
    timeControl: sanitizeRoomTimeControl(data.timeControl),
    gameNumber:
      typeof data.gameNumber === 'number' && Number.isFinite(data.gameNumber) && data.gameNumber >= 1
        ? Math.floor(data.gameNumber)
        : 1,
    fen: typeof data.fen === 'string' && data.fen.length > 0 ? data.fen : START_FEN,
    pgn: typeof data.pgn === 'string' && data.pgn.length > 0 ? data.pgn : '*',
    turn: data.turn === 'b' ? 'b' : 'w',
    history,
    lastMove,
    inCheck: data.inCheck === true,
    winner: toSafeWinner(data.winner),
    resultText: typeof data.resultText === 'string' ? data.resultText : '',
    eloSummary,
    players: {
      w: buildPublicPlayer(data.whiteUid, data.whiteName, data.whiteElo, data.whiteRankTier),
      b: buildPublicPlayer(data.blackUid, data.blackName, data.blackElo, data.blackRankTier),
    },
    spectatorCount:
      typeof data.spectatorCount === 'number' && data.spectatorCount >= 0
        ? Math.floor(data.spectatorCount)
        : 0,
    createdAt: toTimestampMs(data.createdAt),
    updatedAt: toTimestampMs(data.updatedAt),
  };
}

export function firestoreDocToChatEntry(
  docId: string,
  data: Record<string, unknown>
): RoomChatEntry {
  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    senderName: sanitizeDisplayText(data.senderName, 'Pemain', 40),
    seat: toSafeSeat(data.seat),
    text: typeof data.text === 'string' ? data.text : '',
    timestamp: toTimestampMs(data.createdAt),
  };
}

export function sortRoomsByUpdatedDesc(rooms: PublicRoomState[]): PublicRoomState[] {
  return [...rooms].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function isFirestorePermissionDenied(error: unknown): boolean {
  if (error && typeof error === 'object' && 'code' in error) {
    if ((error as { code?: unknown }).code === 'permission-denied') return true;
  }
  const msg = error instanceof Error ? error.message : String(error);
  return /permission[_ -]?denied|missing or insufficient permissions/i.test(msg);
}

export function formatPvpFirestoreError(error: unknown, fallback: string): string {
  if (isQuotaExceededError(error)) {
    return formatQuotaErrorMessage();
  }
  if (isFirestorePermissionDenied(error)) {
    return 'Akses Firestore ditolak (permission denied). Pastikan Anda sudah masuk dengan akun terverifikasi dan aturan firestore.rules terbaru sudah dipublikasikan di Firebase Console.';
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export function buildInitialRoomDoc(params: {
  id: string;
  name: string;
  hostUid: string;
  playerName: string;
  seat: 'w' | 'b';
  elo: number;
  rated: boolean;
  timeControl: TimeControl;
}): PvpRoomDoc {
  const safeElo = clampElo(Math.round(params.elo));
  const safeTier = getRankTier(safeElo);
  const safeName = sanitizeDisplayText(params.playerName, 'Pemain 1', 40);
  const roomName = sanitizeDisplayText(params.name, `Meja ${params.id}`, 40);

  return {
    id: params.id,
    name: roomName,
    hostUid: params.hostUid,
    status: 'waiting',
    rated: params.rated,
    timeControl: params.timeControl,
    gameNumber: 1,
    fen: START_FEN,
    pgn: '*',
    turn: 'w',
    history: [],
    lastMoveFrom: '',
    lastMoveTo: '',
    inCheck: false,
    winner: '',
    resultText: '',
    whiteUid: params.seat === 'w' ? params.hostUid : '',
    whiteName: params.seat === 'w' ? safeName : '',
    whiteElo: params.seat === 'w' ? safeElo : INITIAL_ELO,
    whiteRankTier: params.seat === 'w' ? safeTier : 'Menengah',
    blackUid: params.seat === 'b' ? params.hostUid : '',
    blackName: params.seat === 'b' ? safeName : '',
    blackElo: params.seat === 'b' ? safeElo : INITIAL_ELO,
    blackRankTier: params.seat === 'b' ? safeTier : 'Menengah',
    hasEloSummary: false,
    whiteEloBefore: INITIAL_ELO,
    whiteEloAfter: INITIAL_ELO,
    whiteEloDelta: 0,
    blackEloBefore: INITIAL_ELO,
    blackEloAfter: INITIAL_ELO,
    blackEloDelta: 0,
    spectatorCount: 0,
  };
}

export function subscribeLobbyRooms(
  onRooms: (rooms: PublicRoomState[]) => void,
  onStatus: (state: FirestoreConnectionState) => void,
  onError: (message: string) => void
): () => void {
  onStatus('connecting');
  const q = query(
    collection(db, PVP_ROOMS_COLLECTION),
    where('status', 'in', ['waiting', 'playing']),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const next = snapshot.docs.map((d) =>
        firestoreDocToRoomState(d.id, d.data() as Record<string, unknown>)
      );
      onRooms(sortRoomsByUpdatedDesc(next));
      onStatus('connected');
    },
    (error) => {
      onStatus('disconnected');
      onError(formatPvpFirestoreError(error, 'Gagal mendengarkan daftar meja PvP di Firestore.'));
    }
  );
}

export function subscribeLobbyCounts(
  onCounts: (counts: RoomSummaryCounts) => void,
  onError?: () => void
): () => void {
  const q = query(
    collection(db, PVP_ROOMS_COLLECTION),
    where('status', 'in', ['waiting', 'playing']),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      let waiting = 0;
      let playing = 0;
      for (const d of snapshot.docs) {
        const status = (d.data() as { status?: unknown }).status;
        if (status === 'waiting') waiting += 1;
        else if (status === 'playing') playing += 1;
      }
      onCounts({ total: snapshot.docs.length, waiting, playing });
    },
    () => {
      if (onError) onError();
    }
  );
}

export function subscribePvpRoom(
  roomId: string,
  onRoom: (room: PublicRoomState | null) => void,
  onStatus: (state: FirestoreConnectionState) => void,
  onError: (message: string) => void
): () => void {
  const cleanId = normalizeRoomCode(roomId);
  if (!cleanId) {
    onRoom(null);
    return () => {};
  }
  const ref = doc(db, PVP_ROOMS_COLLECTION, cleanId);
  return onSnapshot(
    ref,
    (snapshot) => {
      onStatus('connected');
      if (!snapshot.exists()) {
        onRoom(null);
        return;
      }
      onRoom(firestoreDocToRoomState(snapshot.id, snapshot.data() as Record<string, unknown>));
    },
    (error) => {
      onStatus('disconnected');
      onError(formatPvpFirestoreError(error, 'Gagal menyinkronkan meja PvP dari Firestore.'));
    }
  );
}

export function subscribePvpMessages(
  roomId: string,
  onMessages: (entries: RoomChatEntry[]) => void,
  onError: (message: string) => void
): () => void {
  const cleanId = normalizeRoomCode(roomId);
  if (!cleanId) {
    onMessages([]);
    return () => {};
  }
  const q = query(
    collection(db, PVP_ROOMS_COLLECTION, cleanId, PVP_MESSAGES_SUBCOLLECTION),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const entries = snapshot.docs
        .map((d) => firestoreDocToChatEntry(d.id, d.data() as Record<string, unknown>))
        .reverse();
      onMessages(entries);
    },
    (error) => {
      onError(formatPvpFirestoreError(error, 'Gagal memuat obrolan meja.'));
    }
  );
}

export async function createPvpRoom(params: {
  uid: string;
  playerName: string;
  elo: number;
  name: string;
  preferredColor: 'random' | 'w' | 'b';
  rated: boolean;
  timeControl: TimeControl;
}): Promise<{ room: PublicRoomState; seat: 'w' | 'b' }> {
  const seat: 'w' | 'b' =
    params.preferredColor === 'w'
      ? 'w'
      : params.preferredColor === 'b'
        ? 'b'
        : safeRandomInt(2) === 0
          ? 'w'
          : 'b';

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode(6);
    const ref = doc(db, PVP_ROOMS_COLLECTION, code);
    const payload = buildInitialRoomDoc({
      id: code,
      name: params.name,
      hostUid: params.uid,
      playerName: params.playerName,
      seat,
      elo: params.elo,
      rated: params.rated,
      timeControl: params.timeControl,
    });

    const created = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) return false;
      tx.set(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    });

    if (created) {
      const now = Date.now();
      return {
        room: firestoreDocToRoomState(code, {
          ...payload,
          createdAt: now,
          updatedAt: now,
        }),
        seat,
      };
    }
  }

  throw new Error('Gagal membuat kode meja unik. Silakan coba lagi.');
}

export async function joinPvpRoom(params: {
  roomId: string;
  uid: string;
  playerName: string;
  elo: number;
}): Promise<{ room: PublicRoomState; seat: SeatRole }> {
  const cleanId = normalizeRoomCode(params.roomId);
  if (!cleanId) {
    throw new Error('Masukkan kode meja terlebih dahulu.');
  }
  const ref = doc(db, PVP_ROOMS_COLLECTION, cleanId);
  const safeElo = clampElo(Math.round(params.elo));
  const safeTier = getRankTier(safeElo);
  const safeName = sanitizeDisplayText(params.playerName, 'Pemain', 40);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error(`Meja "${cleanId}" tidak ditemukan.`);
    }
    const data = snap.data() as Record<string, unknown>;
    const whiteUid = typeof data.whiteUid === 'string' ? data.whiteUid : '';
    const blackUid = typeof data.blackUid === 'string' ? data.blackUid : '';
    const status = toSafeStatus(data.status);

    // Already seated? Reconnect directly without modifying seats
    if (params.uid && whiteUid === params.uid) {
      return { room: firestoreDocToRoomState(snap.id, data), seat: 'w' as SeatRole };
    }
    if (params.uid && blackUid === params.uid) {
      return { room: firestoreDocToRoomState(snap.id, data), seat: 'b' as SeatRole };
    }

    // Take open seat if waiting and user is signed in
    if (params.uid && status === 'waiting' && !whiteUid) {
      const nextStatus: RoomStatus = blackUid ? 'playing' : 'waiting';
      tx.update(ref, {
        whiteUid: params.uid,
        whiteName: safeName,
        whiteElo: safeElo,
        whiteRankTier: safeTier,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      return {
        room: firestoreDocToRoomState(snap.id, {
          ...data,
          whiteUid: params.uid,
          whiteName: safeName,
          whiteElo: safeElo,
          whiteRankTier: safeTier,
          status: nextStatus,
          updatedAt: Date.now(),
        }),
        seat: 'w' as SeatRole,
      };
    }

    if (params.uid && status === 'waiting' && !blackUid) {
      const nextStatus: RoomStatus = whiteUid ? 'playing' : 'waiting';
      tx.update(ref, {
        blackUid: params.uid,
        blackName: safeName,
        blackElo: safeElo,
        blackRankTier: safeTier,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      return {
        room: firestoreDocToRoomState(snap.id, {
          ...data,
          blackUid: params.uid,
          blackName: safeName,
          blackElo: safeElo,
          blackRankTier: safeTier,
          status: nextStatus,
          updatedAt: Date.now(),
        }),
        seat: 'b' as SeatRole,
      };
    }

    // Join as read-only spectator
    return { room: firestoreDocToRoomState(snap.id, data), seat: 'spectator' as SeatRole };
  });
}

export async function peekPvpRoom(roomId: string): Promise<PublicRoomState | null> {
  const cleanId = normalizeRoomCode(roomId);
  if (!cleanId) return null;
  const snap = await getDoc(doc(db, PVP_ROOMS_COLLECTION, cleanId));
  if (!snap.exists()) return null;
  return firestoreDocToRoomState(snap.id, snap.data() as Record<string, unknown>);
}

export async function submitPvpMove(params: {
  roomId: string;
  uid: string;
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
}): Promise<{ move: Move }> {
  const cleanId = normalizeRoomCode(params.roomId);
  const ref = doc(db, PVP_ROOMS_COLLECTION, cleanId);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error('Meja tidak ditemukan.');
    }
    const data = snap.data() as Record<string, unknown>;
    const status = toSafeStatus(data.status);
    if (status === 'waiting') {
      throw new Error('Menunggu lawan bergabung sebelum memulai.');
    }
    if (status === 'finished') {
      throw new Error('Permainan sudah berakhir.');
    }

    const whiteUid = typeof data.whiteUid === 'string' ? data.whiteUid : '';
    const blackUid = typeof data.blackUid === 'string' ? data.blackUid : '';
    const seat: SeatRole =
      params.uid === whiteUid ? 'w' : params.uid === blackUid ? 'b' : 'spectator';

    if (seat !== 'w' && seat !== 'b') {
      throw new Error('Penonton tidak dapat menggerakkan bidak.');
    }

    const fen = typeof data.fen === 'string' ? data.fen : START_FEN;
    const game = new Chess(fen);
    if (game.turn() !== seat) {
      throw new Error('Belum giliran Anda melangkah.');
    }

    const validPromo =
      params.promotion === 'q' ||
      params.promotion === 'r' ||
      params.promotion === 'b' ||
      params.promotion === 'n'
        ? params.promotion
        : undefined;

    const move = game.move({
      from: params.from,
      to: params.to,
      ...(validPromo ? { promotion: validPromo } : {}),
    });

    if (!move) {
      throw new Error('Langkah tersebut tidak legal.');
    }

    const prevHistory = Array.isArray(data.history)
      ? data.history.filter((m): m is string => typeof m === 'string')
      : [];
    const nextHistory = [...prevHistory, move.san];

    // Reconstruct clean PGN move list from history
    const pgnParts: string[] = [];
    for (let i = 0; i < nextHistory.length; i += 2) {
      const moveNo = Math.floor(i / 2) + 1;
      const whiteSan = nextHistory[i];
      const blackSan = nextHistory[i + 1];
      pgnParts.push(blackSan ? `${moveNo}. ${whiteSan} ${blackSan}` : `${moveNo}. ${whiteSan}`);
    }
    const nextPgn = pgnParts.join(' ') || '*';

    let nextStatus: RoomStatus = 'playing';
    let nextWinner: 'w' | 'b' | 'd' | '' = '';
    let nextResultText = '';
    const rated = data.rated === true;
    const whiteElo = toSafeElo(data.whiteElo);
    const blackElo = toSafeElo(data.blackElo);

    let eloPatch = {
      hasEloSummary: false,
      whiteEloBefore: whiteElo,
      whiteEloAfter: whiteElo,
      whiteEloDelta: 0,
      blackEloBefore: blackElo,
      blackEloAfter: blackElo,
      blackEloDelta: 0,
    };

    if (game.isCheckmate()) {
      nextStatus = 'finished';
      const winnerSide: 'w' | 'b' = game.turn() === 'w' ? 'b' : 'w';
      nextWinner = winnerSide;
      nextResultText = `SKAKMAT: ${winnerSide === 'w' ? 'Putih' : 'Hitam'} menang.`;
      eloPatch = computeRoomEloData(rated, whiteElo, blackElo, winnerSide);
    } else if (game.isStalemate()) {
      nextStatus = 'finished';
      nextWinner = 'd';
      nextResultText = 'Seri (Stalemate).';
      eloPatch = computeRoomEloData(rated, whiteElo, blackElo, 'd');
    } else if (game.isDraw()) {
      nextStatus = 'finished';
      nextWinner = 'd';
      nextResultText = 'Seri (Remis).';
      eloPatch = computeRoomEloData(rated, whiteElo, blackElo, 'd');
    }

    tx.update(ref, {
      fen: game.fen(),
      pgn: nextPgn,
      turn: game.turn(),
      history: nextHistory,
      lastMoveFrom: move.from,
      lastMoveTo: move.to,
      inCheck: game.inCheck(),
      status: nextStatus,
      winner: nextWinner,
      resultText: nextResultText,
      ...eloPatch,
      updatedAt: serverTimestamp(),
    });

    return { move };
  });
}

export async function resignPvpRoom(params: { roomId: string; uid: string }): Promise<void> {
  const cleanId = normalizeRoomCode(params.roomId);
  const ref = doc(db, PVP_ROOMS_COLLECTION, cleanId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error('Meja tidak ditemukan.');
    }
    const data = snap.data() as Record<string, unknown>;
    if (toSafeStatus(data.status) !== 'playing') {
      throw new Error('Tidak ada permainan aktif.');
    }
    const whiteUid = typeof data.whiteUid === 'string' ? data.whiteUid : '';
    const blackUid = typeof data.blackUid === 'string' ? data.blackUid : '';
    const seat: SeatRole =
      params.uid === whiteUid ? 'w' : params.uid === blackUid ? 'b' : 'spectator';
    if (seat !== 'w' && seat !== 'b') {
      throw new Error('Hanya pemain yang dapat menyerah.');
    }

    const winnerSide: 'w' | 'b' = seat === 'w' ? 'b' : 'w';
    const winnerLabel = winnerSide === 'w' ? 'Putih' : 'Hitam';
    const loserLabel = seat === 'w' ? 'Putih' : 'Hitam';
    const rated = data.rated === true;
    const whiteElo = toSafeElo(data.whiteElo);
    const blackElo = toSafeElo(data.blackElo);
    const eloPatch = computeRoomEloData(rated, whiteElo, blackElo, winnerSide);

    tx.update(ref, {
      status: 'finished',
      winner: winnerSide,
      resultText: `${loserLabel} menyerah. ${winnerLabel} menang.`,
      ...eloPatch,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function rematchPvpRoom(params: { roomId: string; uid: string }): Promise<void> {
  const cleanId = normalizeRoomCode(params.roomId);
  const ref = doc(db, PVP_ROOMS_COLLECTION, cleanId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error('Meja tidak ditemukan.');
    }
    const data = snap.data() as Record<string, unknown>;
    if (toSafeStatus(data.status) !== 'finished') {
      throw new Error('Tanding ulang hanya tersedia setelah pertandingan selesai.');
    }
    const whiteUid = typeof data.whiteUid === 'string' ? data.whiteUid : '';
    const blackUid = typeof data.blackUid === 'string' ? data.blackUid : '';
    if (params.uid !== whiteUid && params.uid !== blackUid) {
      throw new Error('Hanya pemain di meja yang dapat memulai ulang.');
    }
    if (!whiteUid || !blackUid) {
      throw new Error('Menunggu kedua pemain hadir untuk tanding ulang.');
    }

    const hasEloSummary = data.hasEloSummary === true;
    const carriedWhiteElo = hasEloSummary
      ? toSafeElo(data.whiteEloAfter)
      : toSafeElo(data.whiteElo);
    const carriedBlackElo = hasEloSummary
      ? toSafeElo(data.blackEloAfter)
      : toSafeElo(data.blackElo);

    const prevGameNumber =
      typeof data.gameNumber === 'number' && Number.isFinite(data.gameNumber)
        ? Math.floor(data.gameNumber)
        : 1;

    // Swap colors cleanly for the rematch
    tx.update(ref, {
      status: 'playing',
      gameNumber: prevGameNumber + 1,
      fen: START_FEN,
      pgn: '*',
      turn: 'w',
      history: [],
      lastMoveFrom: '',
      lastMoveTo: '',
      inCheck: false,
      winner: '',
      resultText: '',
      whiteUid: blackUid,
      whiteName: sanitizeDisplayText(data.blackName, 'Pemain', 40),
      whiteElo: carriedBlackElo,
      whiteRankTier: getRankTier(carriedBlackElo),
      blackUid: whiteUid,
      blackName: sanitizeDisplayText(data.whiteName, 'Pemain', 40),
      blackElo: carriedWhiteElo,
      blackRankTier: getRankTier(carriedWhiteElo),
      hasEloSummary: false,
      whiteEloBefore: carriedBlackElo,
      whiteEloAfter: carriedBlackElo,
      whiteEloDelta: 0,
      blackEloBefore: carriedWhiteElo,
      blackEloAfter: carriedWhiteElo,
      blackEloDelta: 0,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function closeWaitingRoom(roomId: string, uid: string): Promise<void> {
  const cleanId = normalizeRoomCode(roomId);
  if (!cleanId || !uid) return;
  try {
    const ref = doc(db, PVP_ROOMS_COLLECTION, cleanId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as Record<string, unknown>;
    if (data.hostUid === uid && data.status === 'waiting') {
      await deleteDoc(ref);
    }
  } catch {
    // Ignore cleanup errors (e.g., opponent already joined or room already closed)
  }
}

export async function sendPvpChatMessage(params: {
  roomId: string;
  uid: string;
  senderName: string;
  seat: SeatRole;
  text: string;
}): Promise<void> {
  const cleanId = normalizeRoomCode(params.roomId);
  const text = sanitizeDisplayText(params.text, '', 300);
  if (!cleanId || !text) return;

  const messageId = generateMessageId(16);
  const ref = doc(db, PVP_ROOMS_COLLECTION, cleanId, PVP_MESSAGES_SUBCOLLECTION, messageId);
  await setDoc(ref, {
    id: messageId,
    roomId: cleanId,
    senderUid: params.uid,
    senderName: sanitizeDisplayText(params.senderName, 'Pemain', 40),
    seat: params.seat,
    text,
    createdAt: serverTimestamp(),
  });
}
