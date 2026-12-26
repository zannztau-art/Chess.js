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

export type AvatarPresetId = 'none' | 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn' | 'denia';
export type PlaystyleTag = 'balanced' | 'aggressive' | 'positional' | 'tactical' | 'solid' | 'curious';
export type AccentThemeId = 'club-green' | 'classic-amber' | 'strategy-blue' | 'boss-crimson' | 'slate-mono';

export const AVATAR_PRESETS: Array<{ id: AvatarPresetId; glyph: string }> = [
  { id: 'none', glyph: '' },
  { id: 'king', glyph: '♚' },
  { id: 'queen', glyph: '♛' },
  { id: 'rook', glyph: '♜' },
  { id: 'bishop', glyph: '♝' },
  { id: 'knight', glyph: '♞' },
  { id: 'pawn', glyph: '♟' },
  { id: 'denia', glyph: '✦' },
];

export const PLAYSTYLE_TAGS: PlaystyleTag[] = [
  'balanced',
  'aggressive',
  'positional',
  'tactical',
  'solid',
  'curious',
];

export const ACCENT_THEMES: Array<{ id: AccentThemeId; swatch: string }> = [
  { id: 'club-green', swatch: '#1f5438' },
  { id: 'classic-amber', swatch: '#9a5407' },
  { id: 'strategy-blue', swatch: '#1d4e89' },
  { id: 'boss-crimson', swatch: '#8b1e2d' },
  { id: 'slate-mono', swatch: '#374151' },
];

export const MAX_BIO_LEN = 120;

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
  bio: string;
  avatarId: AvatarPresetId;
  playstyleTag: PlaystyleTag;
  accentTheme: AccentThemeId;
  bulletElo: number;
  blitzElo: number;
  rapidElo: number;
  currentStreak: number;
  bestStreak: number;
  role?: 'user' | 'admin';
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
export const MAX_HTTPS_PHOTO_URL_LEN = 500;
export const MAX_PHOTO_URL_LEN = 120000;
export const MAX_PHOTO_FILE_BYTES = 5 * 1024 * 1024;
export const PROFILE_PHOTO_SIZE = 256;
export const ALLOWED_PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
const PHOTO_DATA_URL_PATTERN = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const GUEST_PHOTO_STORAGE_KEY = 'klubcatur_custom_photo_';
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
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) {
    return trimmed.length <= MAX_HTTPS_PHOTO_URL_LEN ? trimmed : '';
  }
  if (trimmed.length <= MAX_PHOTO_URL_LEN && PHOTO_DATA_URL_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export type PhotoCompressionErrorCode = 'type' | 'size' | 'read' | 'too_large';

export class PhotoCompressionError extends Error {
  code: PhotoCompressionErrorCode;
  constructor(code: PhotoCompressionErrorCode, message?: string) {
    super(message || code);
    this.code = code;
    this.name = 'PhotoCompressionError';
  }
}

export async function compressProfilePhotoFile(file: File): Promise<string> {
  if (!ALLOWED_PHOTO_TYPES.includes(file.type as (typeof ALLOWED_PHOTO_TYPES)[number])) {
    throw new PhotoCompressionError('type', 'Unsupported image format');
  }
  if (file.size <= 0 || file.size > MAX_PHOTO_FILE_BYTES) {
    throw new PhotoCompressionError('size', 'Image exceeds 5 MB limit');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new PhotoCompressionError('read', 'Failed to read file'));
    };
    reader.onerror = () => reject(new PhotoCompressionError('read', 'Failed to read file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new PhotoCompressionError('read', 'Failed to decode image'));
    el.src = rawDataUrl;
  });

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new PhotoCompressionError('read', 'Invalid image dimensions');
  }

  const cropSize = Math.min(width, height);
  const sx = Math.floor((width - cropSize) / 2);
  const sy = Math.floor((height - cropSize) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = PROFILE_PHOTO_SIZE;
  canvas.height = PROFILE_PHOTO_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new PhotoCompressionError('read', 'Canvas unavailable');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, PROFILE_PHOTO_SIZE, PROFILE_PHOTO_SIZE);

  // Prefer WebP (~0.8), fall back to JPEG (~0.8 -> ~0.72 -> ~0.62) so result always fits Firestore cap
  const attempts: Array<{ mime: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { mime: 'image/webp', quality: 0.8 },
    { mime: 'image/jpeg', quality: 0.8 },
    { mime: 'image/webp', quality: 0.68 },
    { mime: 'image/jpeg', quality: 0.65 },
  ];

  for (const attempt of attempts) {
    const candidate = canvas.toDataURL(attempt.mime, attempt.quality);
    if (candidate.startsWith(`data:${attempt.mime};base64,`) && sanitizePhotoUrl(candidate)) {
      return candidate;
    }
  }

  throw new PhotoCompressionError('too_large', 'Compressed image exceeds storage limit');
}

