import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { clampElo, getRankTier, INITIAL_ELO, MAX_ELO, MIN_ELO, type RankTier } from './elo';
import type { PlayerProfile } from './profileService';

export const PRIMARY_ADMIN_UID = 'B9cOUUG340fqG3vxmTpfmrOL8292';

export type UserRole = 'user' | 'admin';

export interface AppGlobalSettings {
  announcementEnabled: boolean;
  announcementText: string;
  maintenanceMode: boolean;
  defaultInitialElo: number;
  updatedAt?: Timestamp | null;
  updatedBy?: string;
}

export const DEFAULT_APP_SETTINGS: AppGlobalSettings = {
  announcementEnabled: false,
  announcementText: '',
  maintenanceMode: false,
  defaultInitialElo: INITIAL_ELO,
  updatedAt: null,
  updatedBy: '',
};

export interface AdminPlayerRow extends PlayerProfile {
  email: string;
  provider: string;
  role: UserRole;
}

export interface AdminPvpRoomRow {
  id: string;
  name: string;
  hostUid: string;
  status: 'waiting' | 'playing' | 'finished';
  rated: boolean;
  timeControl: string;
  whiteName: string;
  blackName: string;
  whiteElo: number;
  blackElo: number;
  movesCount: number;
  gameNumber: number;
  updatedAtMs: number;
}

const MAX_ANNOUNCEMENT_LEN = 280;

export function sanitizeUserRole(raw: unknown): UserRole {
  return raw === 'admin' ? 'admin' : 'user';
}

export function isUserAdmin(uid: string | null | undefined, role?: unknown): boolean {
  if (!uid) return false;
  return uid === PRIMARY_ADMIN_UID || role === 'admin';
}

export function sanitizeAnnouncementText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n/g, '\n').trim().slice(0, MAX_ANNOUNCEMENT_LEN);
}

export function sanitizeAppSettings(raw: Record<string, unknown> | null | undefined): AppGlobalSettings {
  if (!raw) return { ...DEFAULT_APP_SETTINGS };
  const eloNum = Number(raw.defaultInitialElo ?? INITIAL_ELO);
  const defaultInitialElo = Number.isFinite(eloNum)
    ? clampElo(Math.round(eloNum))
    : INITIAL_ELO;
  return {
    announcementEnabled: Boolean(raw.announcementEnabled),
    announcementText: sanitizeAnnouncementText(raw.announcementText),
    maintenanceMode: Boolean(raw.maintenanceMode),
    defaultInitialElo,
    updatedAt: (raw.updatedAt as Timestamp | null) ?? null,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy.slice(0, 128) : '',
  };
}

export async function fetchAppSettings(): Promise<AppGlobalSettings> {
  try {
    const snap = await getDoc(doc(db, 'app_settings', 'global'));
    if (!snap.exists()) return { ...DEFAULT_APP_SETTINGS };
    return sanitizeAppSettings(snap.data() as Record<string, unknown>);
  } catch {
    // Public fallback so app remains usable if settings doc does not exist yet
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function subscribeAppSettings(
  onUpdate: (settings: AppGlobalSettings) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const ref = doc(db, 'app_settings', 'global');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ ...DEFAULT_APP_SETTINGS });
        return;
      }
      onUpdate(sanitizeAppSettings(snap.data() as Record<string, unknown>));
    },
    (err) => {
      if (onError) onError(err);
      onUpdate({ ...DEFAULT_APP_SETTINGS });
    }
  );
}

