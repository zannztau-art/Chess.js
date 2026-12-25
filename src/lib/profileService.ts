import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  calculateEloChange,
  clampElo,
  getRankTier,
  INITIAL_ELO,
  MAX_ELO,
  MIN_ELO,
  type RankTier,
  type TimeControl,
} from './elo';

export interface PlayerProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  rankTier: RankTier;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MatchRecord {
  matchId: string;
  roomId: string;
  ownerId: string;
  opponentName: string;
  opponentUid: string;
  playerColor: 'w' | 'b';
  result: 'win' | 'loss' | 'draw';
  resultText: string;
  rated: boolean;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  opponentElo: number;
  timeControl: TimeControl;
  pgn: string;
  movesCount: number;
  createdAt?: Timestamp | null;
}

// Constraints synced verbatim with firebase-blueprint.json
const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const ROOM_ID_PATTERN = /^[A-Z0-9]+$/;
const MAX_DISPLAY_NAME_LEN = 40;
const MAX_PHOTO_URL_LEN = 500;
const MAX_OPPONENT_UID_LEN = 128;
const MAX_RESULT_TEXT_LEN = 120;
const MAX_PGN_LEN = 8000;
const MAX_EMAIL_LEN = 254;
const VALID_TIME_CONTROLS: TimeControl[] = ['bullet', 'blitz', 'rapid', 'classic', 'unlimited'];

export function sanitizeDisplayName(raw: string | null | undefined, fallback = 'Pemain'): string {
  const cleaned = (raw || '').trim().replace(/\s+/g, ' ').slice(0, MAX_DISPLAY_NAME_LEN);
  return cleaned || fallback;
}

export function sanitizePhotoUrl(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim().slice(0, MAX_PHOTO_URL_LEN);
  if (trimmed.startsWith('https://')) return trimmed;
  return '';
}

function sanitizeMatchId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return ID_PATTERN.test(cleaned) ? cleaned : `match_${Date.now()}`;
}

function sanitizeRoomId(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (cleaned.length >= 4 && ROOM_ID_PATTERN.test(cleaned)) return cleaned;
  return cleaned.padEnd(4, 'X').slice(0, 12);
}

function sanitizeTimeControl(raw: string): TimeControl {
  return VALID_TIME_CONTROLS.includes(raw as TimeControl) ? (raw as TimeControl) : 'rapid';
}

function detectAuthProvider(user: User): 'google' | 'password' {
  const isGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  return isGoogle ? 'google' : 'password';
}