export function loadGuestCustomPhoto(uid: string): string {
  if (!uid) return '';
  try {
    return sanitizePhotoUrl(window.localStorage.getItem(`${GUEST_PHOTO_STORAGE_KEY}${uid}`));
  } catch {
    return '';
  }
}

export function saveGuestCustomPhoto(uid: string, photoURL: string): void {
  if (!uid) return;
  try {
    const safe = sanitizePhotoUrl(photoURL);
    if (safe) {
      window.localStorage.setItem(`${GUEST_PHOTO_STORAGE_KEY}${uid}`, safe);
    } else {
      window.localStorage.removeItem(`${GUEST_PHOTO_STORAGE_KEY}${uid}`);
    }
  } catch {
    // Ignore storage quota or access errors
  }
}

export function clearGuestCustomPhoto(uid: string): void {
  if (!uid) return;
  try {
    window.localStorage.removeItem(`${GUEST_PHOTO_STORAGE_KEY}${uid}`);
  } catch {
    // Ignore storage errors
  }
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

export function sanitizeBio(raw: string | null | undefined): string {
  return (raw || '').replace(/\r\n/g, '\n').trim().slice(0, MAX_BIO_LEN);
}

export function sanitizeAvatarId(raw: unknown): AvatarPresetId {
  return AVATAR_PRESETS.some((a) => a.id === raw) ? (raw as AvatarPresetId) : 'none';
}

export function sanitizePlaystyleTag(raw: unknown): PlaystyleTag {
  return PLAYSTYLE_TAGS.includes(raw as PlaystyleTag) ? (raw as PlaystyleTag) : 'balanced';
}

export function sanitizeAccentTheme(raw: unknown): AccentThemeId {
  return ACCENT_THEMES.some((a) => a.id === raw) ? (raw as AccentThemeId) : 'club-green';
}

export function getAvatarGlyph(avatarId: AvatarPresetId): string {
  return AVATAR_PRESETS.find((a) => a.id === avatarId)?.glyph || '';
}

function parsePlayerDoc(data: Record<string, unknown>, fallbackId: string): PlayerProfile {
  const elo = clampElo(Number(data.elo ?? INITIAL_ELO));
  const peakRaw = Number(data.peakElo ?? elo);
  const currentStreak = Math.max(0, Math.min(10000, Math.floor(Number(data.currentStreak ?? 0))));
  const bestStreakRaw = Math.max(0, Math.min(10000, Math.floor(Number(data.bestStreak ?? currentStreak))));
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
    bio: sanitizeBio(typeof data.bio === 'string' ? data.bio : ''),
    avatarId: sanitizeAvatarId(data.avatarId),
    playstyleTag: sanitizePlaystyleTag(data.playstyleTag),
    accentTheme: sanitizeAccentTheme(data.accentTheme),
    bulletElo: clampElo(Number(data.bulletElo ?? elo)),
    blitzElo: clampElo(Number(data.blitzElo ?? elo)),
    rapidElo: clampElo(Number(data.rapidElo ?? elo)),
    currentStreak,
    bestStreak: Math.max(currentStreak, bestStreakRaw),
    role: data.role === 'admin' ? 'admin' : 'user',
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
    bio: '',
    avatarId: 'none',
    playstyleTag: 'balanced',
    accentTheme: 'club-green',
    bulletElo: INITIAL_ELO,
    blitzElo: INITIAL_ELO,
    rapidElo: INITIAL_ELO,
    currentStreak: 0,
    bestStreak: 0,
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

  let startElo = INITIAL_ELO;
  try {
    const cfgSnap = await getDoc(doc(db, 'app_settings', 'global'));
    if (cfgSnap.exists()) {
      const rawCfg = cfgSnap.data() as Record<string, unknown>;
      const num = Number(rawCfg.defaultInitialElo);
      if (Number.isFinite(num)) startElo = clampElo(Math.round(num));
    }
  } catch {
    // Fallback to INITIAL_ELO if global settings cannot be read
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'players', user.uid), {
      uid: user.uid,
      displayName,
      photoURL,
      elo: startElo,
      peakElo: startElo,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      rankTier: getRankTier(startElo),
      bio: '',
      avatarId: 'none',
      playstyleTag: 'balanced',
      accentTheme: 'club-green',
      bulletElo: startElo,
      blitzElo: startElo,
      rapidElo: startElo,
      currentStreak: 0,
      bestStreak: 0,
      role: 'user',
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

  return {
    ...buildGuestFallbackProfile(user),
    elo: startElo,
    peakElo: startElo,
    bulletElo: startElo,
    blitzElo: startElo,
    rapidElo: startElo,
    rankTier: getRankTier(startElo),
    role: 'user',
  };
}

export interface ProfileCustomizationUpdate {
  displayName: string;
  photoURL?: string;
  bio?: string;
  avatarId?: AvatarPresetId;
  playstyleTag?: PlaystyleTag;
  accentTheme?: AccentThemeId;
}

export async function updatePlayerProfileInfo(
  uid: string,
  updates: ProfileCustomizationUpdate
): Promise<void> {
  const path = `players/${uid}`;
  const payload: Record<string, unknown> = {
    displayName: sanitizeDisplayName(updates.displayName),
    photoURL: sanitizePhotoUrl(updates.photoURL),
    updatedAt: serverTimestamp(),
  };
  if (updates.bio !== undefined) payload.bio = sanitizeBio(updates.bio);
  if (updates.avatarId !== undefined) payload.avatarId = sanitizeAvatarId(updates.avatarId);
  if (updates.playstyleTag !== undefined) payload.playstyleTag = sanitizePlaystyleTag(updates.playstyleTag);
  if (updates.accentTheme !== undefined) payload.accentTheme = sanitizeAccentTheme(updates.accentTheme);

  try {
    await updateDoc(doc(db, 'players', uid), payload);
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
  const nextCurrentStreak = params.result === 'win' ? currentProfile.currentStreak + 1 : 0;
  const nextBestStreak = Math.max(currentProfile.bestStreak, nextCurrentStreak);

  let nextBulletElo = currentProfile.bulletElo;
  let nextBlitzElo = currentProfile.blitzElo;
  let nextRapidElo = currentProfile.rapidElo;
  if (safeTimeControl === 'bullet') {
    nextBulletElo = clampElo(currentProfile.bulletElo + eloDelta);
  } else if (safeTimeControl === 'blitz') {
    nextBlitzElo = clampElo(currentProfile.blitzElo + eloDelta);
  } else {
    nextRapidElo = clampElo(currentProfile.rapidElo + eloDelta);
  }

  try {
    const batch = writeBatch(db);
    batch.update(playerRef, {
      elo: eloAfter,
      peakElo: nextPeak,
      bulletElo: nextBulletElo,
      blitzElo: nextBlitzElo,
      rapidElo: nextRapidElo,
      gamesPlayed: nextGames,
      wins: nextWins,
      losses: nextLosses,
      draws: nextDraws,
      currentStreak: nextCurrentStreak,
      bestStreak: nextBestStreak,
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
      bulletElo: nextBulletElo,
      blitzElo: nextBlitzElo,
      rapidElo: nextRapidElo,
      gamesPlayed: nextGames,
      wins: nextWins,
      losses: nextLosses,
      draws: nextDraws,
      currentStreak: nextCurrentStreak,
      bestStreak: nextBestStreak,
      rankTier: nextTier,
    },
  };
}
