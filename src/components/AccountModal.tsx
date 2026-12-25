import { useEffect, useState } from 'react';
import { Award, Check, LogOut, Mail, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatWinRate } from '../lib/elo';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
}

type AuthTab = 'login' | 'register';

export function AccountModal({ open, onClose }: AccountModalProps) {
  const {
    user,
    profile,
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
  } = useAuth();

  const [tab, setTab] = useState<AuthTab>('login');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (open) {
      clearAuthError();
      setNotice('');
      if (profile?.displayName) setEditName(profile.displayName);
    }
  }, [open, profile?.displayName, clearAuthError]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleGoogle = async () => {
    setBusy(true);
    setNotice('');
    try {
      const ok = await signInWithGoogle();
      if (ok) onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      if (tab === 'login') {
        const ok = await signInWithEmail(email, password);
        if (ok) onClose();
      } else {
        const ok = await signUpWithEmail(displayNameInput, email, password);
        if (ok) {
          setNotice('Akun dibuat. Cek kotak masuk email Anda untuk memverifikasi akun.');
          setPassword('');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const ok = await saveProfileInfo(editName);
      if (ok) setNotice('Nama profil berhasil diperbarui.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setNotice('');
    try {
      const ok = await resendVerificationEmail();
      if (ok) setNotice('Email verifikasi telah dikirim ulang.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    setNotice('');
    try {
      await refreshProfile();
      setNotice('Status akun diperbarui.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 text-[var(--ink-main)] shadow-lg sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3.5">
          <div>
            <h2 id="account-modal-title" className="font-display text-lg font-bold">
              {user ? 'Profil & Akun' : 'Masuk ke chess.js'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {user
                ? 'Rating ELO dan riwayat pertandingan Anda terhubung ke akun ini.'
                : 'Simpan rating ELO, masuk papan peringkat, dan catat riwayat PvP.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog akun"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--bg-inset)] hover:text-[var(--ink-main)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {authError && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--err)] bg-[var(--err-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--err)]"
            >
              <p>{authError}</p>
              {needsEmailProviderSetup && (
                <p className="mt-1.5 text-[11px] font-normal text-[var(--ink-main)]">
                  Buka Firebase Console proyek <strong>{FIREBASE_PROJECT_ID}</strong> &rarr;{' '}
                  <strong>Authentication</strong> &rarr; <strong>Sign-in method</strong> &rarr;
                  aktifkan <strong>Email/Password</strong>, lalu coba lagi.
                </p>
              )}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="rounded-lg border border-[var(--ok)] bg-[var(--bg-page)] px-3.5 py-2.5 text-xs font-medium text-[var(--ok)]"
            >
              {notice}
            </div>
          )}

          {user && profile ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3.5">
                {profile.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 shrink-0 rounded-full border border-[var(--border)] object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-base font-bold text-[var(--accent-fg)]">
                    {profile.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-[var(--ink-main)]">
                    {profile.displayName}
                  </div>
                  <div className="truncate text-xs text-[var(--ink-muted)]">{user.email}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      {profile.elo} ELO
                    </span>
                    <span className="text-[var(--ink-muted)]">{profile.rankTier}</span>
                  </div>
                </div>
              </div>

              {!user.emailVerified && (
                <div className="space-y-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-page)] p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                    <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Email belum diverifikasi
                  </div>
                  <p className="text-[var(--ink-muted)]">
                    Verifikasi email diperlukan sebelum skor ELO dan perubahan profil disimpan ke cloud.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResend()}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold hover:bg-[var(--bg-inset)] disabled:opacity-50"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      Kirim Ulang
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRefresh()}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Cek Status
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2.5">
                  <div className="text-base font-bold text-[var(--ink-main)]">{profile.gamesPlayed}</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">Main</div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2.5">
                  <div className="text-base font-bold text-[var(--ok)]">{profile.wins}</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">Menang</div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2.5">
                  <div className="text-base font-bold text-[var(--err)]">{profile.losses}</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">Kalah</div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2.5">
                  <div className="text-base font-bold text-[var(--ink-main)]">
                    {formatWinRate(profile.wins, profile.gamesPlayed)}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)]">Rasio</div>
                </div>
              </div>

              <form onSubmit={handleSaveName} className="space-y-2 border-t border-[var(--border)] pt-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">Nama Tampilan</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    />
                    <button
                      type="submit"
                      disabled={busy || !user.emailVerified}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Simpan
                    </button>
                  </div>
                </label>
              </form>

              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await signOutUser();
                  onClose();
                }}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--err)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--err)] hover:bg-[var(--err-soft)] disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Keluar dari Akun
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogle()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 text-sm font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)] disabled:opacity-50"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {busy ? 'Memproses...' : 'Lanjutkan dengan Google'}
              </button>

              <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--ink-muted)]">
                <span className="h-px flex-1 bg-[var(--border)]" />
                <span>atau dengan Email</span>
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>

              <div
                role="tablist"
                aria-label="Metode autentikasi email"
                className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-1"
              >
                {(
                  [
                    ['login', 'Masuk'],
                    ['register', 'Daftar Baru'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => {
                      setTab(id);
                      clearAuthError();
                    }}
                    className={`min-h-[36px] rounded-md text-xs font-semibold transition-colors ${
                      tab === id
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-main)] shadow-sm'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-main)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {tab === 'register' && (
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">Nama Pemain</span>
                    <input
                      type="text"
                      maxLength={40}
                      required
                      value={displayNameInput}
                      onChange={(e) => setDisplayNameInput(e.target.value)}
                      placeholder="Contoh: Bima Pratama"
                      className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    />
                  </label>
                )}

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">Email</span>
                  <input
                    type="email"
                    maxLength={254}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@contoh.com"
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">Kata Sandi</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {tab === 'login' ? 'Masuk dengan Email' : 'Daftar Akun'}
                </button>
              </form>

              <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                Login dengan Google langsung aktif. Untuk opsi Email/Password, aktifkan provider
                tersebut di Firebase Console apabila belum tersedia.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