export async function saveAppSettings(
  adminUid: string,
  next: Pick<AppGlobalSettings, 'announcementEnabled' | 'announcementText' | 'maintenanceMode' | 'defaultInitialElo'>
): Promise<AppGlobalSettings> {
  const path = 'app_settings/global';
  const sanitized = sanitizeAppSettings({
    ...next,
    updatedBy: adminUid,
  });
  if (sanitized.defaultInitialElo < MIN_ELO || sanitized.defaultInitialElo > MAX_ELO) {
    throw new Error(`Default Elo harus berada di antara ${MIN_ELO} dan ${MAX_ELO}.`);
  }
  try {
    await setDoc(doc(db, 'app_settings', 'global'), {
      announcementEnabled: sanitized.announcementEnabled,
      announcementText: sanitized.announcementText,
      maintenanceMode: sanitized.maintenanceMode,
      defaultInitialElo: sanitized.defaultInitialElo,
      updatedBy: adminUid.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
    return sanitized;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchAdminPlayers(maxCount = 100): Promise<AdminPlayerRow[]> {
  const safeLimit = Math.min(200, Math.max(1, maxCount));
  let playersSnap;
  try {
    playersSnap = await getDocs(query(collection(db, 'players'), limit(safeLimit)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'players');
  }

  const emailMap = new Map<string, { email: string; provider: string }>();
  try {
    const privSnap = await getDocs(query(collection(db, 'users_private'), limit(safeLimit)));
    for (const d of privSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      emailMap.set(d.id, {
        email: typeof data.email === 'string' ? data.email : '',
        provider: typeof data.provider === 'string' ? data.provider : '',
      });
    }
  } catch {
    // Email column stays blank if private collection read is temporarily denied
  }

  const rows: AdminPlayerRow[] = playersSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const uid = typeof data.uid === 'string' ? data.uid : d.id;
    const elo = clampElo(Number(data.elo ?? INITIAL_ELO));
    const peakRaw = Number(data.peakElo ?? elo);
    const currentStreak = Math.max(0, Math.min(10000, Math.floor(Number(data.currentStreak ?? 0))));
    const bestStreakRaw = Math.max(0, Math.min(10000, Math.floor(Number(data.bestStreak ?? currentStreak))));
    const role: UserRole = uid === PRIMARY_ADMIN_UID ? 'admin' : sanitizeUserRole(data.role);
    const priv = emailMap.get(uid);
    return {
      uid,
      displayName: typeof data.displayName === 'string' && data.displayName.trim() ? data.displayName.trim() : 'Pemain',
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
      elo,
      peakElo: Math.max(elo, clampElo(peakRaw)),
      gamesPlayed: Math.max(0, Math.floor(Number(data.gamesPlayed ?? 0))),
      wins: Math.max(0, Math.floor(Number(data.wins ?? 0))),
      losses: Math.max(0, Math.floor(Number(data.losses ?? 0))),
      draws: Math.max(0, Math.floor(Number(data.draws ?? 0))),
      rankTier: getRankTier(elo),
      bio: typeof data.bio === 'string' ? data.bio : '',
      avatarId: (typeof data.avatarId === 'string' ? data.avatarId : 'none') as PlayerProfile['avatarId'],
      playstyleTag: (typeof data.playstyleTag === 'string' ? data.playstyleTag : 'balanced') as PlayerProfile['playstyleTag'],
      accentTheme: (typeof data.accentTheme === 'string' ? data.accentTheme : 'club-green') as PlayerProfile['accentTheme'],
      bulletElo: clampElo(Number(data.bulletElo ?? elo)),
      blitzElo: clampElo(Number(data.blitzElo ?? elo)),
      rapidElo: clampElo(Number(data.rapidElo ?? elo)),
      currentStreak,
      bestStreak: Math.max(currentStreak, bestStreakRaw),
      role,
      email: priv?.email || '',
      provider: priv?.provider || '',
      createdAt: (data.createdAt as Timestamp | null) ?? null,
      updatedAt: (data.updatedAt as Timestamp | null) ?? null,
    };
  });

  return rows.sort((a, b) => {
    if (a.uid === PRIMARY_ADMIN_UID) return -1;
    if (b.uid === PRIMARY_ADMIN_UID) return 1;
    if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
    return b.elo - a.elo;
  });
}

export interface AdminUpdatePlayerInput {
  uid: string;
  currentPeakElo: number;
  elo: number;
  bulletElo: number;
  blitzElo: number;
  rapidElo: number;
  role: UserRole;
}

export async function adminUpdatePlayer(input: AdminUpdatePlayerInput): Promise<{ rankTier: RankTier; role: UserRole }> {
  const path = `players/${input.uid}`;
  const elo = clampElo(Math.round(input.elo));
  const bulletElo = clampElo(Math.round(input.bulletElo));
  const blitzElo = clampElo(Math.round(input.blitzElo));
  const rapidElo = clampElo(Math.round(input.rapidElo));
  const peakElo = Math.max(clampElo(Math.round(input.currentPeakElo)), elo);
  const rankTier = getRankTier(elo);
  const role: UserRole = input.uid === PRIMARY_ADMIN_UID ? 'admin' : sanitizeUserRole(input.role);

  try {
    await updateDoc(doc(db, 'players', input.uid), {
      elo,
      peakElo,
      bulletElo,
      blitzElo,
      rapidElo,
      rankTier,
      role,
      updatedAt: serverTimestamp(),
    });
    return { rankTier, role };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminResetPlayerStats(uid: string, defaultElo = INITIAL_ELO): Promise<void> {
  const path = `players/${uid}`;
  const safeElo = clampElo(Math.round(defaultElo));
  try {
    await updateDoc(doc(db, 'players', uid), {
      elo: safeElo,
      peakElo: safeElo,
      bulletElo: safeElo,
      blitzElo: safeElo,
      rapidElo: safeElo,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      currentStreak: 0,
      bestStreak: 0,
      rankTier: getRankTier(safeElo),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAdminPvpRooms(maxCount = 100): Promise<AdminPvpRoomRow[]> {
  const path = 'pvp_rooms';
  try {
    const snap = await getDocs(query(collection(db, path), limit(Math.min(200, Math.max(1, maxCount)))));
    const rows: AdminPvpRoomRow[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const status =
        data.status === 'playing' || data.status === 'finished' ? data.status : 'waiting';
      const updatedTs = data.updatedAt as Timestamp | null | undefined;
      const historyArr = Array.isArray(data.history) ? data.history : [];
      return {
        id: typeof data.id === 'string' ? data.id : d.id,
        name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : d.id,
        hostUid: typeof data.hostUid === 'string' ? data.hostUid : '',
        status,
        rated: Boolean(data.rated),
        timeControl: typeof data.timeControl === 'string' ? data.timeControl : 'rapid',
        whiteName: typeof data.whiteName === 'string' ? data.whiteName : '',
        blackName: typeof data.blackName === 'string' ? data.blackName : '',
        whiteElo: clampElo(Number(data.whiteElo ?? INITIAL_ELO)),
        blackElo: clampElo(Number(data.blackElo ?? INITIAL_ELO)),
        movesCount: historyArr.length,
        gameNumber: Math.max(1, Math.floor(Number(data.gameNumber ?? 1))),
        updatedAtMs: updatedTs?.toMillis?.() ?? 0,
      };
    });
    return rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminForceDeleteRoom(roomId: string): Promise<void> {
  const path = `pvp_rooms/${roomId}`;
  try {
    await deleteDoc(doc(db, 'pvp_rooms', roomId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
