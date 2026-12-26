import { useEffect, useRef, useState } from 'react';
import { Award, Check, LogOut, Mail, RefreshCw, ShieldAlert, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatEloDelta, formatWinRate, getProjectedEloGainLoss } from '../lib/elo';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';
import {
  ACCENT_THEMES,
  AVATAR_PRESETS,
  compressProfilePhotoFile,
  fetchMatchHistory,
  getAvatarGlyph,
  MAX_BIO_LEN,
  PhotoCompressionError,
  PLAYSTYLE_TAGS,
  type AccentThemeId,
  type AvatarPresetId,
  type MatchRecord,
  type PlaystyleTag,
} from '../lib/profileService';
import type { TranslationDict } from '../lib/i18n';
import {
  AchievementBadgesGrid,
  RankProgressBar,
  TierTag,
} from './ProfileBadgeSet';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
}

type AuthTab = 'login' | 'register';

const PLAYSTYLE_KEYS: Record<PlaystyleTag, keyof TranslationDict> = {
  balanced: 'playstyleBalanced',
  aggressive: 'playstyleAggressive',
  positional: 'playstylePositional',
  tactical: 'playstyleTactical',
  solid: 'playstyleSolid',
  curious: 'playstyleCurious',
};

const ACCENT_KEYS: Record<AccentThemeId, keyof TranslationDict> = {
  'club-green': 'accentClubGreen',
  'classic-amber': 'accentClassicAmber',
  'strategy-blue': 'accentStrategyBlue',
  'boss-crimson': 'accentBossCrimson',
  'slate-mono': 'accentSlateMono',
};

const AVATAR_KEYS: Record<AvatarPresetId, keyof TranslationDict> = {
  none: 'avatarNone',
  king: 'avatarKing',
  queen: 'avatarQueen',
  rook: 'avatarRook',
  bishop: 'avatarBishop',
  knight: 'avatarKnight',
  pawn: 'avatarPawn',
  denia: 'avatarDenia',
};

