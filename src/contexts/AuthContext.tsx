import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, formatQuotaErrorMessage, googleProvider, isQuotaExceededError } from '../lib/firebase';
import {
  buildGuestFallbackProfile,
  ensurePlayerProfile,
  sanitizeAccentTheme,
  sanitizeAvatarId,
  sanitizeBio,
  sanitizeDisplayName,
  sanitizePhotoUrl,
  sanitizePlaystyleTag,
  updatePlayerProfileInfo,
  type AccentThemeId,
  type AvatarPresetId,
  type PlayerProfile,
  type PlaystyleTag,
} from '../lib/profileService';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  DEFAULT_APP_SETTINGS,
  isUserAdmin,
  PRIMARY_ADMIN_UID,
  subscribeAppSettings,
  type AppGlobalSettings,
} from '../lib/adminService';

export { PRIMARY_ADMIN_UID };

export interface SaveProfilePayload {
  displayName: string;
  photoURL?: string;
  bio?: string;
  avatarId?: AvatarPresetId;
  playstyleTag?: PlaystyleTag;
  accentTheme?: AccentThemeId;
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: PlayerProfile | null;
  isAdmin: boolean;
  appSettings: AppGlobalSettings;
  profileLoading: boolean;
  authError: string;
  needsEmailProviderSetup: boolean;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (displayName: string, email: string, password: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  saveProfileInfo: (updates: string | SaveProfilePayload) => Promise<boolean>;
  refreshProfile: () => Promise<void>;
  setLocalProfile: (next: PlayerProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): { message: string; needsEmailSetup: boolean } {
  if (isQuotaExceededError(err)) {
    return { message: formatQuotaErrorMessage(), needsEmailSetup: false };
  }
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return { message: 'Jendela login Google ditutup sebelum selesai.', needsEmailSetup: false };
    case 'auth/popup-blocked':
      return {
        message: 'Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.',
        needsEmailSetup: false,
      };
    case 'auth/cancelled-popup-request':
      return { message: 'Permintaan login sebelumnya dibatalkan.', needsEmailSetup: false };
    case 'auth/operation-not-allowed':
      return {
        message:
          'Metode login Email/Password belum diaktifkan di Firebase Console. Aktifkan di Authentication > Sign-in method > Email/Password, atau gunakan Login dengan Google.',
        needsEmailSetup: true,
      };
    case 'auth/email-already-in-use':
      return {
        message: 'Email ini sudah terdaftar. Silakan gunakan tab Masuk atau Login dengan Google.',
        needsEmailSetup: false,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'Email atau kata sandi tidak cocok.', needsEmailSetup: false };
    case 'auth/invalid-email':
      return { message: 'Format alamat email tidak valid.', needsEmailSetup: false };
    case 'auth/weak-password':
      return { message: 'Kata sandi minimal 6 karakter.', needsEmailSetup: false };
    case 'auth/too-many-requests':
      return {
        message: 'Terlalu banyak percobaan login. Tunggu beberapa saat lalu coba lagi.',
        needsEmailSetup: false,
      };
    case 'auth/unauthorized-domain':
      return {
        message:
          'Domain ini belum terdaftar di Firebase Authentication > Settings > Authorized domains.',
        needsEmailSetup: false,
      };
    default:
      return {
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Gagal melakukan autentikasi. Silakan coba lagi.',
        needsEmailSetup: false,
      };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [usersDocRole, setUsersDocRole] = useState<string | undefined>(undefined);
  const [appSettings, setAppSettings] = useState<AppGlobalSettings>(DEFAULT_APP_SETTINGS);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [needsEmailProviderSetup, setNeedsEmailProviderSetup] = useState(false);

  const loadProfileForUser = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setProfile(null);
      setUsersDocRole(undefined);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    try {
      const loaded = await ensurePlayerProfile(activeUser);
      setProfile(loaded);
      // Also check optional users/{uid}.role if configured directly in Firestore Console
      if (activeUser.uid !== PRIMARY_ADMIN_UID && loaded.role !== 'admin') {
        try {
          const userRoleSnap = await getDoc(doc(db, 'users', activeUser.uid));
          if (userRoleSnap.exists()) {
            const rawRole = (userRoleSnap.data() as Record<string, unknown>).role;
            setUsersDocRole(typeof rawRole === 'string' ? rawRole : undefined);
          } else {
            setUsersDocRole(undefined);
          }
        } catch {
          setUsersDocRole(undefined);
        }
      } else {
        setUsersDocRole('admin');
      }
    } catch (err) {
      setProfile(buildGuestFallbackProfile(activeUser));
      setUsersDocRole(undefined);
      if (isQuotaExceededError(err)) {
        setAuthError(formatQuotaErrorMessage());
      } else {
        setAuthError('Profil cloud gagal dimuat sementara. Anda tetap dapat bermain mode santai.');
      }
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      void loadProfileForUser(nextUser);
    });
    return unsub;
  }, [loadProfileForUser]);

  useEffect(() => {
    const unsub = subscribeAppSettings((next) => {
      setAppSettings(next);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const theme = profile?.accentTheme ?? 'club-green';
    if (theme === 'club-green') {
      document.documentElement.removeAttribute('data-accent');
    } else {
      document.documentElement.setAttribute('data-accent', theme);
    }
  }, [profile?.accentTheme]);

  const clearAuthError = useCallback(() => {
    setAuthError('');
    setNeedsEmailProviderSetup(false);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    clearAuthError();
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      setNeedsEmailProviderSetup(mapped.needsEmailSetup);
      return false;
    }
  }, [clearAuthError]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      clearAuthError();
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        setAuthError('Masukkan email dan kata sandi terlebih dahulu.');
        return false;
      }
      try {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        return true;
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setAuthError(mapped.message);
        setNeedsEmailProviderSetup(mapped.needsEmailSetup);
        return false;
      }
    },
    [clearAuthError]
  );

  const signUpWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      clearAuthError();
      const safeName = sanitizeDisplayName(displayName, '');
      const trimmedEmail = email.trim();
      if (!safeName) {
        setAuthError('Nama tampilan tidak boleh kosong.');
        return false;
      }
      if (!trimmedEmail || password.length < 6) {
        setAuthError('Gunakan email valid dan kata sandi minimal 6 karakter.');
        return false;
      }
      try {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: safeName });
        await sendEmailVerification(cred.user);
        setProfile(buildGuestFallbackProfile(cred.user));
        return true;
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setAuthError(mapped.message);
        setNeedsEmailProviderSetup(mapped.needsEmailSetup);
        return false;
      }
    },
    [clearAuthError]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return false;
    clearAuthError();
    try {
      await sendEmailVerification(auth.currentUser);
      return true;
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      return false;
    }
  }, [clearAuthError]);

  const signOutUser = useCallback(async () => {
    clearAuthError();
    await signOut(auth);
    setProfile(null);
    setUsersDocRole(undefined);
  }, [clearAuthError]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    await loadProfileForUser(auth.currentUser);
  }, [loadProfileForUser]);

  const saveProfileInfo = useCallback(
    async (updates: string | SaveProfilePayload) => {
      if (!auth.currentUser) return false;
      clearAuthError();
      const input: SaveProfilePayload =
        typeof updates === 'string' ? { displayName: updates } : updates;
      const safeName = sanitizeDisplayName(input.displayName, '');
      if (!safeName) {
        setAuthError('Nama tampilan tidak boleh kosong.');
        return false;
      }
      if (!auth.currentUser.emailVerified) {
        setAuthError('Verifikasi email Anda terlebih dahulu sebelum menyimpan perubahan profil.');
        return false;
      }
      const nextPhotoURL =
        input.photoURL !== undefined
          ? sanitizePhotoUrl(input.photoURL)
          : sanitizePhotoUrl(profile?.photoURL);
      const nextBio = input.bio !== undefined ? sanitizeBio(input.bio) : (profile?.bio ?? '');
      const nextAvatar =
        input.avatarId !== undefined ? sanitizeAvatarId(input.avatarId) : (profile?.avatarId ?? 'none');
      const nextPlaystyle =
        input.playstyleTag !== undefined
          ? sanitizePlaystyleTag(input.playstyleTag)
          : (profile?.playstyleTag ?? 'balanced');
      const nextAccent =
        input.accentTheme !== undefined
          ? sanitizeAccentTheme(input.accentTheme)
          : (profile?.accentTheme ?? 'club-green');

      try {
        await updateProfileInfoAndSync(auth.currentUser, {
          displayName: safeName,
          photoURL: nextPhotoURL,
          bio: nextBio,
          avatarId: nextAvatar,
          playstyleTag: nextPlaystyle,
          accentTheme: nextAccent,
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: safeName,
                photoURL: nextPhotoURL,
                bio: nextBio,
                avatarId: nextAvatar,
                playstyleTag: nextPlaystyle,
                accentTheme: nextAccent,
              }
            : prev
        );
        return true;
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setAuthError(formatQuotaErrorMessage());
        } else {
          setAuthError('Gagal menyimpan perubahan profil. Silakan coba lagi.');
        }
        return false;
      }
    },
    [
      clearAuthError,
      profile?.photoURL,
      profile?.bio,
      profile?.avatarId,
      profile?.playstyleTag,
      profile?.accentTheme,
    ]
  );

  const isAdmin = isUserAdmin(user?.uid, profile?.role === 'admin' ? 'admin' : usersDocRole);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        appSettings,
        profileLoading,
        authError,
        needsEmailProviderSetup,
        clearAuthError,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendVerificationEmail,
        signOutUser,
        saveProfileInfo,
        refreshProfile,
        setLocalProfile: (next) => setProfile(next),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

async function updateProfileInfoAndSync(
  user: User,
  payload: {
    displayName: string;
    photoURL: string;
    bio: string;
    avatarId: AvatarPresetId;
    playstyleTag: PlaystyleTag;
    accentTheme: AccentThemeId;
  }
) {
  await updatePlayerProfileInfo(user.uid, payload);
  await updateProfile(user, { displayName: payload.displayName });
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}