function parsePlayerDoc(data: Record<string, unknown>, fallbackId: string): PlayerProfile {
  const elo = clampElo(Number(data.elo ?? INITIAL_ELO));
  const peakRaw = Number(data.peakElo ?? elo);
  return {
    uid: typeof data.uid === 'string' ? data.uid : fallbackId,
    displayName: sanitizeDisplayName(typeof data.displayName === 'string' ? data.displayName : 'Pemain'),
    photoURL: sanitizePhotoUrl(typeof data.photoURL === 'string' ? data.photoURL : ''),
    elo,
    peakElo: Math.max(elo, clampElo(peakRaw)),
    gamesPlayed: Math.max(0, Math.floor(Number(data.gamesPlayed ?? 0))),
    wins: Math.max(0, Math.floor(Number(data.wins ?? 0))),
    losses: Math.max(0, Math.floor(Number(data.losses ?? 0))),
    draws: Math.max(0, Math.floor(Number(data.draws ?? 0))),
    rankTier: getRankTier(elo),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

export function buildGuestFallbackProfile(user: User): PlayerProfile {
  return {
    uid: user.uid,
    displayName: sanitizeDisplayName(user.displayName || user.email?.split('@')[0], 'Pemain'),
    photoURL: sanitizePhotoUrl(user.photoURL),
    elo: INITIAL_ELO,
    peakElo: INITIAL_ELO,
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    rankTier: getRankTier(INITIAL_ELO),
    createdAt: null,
    updatedAt: null,
  };
}

export async function ensurePlayerProfile(user: User): Promise<PlayerProfile> {
  const playerPath = `players/${user.uid}`;
  const privatePath = `users_private/${user.uid}`;

  // Always read existing profile if available
  try {
    const snap = await getDoc(doc(db, 'players', user.uid));
    if (snap.exists()) {
      const existingProfile = parsePlayerDoc(snap.data() as Record<string, unknown>, user.uid);
      if (user.emailVerified && user.email) {
        try {
          const privSnap = await getDoc(doc(db, 'users_private', user.uid));
          if (!privSnap.exists()) {
            await setDoc(doc(db, 'users_private', user.uid), {
              uid: user.uid,
              email: user.email.trim().slice(0, MAX_EMAIL_LEN),
              provider: detectAuthProvider(user),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (privErr) {
          handleFirestoreError(privErr, OperationType.WRITE, privatePath);
        }
      }
      return existingProfile;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, playerPath);
  }

  // Unverified email users cannot write under security rules yet
  if (!user.emailVerified) {
    return buildGuestFallbackProfile(user);
  }

  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0], 'Pemain');
  const photoURL = sanitizePhotoUrl(user.photoURL);
  const email = (user.email || '').trim().slice(0, MAX_EMAIL_LEN);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'players', user.uid), {
      uid: user.uid,
      displayName,
      photoURL,
      elo: INITIAL_ELO,
      peakElo: INITIAL_ELO,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      rankTier: getRankTier(INITIAL_ELO),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (email) {
      batch.set(doc(db, 'users_private', user.uid), {
        uid: user.uid,
        email,
        provider: detectAuthProvider(user),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, playerPath);
  }

  return buildGuestFallbackProfile(user);
}

export async function updatePlayerProfileInfo(
  uid: string,
  updates: { displayName: string; photoURL?: string }
): Promise<void> {
  const path = `players/${uid}`;
  const displayName = sanitizeDisplayName(updates.displayName);
  const photoURL = sanitizePhotoUrl(updates.photoURL);
  try {
    await updateDoc(doc(db, 'players', uid), {
      displayName,
      photoURL,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchLeaderboard(maxCount = 50): Promise<PlayerProfile[]> {
  const path = 'players';
  try {
    const q = query(
      collection(db, path),
      where('elo', '>=', MIN_ELO),
      where('elo', '<=', MAX_ELO),
      orderBy('elo', 'desc'),
      limit(Math.min(50, Math.max(1, maxCount)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => parsePlayerDoc(d.data() as Record<string, unknown>, d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchMatchHistory(uid: string, maxCount = 30): Promise<MatchRecord[]> {
  if (!uid) return [];
  const path = 'matches';
  try {
    // Sort client-side to avoid requiring a composite index on (ownerId, createdAt)
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(Math.min(50, Math.max(1, maxCount)))
    );
    const snap = await getDocs(q);
    const rows: MatchRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        matchId: typeof data.matchId === 'string' ? data.matchId : d.id,
        roomId: typeof data.roomId === 'string' ? data.roomId : 'ROOM',
        ownerId: typeof data.ownerId === 'string' ? data.ownerId : uid,
        opponentName: sanitizeDisplayName(
          typeof data.opponentName === 'string' ? data.opponentName : 'Lawan'
        ),
        opponentUid: typeof data.opponentUid === 'string' ? data.opponentUid : '',
        playerColor: data.playerColor === 'b' ? 'b' : 'w',
        result:
          data.result === 'win' || data.result === 'loss' || data.result === 'draw'
            ? data.result
            : 'draw',
        resultText:
          typeof data.resultText === 'string'
            ? data.resultText.slice(0, MAX_RESULT_TEXT_LEN)
            : 'Selesai',
        rated: Boolean(data.rated),
        eloBefore: clampElo(Number(data.eloBefore ?? INITIAL_ELO)),
        eloAfter: clampElo(Number(data.eloAfter ?? INITIAL_ELO)),
        eloDelta: Math.round(Number(data.eloDelta ?? 0)),
        opponentElo: clampElo(Number(data.opponentElo ?? INITIAL_ELO)),
        timeControl: sanitizeTimeControl(typeof data.timeControl === 'string' ? data.timeControl : 'rapid'),
        pgn: typeof data.pgn === 'string' ? data.pgn.slice(0, MAX_PGN_LEN) : '*',
        movesCount: Math.max(0, Math.floor(Number(data.movesCount ?? 0))),
        createdAt: (data.createdAt as Timestamp | null) ?? null,
      };
    });
    return rows.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordMatchOutcome(params: {
  uid: string;
  matchId: string;
  roomId: string;
  opponentName: string;
  opponentUid: string;
  opponentElo: number;
  playerColor: 'w' | 'b';
  result: 'win' | 'loss' | 'draw';
  resultText: string;
  rated: boolean;
  timeControl: TimeControl;
  pgn: string;
  movesCount: number;
  serverEloDelta?: number | null;
}): Promise<{ saved: boolean; profile: PlayerProfile | null; eloDelta: number }> {
  const safeMatchId = sanitizeMatchId(params.matchId);
  const safeRoomId = sanitizeRoomId(params.roomId);
  const safeOpponentName = sanitizeDisplayName(params.opponentName, 'Lawan');
  const safeOpponentUid = (params.opponentUid || '').slice(0, MAX_OPPONENT_UID_LEN);
  const safeOpponentElo = clampElo(params.opponentElo);
  const safeResultText = (params.resultText || 'Pertandingan selesai.').trim().slice(0, MAX_RESULT_TEXT_LEN);
  const safePgn = (params.pgn || '*').slice(0, MAX_PGN_LEN);
  const safeMovesCount = Math.min(1000, Math.max(0, Math.floor(params.movesCount)));
  const safeTimeControl = sanitizeTimeControl(params.timeControl);

  // Prevent duplicate recording across reloads
  const matchRef = doc(db, 'matches', safeMatchId);
  try {
    const existingMatch = await getDoc(matchRef);
    if (existingMatch.exists()) {
      const data = existingMatch.data() as Record<string, unknown>;
      return {
        saved: false,
        profile: null,
        eloDelta: Math.round(Number(data.eloDelta ?? 0)),
      };
    }
  } catch (err) {
    // Allow write attempt when read fails only if not found; otherwise propagate
    const msg = err instanceof Error ? err.message : String(err);
    if (!/permission/i.test(msg)) {
      handleFirestoreError(err, OperationType.GET, `matches/${safeMatchId}`);
    }
  }

  const playerRef = doc(db, 'players', params.uid);
  let currentProfile: PlayerProfile;
  try {
    const playerSnap = await getDoc(playerRef);
    if (!playerSnap.exists()) {
      throw new Error('Profil pemain tidak ditemukan di database.');
    }
    currentProfile = parsePlayerDoc(playerSnap.data() as Record<string, unknown>, params.uid);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `players/${params.uid}`);
  }

  const eloBefore = currentProfile.elo;
  let eloAfter = eloBefore;
  let eloDelta = 0;

  if (params.rated) {
    // Recompute using canonical ELO formula against current authoritative Firestore profile
    const outcome: 'w' | 'b' | 'd' =
      params.result === 'draw'
        ? 'd'
        : params.result === 'win'
          ? params.playerColor
          : params.playerColor === 'w'
            ? 'b'
            : 'w';
    const calc = calculateEloChange({
      whiteElo: params.playerColor === 'w' ? eloBefore : safeOpponentElo,
      blackElo: params.playerColor === 'b' ? eloBefore : safeOpponentElo,
      outcome,
      whiteGames: params.playerColor === 'w' ? currentProfile.gamesPlayed : 10,
      blackGames: params.playerColor === 'b' ? currentProfile.gamesPlayed : 10,
    });
    const computedDelta = params.playerColor === 'w' ? calc.whiteDelta : calc.blackDelta;
    // Clamp delta strictly within [-40, 40] matching firestore.rules
    eloDelta = Math.max(-40, Math.min(40, Math.round(computedDelta)));
    eloAfter = clampElo(eloBefore + eloDelta);
    eloDelta = eloAfter - eloBefore;
  }

  const matchPayload = {
    matchId: safeMatchId,
    roomId: safeRoomId,
    ownerId: params.uid,
    opponentName: safeOpponentName,
    opponentUid: safeOpponentUid,
    playerColor: params.playerColor,
    result: params.result,
    resultText: safeResultText,
    rated: params.rated,
    eloBefore,
    eloAfter,
    eloDelta,
    opponentElo: safeOpponentElo,
    timeControl: safeTimeControl,
    pgn: safePgn,
    movesCount: safeMovesCount,
    createdAt: serverTimestamp(),
  };

  if (!params.rated) {
    try {
      await setDoc(matchRef, matchPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `matches/${safeMatchId}`);
    }
    return { saved: true, profile: currentProfile, eloDelta: 0 };
  }

  const nextGames = currentProfile.gamesPlayed + 1;
  const nextWins = currentProfile.wins + (params.result === 'win' ? 1 : 0);
  const nextLosses = currentProfile.losses + (params.result === 'loss' ? 1 : 0);
  const nextDraws = currentProfile.draws + (params.result === 'draw' ? 1 : 0);
  const nextPeak = Math.max(currentProfile.peakElo, eloAfter);
  const nextTier = getRankTier(eloAfter);

  try {
    const batch = writeBatch(db);
    batch.update(playerRef, {
      elo: eloAfter,
      peakElo: nextPeak,
      gamesPlayed: nextGames,
      wins: nextWins,
      losses: nextLosses,
      draws: nextDraws,
      rankTier: nextTier,
      updatedAt: serverTimestamp(),
    });
    batch.set(matchRef, matchPayload);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${safeMatchId}`);
  }

  return {
    saved: true,
    eloDelta,
    profile: {
      ...currentProfile,
      elo: eloAfter,
      peakElo: nextPeak,
      gamesPlayed: nextGames,
      wins: nextWins,
      losses: nextLosses,
      draws: nextDraws,
      rankTier: nextTier,
    },
  };
}