export function AccountModal({ open, onClose }: AccountModalProps) {
  const { t } = useLanguage();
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
  const [editBio, setEditBio] = useState('');
  const [editAvatar, setEditAvatar] = useState<AvatarPresetId>('none');
  const [editPhotoURL, setEditPhotoURL] = useState('');
  const [editPlaystyle, setEditPlaystyle] = useState<PlaystyleTag>('balanced');
  const [editAccent, setEditAccent] = useState<AccentThemeId>('club-green');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoStatus, setPhotoStatus] = useState('');
  const [avatarImgError, setAvatarImgError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const [recentMatches, setRecentMatches] = useState<MatchRecord[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState(false);

  useEffect(() => {
    if (open) {
      clearAuthError();
      setNotice('');
      setPhotoError('');
      setPhotoStatus('');
      setAvatarImgError(false);
      if (profile) {
        setEditName(profile.displayName);
        setEditBio(profile.bio);
        setEditAvatar(profile.avatarId);
        setEditPhotoURL(profile.photoURL || '');
        setEditPlaystyle(profile.playstyleTag);
        setEditAccent(profile.accentTheme);
      }
    }
  }, [open, profile, clearAuthError]);

  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    setMatchesLoading(true);
    setMatchesError(false);
    fetchMatchHistory(user.uid, 10)
      .then((rows) => {
        if (active) setRecentMatches(rows.slice(0, 10));
      })
      .catch(() => {
        if (active) setMatchesError(true);
      })
      .finally(() => {
        if (active) setMatchesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, user]);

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
          setNotice(t('accSignupNotice'));
          setPassword('');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setPhotoError('');
    setPhotoStatus('');
    try {
      const compressed = await compressProfilePhotoFile(file);
      setEditPhotoURL(compressed);
      setEditAvatar('none');
      setAvatarImgError(false);
      setPhotoStatus(t('accPhotoReadyNotice'));
    } catch (err) {
      if (err instanceof PhotoCompressionError) {
        if (err.code === 'type') setPhotoError(t('accPhotoErrType'));
        else if (err.code === 'size') setPhotoError(t('accPhotoErrSize'));
        else if (err.code === 'too_large') setPhotoError(t('accPhotoErrTooLarge'));
        else setPhotoError(t('accPhotoErrRead'));
      } else {
        setPhotoError(t('accPhotoErrRead'));
      }
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = () => {
    setEditPhotoURL('');
    setAvatarImgError(false);
    setPhotoError('');
    setPhotoStatus(t('accPhotoRemovedNotice'));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const ok = await saveProfileInfo({
        displayName: editName,
        photoURL: editPhotoURL,
        bio: editBio,
        avatarId: editAvatar,
        playstyleTag: editPlaystyle,
        accentTheme: editAccent,
      });
      if (ok) {
        setPhotoError('');
        setPhotoStatus('');
        setNotice(t('accSavedNotice'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setNotice('');
    try {
      const ok = await resendVerificationEmail();
      if (ok) setNotice(t('accResendNotice'));
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    setNotice('');
    try {
      await refreshProfile();
      setNotice(t('accRefreshNotice'));
    } finally {
      setBusy(false);
    }
  };

  const renderAvatar = (sizeClass = 'h-12 w-12 text-lg') => {
    const activeAvatarId = profile ? editAvatar : 'none';
    const activePhotoUrl = editPhotoURL;
    const glyph = getAvatarGlyph(activeAvatarId);
    if (glyph) {
      return (
        <div
          className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--accent)] font-bold text-[var(--accent-fg)]`}
          aria-hidden="true"
        >
          {glyph}
        </div>
      );
    }
    if (activePhotoUrl && !avatarImgError) {
      return (
        <img
          src={activePhotoUrl}
          alt={t('accPhotoPreviewAlt')}
          referrerPolicy="no-referrer"
          onError={() => setAvatarImgError(true)}
          className={`${sizeClass} shrink-0 rounded-full border border-[var(--border)] object-cover`}
        />
      );
    }
    return (
      <div
        className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-base font-bold text-[var(--accent-fg)]`}
      >
        {(editName || profile?.displayName || 'P').slice(0, 1).toUpperCase()}
      </div>
    );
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
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 text-[var(--ink-main)] shadow-lg sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3.5">
          <div>
            <h2 id="account-modal-title" className="font-display text-lg font-bold">
              {user ? t('accTitleSignedIn') : t('accTitleGuest')}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {user ? t('accSubSignedIn') : t('accSubGuest')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('accClose')}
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
                  {t('accEmailSetupHint', { project: FIREBASE_PROJECT_ID })}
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
            <div className="space-y-5">
              {/* Summary card */}
              <div className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3.5">
                {renderAvatar()}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate font-semibold text-[var(--ink-main)]">
                      {profile.displayName}
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--accent)]">
                      {t(PLAYSTYLE_KEYS[profile.playstyleTag])}
                    </span>
                  </div>
                  <div className="truncate text-xs text-[var(--ink-muted)]">{user.email}</div>
                  {profile.bio && (
                    <p className="text-xs leading-snug text-[var(--ink-main)]">{profile.bio}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      {profile.elo} ELO
                    </span>
                    <TierTag tier={profile.rankTier} compact />
                  </div>
                  <div className="pt-1">
                    <RankProgressBar elo={profile.elo} showDetails />
                  </div>
                  {(() => {
                    const stakes = getProjectedEloGainLoss(profile.elo, profile.elo, profile.gamesPlayed);
                    return (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--ink-muted)]">
                        <span>{t('eloStakesLabel')}</span>
                        <span className="font-mono font-bold tabular-nums">
                          <span className="text-[var(--ok)]">{formatEloDelta(stakes.winDelta)}</span>
                          <span className="mx-1 text-[var(--ink-muted)]">/</span>
                          <span className="text-[var(--err)]">{formatEloDelta(stakes.lossDelta)}</span>
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {!user.emailVerified && (
                <div className="space-y-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-page)] p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                    <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t('accVerifyTitle')}
                  </div>
                  <p className="text-[var(--ink-muted)]">{t('accVerifyDesc')}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResend()}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold hover:bg-[var(--bg-inset)] disabled:opacity-50"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('accResend')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRefresh()}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('accCheckStatus')}
                    </button>
                  </div>
                </div>
              )}

              {/* Split Elo ratings */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('accRatingTitle')}
                </h3>
                <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2.5">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">Bullet</div>
                    <div className="font-mono text-base font-bold text-[var(--ink-main)]">
                      {profile.bulletElo}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2.5">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">Blitz</div>
                    <div className="font-mono text-base font-bold text-[var(--ink-main)]">
                      {profile.blitzElo}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2.5">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">Rapid</div>
                    <div className="font-mono text-base font-bold text-[var(--ink-main)]">
                      {profile.rapidElo}
                    </div>
                  </div>
                </div>
              </div>

              {/* Record stats */}
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums sm:grid-cols-6">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2">
                  <div className="text-sm font-bold text-[var(--ok)]">{profile.wins}</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">{t('accStatWins')}</div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2">
                  <div className="text-sm font-bold text-[var(--err)]">{profile.losses}</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">{t('accStatLosses')}</div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2">
                  <div className="text-sm font-bold text-[var(--ink-main)]">{profile.draws}</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">{t('accStatDraws')}</div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2">
                  <div className="text-sm font-bold text-[var(--ink-main)]">
                    {formatWinRate(profile.wins, profile.gamesPlayed)}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">{t('accStatWinRate')}</div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2">
                  <div className="text-sm font-bold text-[var(--accent)]">
                    {profile.currentStreak}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">{t('accStatStreak')}</div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2">
                  <div className="text-sm font-bold text-[var(--ink-main)]">
                    {profile.bestStreak}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">{t('accStatBestStreak')}</div>
                </div>
              </div>

              {/* Achievement badges */}
              <AchievementBadgesGrid stats={profile} />

              {/* Profile customization form */}
              <form
                onSubmit={handleSaveProfile}
                className="space-y-3 border-t border-[var(--border)] pt-4"
              >
                <h3 className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('accCustomizeTitle')}
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">
                      {t('accFieldDisplayName')}
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">
                      {t('accFieldPlaystyle')}
                    </span>
                    <select
                      value={editPlaystyle}
                      onChange={(e) => setEditPlaystyle(e.target.value as PlaystyleTag)}
                      className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    >
                      {PLAYSTYLE_TAGS.map((tag) => (
                        <option key={tag} value={tag}>
                          {t(PLAYSTYLE_KEYS[tag])}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">
                      {t('accFieldBio')}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                      {editBio.length}/{MAX_BIO_LEN}
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={MAX_BIO_LEN}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder={t('accBioPlaceholder')}
                    className="resize-none rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <div className="space-y-2.5">
                  <span className="block text-xs font-semibold text-[var(--ink-muted)]">
                    {t('accFieldAvatar')}
                  </span>

                  <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                    {renderAvatar('h-14 w-14 text-xl')}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png, image/jpeg, image/webp"
                        onChange={(e) => void handlePhotoFileChange(e)}
                        className="hidden"
                        tabIndex={-1}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={photoBusy || busy}
                          onClick={() => fileInputRef.current?.click()}
                          title={t('accPhotoUploadBtn')}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)] disabled:opacity-50"
                        >
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          {photoBusy ? t('accPhotoProcessing') : t('accPhotoUploadBtn')}
                        </button>
                        {editPhotoURL && (
                          <button
                            type="button"
                            disabled={photoBusy || busy}
                            onClick={handleRemovePhoto}
                            title={t('accPhotoRemoveBtn')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--err)]/50 bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--err)] transition-colors hover:bg-[var(--err-soft)] disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('accPhotoRemoveBtn')}
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                        {t('accPhotoHint')}
                      </p>
                      {photoError && (
                        <p role="alert" className="text-[11px] font-medium text-[var(--err)]">
                          {photoError}
                        </p>
                      )}
                      {photoStatus && !photoError && (
                        <p role="status" className="text-[11px] font-medium text-[var(--ok)]">
                          {photoStatus}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                    {AVATAR_PRESETS.map((av) => {
                      const active = editAvatar === av.id;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => setEditAvatar(av.id)}
                          aria-pressed={active}
                          aria-label={t(AVATAR_KEYS[av.id])}
                          title={t(AVATAR_KEYS[av.id])}
                          className={`flex min-h-[38px] items-center justify-center rounded-lg border text-sm font-semibold transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                              : 'border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-main)] hover:bg-[var(--bg-inset)]'
                          }`}
                        >
                          {av.glyph || (profile.displayName.slice(0, 1).toUpperCase() || 'A')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[var(--ink-muted)]">
                    {t('accFieldAccent')}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_THEMES.map((theme) => {
                      const active = editAccent === theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => setEditAccent(theme.id)}
                          aria-pressed={active}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[var(--ink-main)] bg-[var(--bg-inset)] text-[var(--ink-main)]'
                              : 'border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-muted)] hover:text-[var(--ink-main)]'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: theme.swatch }}
                            aria-hidden="true"
                          />
                          {t(ACCENT_KEYS[theme.id])}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || photoBusy || !user.emailVerified}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {t('accSaveProfile')}
                </button>
              </form>

              {/* Last 10 Matches */}
              <div className="space-y-2 border-t border-[var(--border)] pt-4">
                <h3 className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('accHistoryTitle')}
                </h3>
                {matchesLoading ? (
                  <p className="text-xs text-[var(--ink-muted)]">{t('accHistoryLoading')}</p>
                ) : matchesError ? (
                  <p className="text-xs text-[var(--err)]">{t('accHistoryError')}</p>
                ) : recentMatches.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">{t('accHistoryEmpty')}</p>
                ) : (
                  <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--bg-page)]">
                    {recentMatches.map((m) => {
                      const resLabel =
                        m.result === 'win'
                          ? t('accResWin')
                          : m.result === 'loss'
                            ? t('accResLoss')
                            : t('accResDraw');
                      const resColor =
                        m.result === 'win'
                          ? 'text-[var(--ok)]'
                          : m.result === 'loss'
                            ? 'text-[var(--err)]'
                            : 'text-[var(--ink-muted)]';
                      return (
                        <div
                          key={m.matchId}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-[var(--ink-main)]">
                              vs {m.opponentName}{' '}
                              <span className="font-mono font-normal text-[var(--ink-muted)]">
                                ({m.opponentElo})
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              {m.timeControl.toUpperCase()} · {m.rated ? t('accRated') : t('accCasual')} · {m.movesCount} {t('accMovesUnit')}
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <div className={`font-semibold ${resColor}`}>{resLabel}</div>
                            {m.rated && (
                              <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                                {formatEloDelta(m.eloDelta)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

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
                {t('accSignOut')}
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
                {busy ? t('accProcessing') : t('accGoogle')}
              </button>

              <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--ink-muted)]">
                <span className="h-px flex-1 bg-[var(--border)]" />
                <span>{t('accOrEmail')}</span>
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>

              <div
                role="tablist"
                aria-label={t('accOrEmail')}
                className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-1"
              >
                {(
                  [
                    ['login', t('accTabLogin')],
                    ['register', t('accTabRegister')],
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
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">
                      {t('accPlayerName')}
                    </span>
                    <input
                      type="text"
                      maxLength={40}
                      required
                      value={displayNameInput}
                      onChange={(e) => setDisplayNameInput(e.target.value)}
                      placeholder={t('accPlayerNamePlaceholder')}
                      className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    />
                  </label>
                )}

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">
                    {t('accEmail')}
                  </span>
                  <input
                    type="email"
                    maxLength={254}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">
                    {t('accPassword')}
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('accPasswordPlaceholder')}
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {tab === 'login' ? t('accSubmitLogin') : t('accSubmitRegister')}
                </button>
              </form>

              <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                {t('accEmailNote')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
