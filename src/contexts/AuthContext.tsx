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
  sanitizeDisplayName,
  updatePlayerProfileInfo,
  type PlayerProfile,
} from '../lib/profileService';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: PlayerProfile | null;
  profileLoading: boolean;
  authError: string;
  needsEmailProviderSetup: boolean;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (displayName: string, email: string, password: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  saveProfileInfo: (displayName: string) => Promise<boolean>;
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
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [needsEmailProviderSetup, setNeedsEmailProviderSetup] = useState(false);

  const loadProfileForUser = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    try {
      const loaded = await ensurePlayerProfile(activeUser);
      setProfile(loaded);
    } catch (err) {
      setProfile(buildGuestFallbackProfile(activeUser));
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
  }, [clearAuthError]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    await loadProfileForUser(auth.currentUser);
  }, [loadProfileForUser]);

  const saveProfileInfo = useCallback(
    async (displayName: string) => {
      if (!auth.currentUser) return false;
      clearAuthError();
      const safeName = sanitizeDisplayName(displayName, '');
      if (!safeName) {
        setAuthError('Nama tampilan tidak boleh kosong.');
        return false;
      }
      if (!auth.currentUser.emailVerified) {
        setAuthError('Verifikasi email Anda terlebih dahulu sebelum menyimpan perubahan profil.');
        return false;
      }
      try {
        await updateProfileInfoAndSync(auth.currentUser, safeName, profile?.photoURL || '');
        setProfile((prev) => (prev ? { ...prev, displayName: safeName } : prev));
        return true;
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setAuthError(formatQuotaErrorMessage());
        } else {
          setAuthError('Gagal menyimpan nama profil. Silakan coba lagi.');
        }
        return false;
      }
    },
    [clearAuthError, profile?.photoURL]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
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

async function updateProfileInfoAndSync(user: User, displayName: string, photoURL: string) {
  await updatePlayerProfileInfo(user.uid, { displayName, photoURL });
  await updateProfile(user, { displayName });
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}
