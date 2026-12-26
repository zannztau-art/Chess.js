import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Megaphone,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  StepForward,
  Swords,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth, PRIMARY_ADMIN_UID } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  adminForceDeleteRoom,
  adminResetPlayerStats,
  adminUpdatePlayer,
  fetchAdminPlayers,
  fetchAdminPvpRooms,
  saveAppSettings,
  type AdminPlayerRow,
  type AdminPvpRoomRow,
  type UserRole,
} from '../lib/adminService';
import { clampElo, MAX_ELO, MIN_ELO } from '../lib/elo';
import { PlayerProfileAvatar, TierTag } from './ProfileBadgeSet';

type AdminTab = 'players' | 'rooms' | 'settings';

export type AutoPlayDelayMs = 300 | 600 | 1000;
export type AutoPlayDepth = 3 | 4 | 5 | 6;

interface AdminAutoPlayBarProps {
  isAdmin: boolean;
  userUid?: string | null;
  enabled: boolean;
  delayMs: AutoPlayDelayMs;
  depth: AutoPlayDepth;
  onToggle: (enabled: boolean) => void;
  onChangeDelay: (delayMs: AutoPlayDelayMs) => void;
  onChangeDepth: (depth: AutoPlayDepth) => void;
  onStepBestMove?: () => void;
  stepDisabled?: boolean;
  hintKey?: 'autoPlayPvpHint' | 'autoPlaySimHint';
}

export function AdminAutoPlayBar({
  isAdmin,
  userUid,
  enabled,
  delayMs,
  depth,
  onToggle,
  onChangeDelay,
  onChangeDepth,
  onStepBestMove,
  stepDisabled = false,
  hintKey,
}: AdminAutoPlayBarProps) {
  const { t } = useLanguage();
  // Hard gate: never render for non-admin accounts
  if (!isAdmin && userUid !== PRIMARY_ADMIN_UID) return null;

  return (
    <div
      role="region"
      aria-label={t('autoPlayTitle')}
      className={`space-y-2 rounded-xl border p-2.5 transition-colors ${
        enabled
          ? 'border-amber-400/60 bg-purple-950/90 text-amber-100 shadow-sm'
          : 'border-purple-500/35 bg-[var(--bg-surface)] text-[var(--ink-main)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Bot
            className={`h-3.5 w-3.5 shrink-0 ${enabled ? 'text-amber-300' : 'text-purple-600 dark:text-purple-300'}`}
            aria-hidden="true"
          />
          <span
            className={`text-[11px] font-bold tracking-wide uppercase ${
              enabled ? 'text-amber-200' : 'text-purple-700 dark:text-purple-200'
            }`}
          >
            {t('autoPlayTitle')}
          </span>
          {enabled && (
            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200 tabular-nums">
              {t('autoPlayActive')} ({delayMs}ms)
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggle(!enabled)}
          className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
            enabled
              ? 'border border-amber-300/60 bg-amber-400 text-purple-950 hover:bg-amber-300'
              : 'border border-purple-500/40 bg-purple-600 text-white hover:bg-purple-700'
          }`}
        >
          {enabled ? (
            <>
              <Pause className="h-3 w-3" aria-hidden="true" />
              {t('autoPlayTurnOff')}
            </>
          ) : (
            <>
              <Play className="h-3 w-3" aria-hidden="true" />
              {t('autoPlayTurnOn')}
            </>
          )}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <select
          value={delayMs}
          aria-label={t('autoPlaySpeedLabel')}
          onChange={(e) => onChangeDelay(Number(e.target.value) as AutoPlayDelayMs)}
          className={`min-h-[30px] min-w-0 flex-1 rounded-md border px-2 text-[11px] font-semibold focus:outline-none ${
            enabled
              ? 'border-amber-300/35 bg-purple-900/90 text-amber-100'
              : 'border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-main)]'
          }`}
        >
          <option value={300}>{t('autoPlaySpeedFast')}</option>
          <option value={600}>{t('autoPlaySpeedNormal')}</option>
          <option value={1000}>{t('autoPlaySpeedSlow')}</option>
        </select>

        <select
          value={depth}
          aria-label={t('autoPlayDepthLabel')}
          onChange={(e) => onChangeDepth(Number(e.target.value) as AutoPlayDepth)}
          className={`min-h-[30px] min-w-0 flex-1 rounded-md border px-2 text-[11px] font-semibold focus:outline-none ${
            enabled
              ? 'border-amber-300/35 bg-purple-900/90 text-amber-100'
              : 'border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-main)]'
          }`}
        >
          <option value={3}>{t('autoPlayDepthSmart')}</option>
          <option value={4}>{t('autoPlayDepthMaster')}</option>
          <option value={5}>{t('autoPlayDepthGm')}</option>
          <option value={6}>{t('autoPlayDepthMax')}</option>
        </select>

        {onStepBestMove && (
          <button
            type="button"
            disabled={stepDisabled}
            onClick={onStepBestMove}
            className={`inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border px-2.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
              enabled
                ? 'border-amber-300/45 bg-purple-800 text-amber-100 hover:bg-purple-700'
                : 'border-[var(--border-strong)] bg-[var(--bg-page)] text-[var(--ink-main)] hover:bg-[var(--bg-inset)]'
            }`}
          >
            <StepForward className="h-3 w-3" aria-hidden="true" />
            {t('autoPlayStepBtn')}
          </button>
        )}
      </div>

      {hintKey && (
        <p className={`text-[10px] leading-snug ${enabled ? 'text-amber-200/80' : 'text-[var(--ink-muted)]'}`}>
          {t(hintKey)}
        </p>
      )}
    </div>
  );
}

interface AdminPanelProps {
  onBack: () => void;
  autoPlayEnabled?: boolean;
  autoPlayDelayMs?: AutoPlayDelayMs;
  autoPlayDepth?: AutoPlayDepth;
  onToggleAutoPlay?: (enabled: boolean) => void;
  onChangeAutoPlayDelay?: (delayMs: AutoPlayDelayMs) => void;
  onChangeAutoPlayDepth?: (depth: AutoPlayDepth) => void;
  onStepBestMove?: () => void;
  onOpenSimulator?: () => void;
}

interface EditingPlayerState {
  uid: string;
  displayName: string;
  currentPeakElo: number;
  elo: string;
  bulletElo: string;
  blitzElo: string;
  rapidElo: string;
  role: UserRole;
}

function formatUpdatedTime(ms: number): string {
  if (!ms) return '-';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return new Date(ms).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminPanel({
  onBack,
  autoPlayEnabled = false,
  autoPlayDelayMs = 600,
  autoPlayDepth = 4,
  onToggleAutoPlay,
  onChangeAutoPlayDelay,
  onChangeAutoPlayDepth,
  onStepBestMove,
  onOpenSimulator,
}: AdminPanelProps) {
  const { user, isAdmin, appSettings } = useAuth();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<AdminTab>('players');

  // Players state
  const [players, setPlayers] = useState<AdminPlayerRow[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  const [playersError, setPlayersError] = useState('');
  const [playerQuery, setPlayerQuery] = useState('');
  const [editing, setEditing] = useState<EditingPlayerState | null>(null);
  const [savingPlayer, setSavingPlayer] = useState(false);
  const [confirmResetUid, setConfirmResetUid] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  // Rooms state
  const [rooms, setRooms] = useState<AdminPvpRoomRow[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState('');
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);
  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);

  // Settings state
  const [announcementEnabled, setAnnouncementEnabled] = useState(appSettings.announcementEnabled);
  const [announcementText, setAnnouncementText] = useState(appSettings.announcementText);
  const [maintenanceMode, setMaintenanceMode] = useState(appSettings.maintenanceMode);
  const [defaultInitialElo, setDefaultInitialElo] = useState(String(appSettings.defaultInitialElo));
  const [savingSettings, setSavingSettings] = useState(false);
  const settingsDirtyRef = useRef(false);

  // Feedback toast-like banner
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    // Prevent incoming Firestore snapshots from overwriting unsaved admin edits
    if (settingsDirtyRef.current) return;
    setAnnouncementEnabled(appSettings.announcementEnabled);
    setAnnouncementText(appSettings.announcementText);
    setMaintenanceMode(appSettings.maintenanceMode);
    setDefaultInitialElo(String(appSettings.defaultInitialElo));
  }, [
    appSettings.announcementEnabled,
    appSettings.announcementText,
    appSettings.maintenanceMode,
    appSettings.defaultInitialElo,
  ]);

  const showNotice = useCallback((kind: 'success' | 'error', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadPlayers = useCallback(async () => {
    if (!isAdmin) return;
    setPlayersLoading(true);
    setPlayersError('');
    try {
      const list = await fetchAdminPlayers(100);
      setPlayers(list);
    } catch (err) {
      setPlayersError(err instanceof Error ? err.message : 'Gagal memuat daftar pemain.');
    } finally {
      setPlayersLoading(false);
    }
  }, [isAdmin]);

  const loadRooms = useCallback(async () => {
    if (!isAdmin) return;
    setRoomsLoading(true);
    setRoomsError('');
    try {
      const list = await fetchAdminPvpRooms(100);
      setRooms(list);
    } catch (err) {
      setRoomsError(err instanceof Error ? err.message : 'Gagal memuat daftar meja PvP.');
    } finally {
      setRoomsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    void loadPlayers();
    void loadRooms();
  }, [isAdmin, loadPlayers, loadRooms]);

  const filteredPlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q)
    );
  }, [players, playerQuery]);

  const stats = useMemo(() => {
    const adminsCount = players.filter((p) => p.role === 'admin').length;
    const waitingRooms = rooms.filter((r) => r.status === 'waiting').length;
    const playingRooms = rooms.filter((r) => r.status === 'playing').length;
    return { totalPlayers: players.length, adminsCount, totalRooms: rooms.length, waitingRooms, playingRooms };
  }, [players, rooms]);

  // Hard access-denied gate for non-admin accounts
  if (!user || !isAdmin) {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-rose-500/30 bg-[var(--bg-surface)] p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[var(--ink-main)]">Akses Ditolak</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Halaman Admin Panel hanya dapat diakses oleh akun Administrator resmi chess.js.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          Kembali ke Lobby
        </button>
      </section>
    );
  }

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      window.setTimeout(() => setCopiedUid((prev) => (prev === uid ? null : prev)), 1800);
    } catch {
      showNotice('error', 'Tidak dapat menyalin UID ke clipboard.');
    }
  };

  const openEditPlayer = (p: AdminPlayerRow) => {
    setConfirmResetUid(null);
    setEditing({
      uid: p.uid,
      displayName: p.displayName,
      currentPeakElo: p.peakElo,
      elo: String(p.elo),
      bulletElo: String(p.bulletElo),
      blitzElo: String(p.blitzElo),
      rapidElo: String(p.rapidElo),
      role: p.uid === PRIMARY_ADMIN_UID ? 'admin' : p.role,
    });
  };

  const handleSavePlayer = async () => {
    if (!editing) return;
    const elo = clampElo(Number(editing.elo));
    const bulletElo = clampElo(Number(editing.bulletElo));
    const blitzElo = clampElo(Number(editing.blitzElo));
    const rapidElo = clampElo(Number(editing.rapidElo));
    setSavingPlayer(true);
    try {
      const updated = await adminUpdatePlayer({
        uid: editing.uid,
        currentPeakElo: editing.currentPeakElo,
        elo,
        bulletElo,
        blitzElo,
        rapidElo,
        role: editing.role,
      });
      setPlayers((prev) =>
        prev.map((row) =>
          row.uid === editing.uid
            ? {
                ...row,
                elo,
                peakElo: Math.max(row.peakElo, elo),
                bulletElo,
                blitzElo,
                rapidElo,
                rankTier: updated.rankTier,
                role: updated.role,
              }
            : row
        )
      );
      showNotice('success', `Data pemain ${editing.displayName} berhasil diperbarui.`);
      setEditing(null);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Gagal memperbarui data pemain.');
    } finally {
      setSavingPlayer(false);
    }
  };

  const handleResetStats = async (p: AdminPlayerRow) => {
    const baseElo = appSettings.defaultInitialElo;
    setSavingPlayer(true);
    try {
      await adminResetPlayerStats(p.uid, baseElo);
      setPlayers((prev) =>
        prev.map((row) =>
          row.uid === p.uid
            ? {
                ...row,
                elo: baseElo,
                peakElo: baseElo,
                bulletElo: baseElo,
                blitzElo: baseElo,
                rapidElo: baseElo,
                gamesPlayed: 0,
                wins: 0,
                losses: 0,
                draws: 0,
                currentStreak: 0,
                bestStreak: 0,
              }
            : row
        )
      );
      setConfirmResetUid(null);
      showNotice('success', `Statistik ${p.displayName} direset ke Elo ${baseElo}.`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Gagal mereset statistik pemain.');
    } finally {
      setSavingPlayer(false);
    }
  };

  const handleForceDeleteRoom = async (room: AdminPvpRoomRow) => {
    setDeletingRoomId(room.id);
    try {
      await adminForceDeleteRoom(room.id);
      setRooms((prev) => prev.filter((r) => r.id !== room.id));
      setConfirmDeleteRoomId(null);
      showNotice('success', `Meja ${room.id} (${room.name}) berhasil dihapus paksa.`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Gagal menghapus meja PvP.');
    } finally {
      setDeletingRoomId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedElo = Math.round(Number(defaultInitialElo));
    if (!Number.isFinite(parsedElo) || parsedElo < MIN_ELO || parsedElo > MAX_ELO) {
      showNotice('error', `Default Elo Awal harus antara ${MIN_ELO} sampai ${MAX_ELO}.`);
      return;
    }
    setSavingSettings(true);
    try {
      await saveAppSettings(user.uid, {
        announcementEnabled,
        announcementText,
        maintenanceMode,
        defaultInitialElo: parsedElo,
      });
      settingsDirtyRef.current = false;
      showNotice('success', 'Pengaturan global tersimpan dan langsung aktif.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan global.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            {user.uid === PRIMARY_ADMIN_UID ? 'Admin Utama' : 'Administrator'}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
            Admin Panel
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Kelola pemain, bersihkan meja PvP bermasalah, dan atur konfigurasi web secara langsung.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-center">
            <div className="font-mono text-lg font-bold text-[var(--ink-main)] tabular-nums">
              {stats.totalPlayers}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Pemain</div>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-center">
            <div className="font-mono text-lg font-bold text-[var(--accent)] tabular-nums">
              {stats.adminsCount}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Admin</div>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-center">
            <div className="font-mono text-lg font-bold text-[var(--ink-main)] tabular-nums">
              {stats.totalRooms}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Meja PvP</div>
          </div>
        </div>
      </div>

      {/* Inline feedback banner */}
      {notice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.kind === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Tutup notifikasi"
            className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Admin-Only Auto-Play Engine Panel (strictly gated by isAdmin) */}
      {onToggleAutoPlay && (
        <section
          aria-label="Kontrol Auto-Play Engine khusus Admin"
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 sm:px-5 sm:py-4 ${
            autoPlayEnabled
              ? 'border-purple-500/50 bg-purple-950/10 dark:bg-purple-950/25'
              : 'border-[var(--border)] bg-[var(--bg-surface)]'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/40 bg-purple-600/15 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-purple-700 dark:text-amber-300">
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                AUTO-PLAY ENGINE
              </span>
              {autoPlayEnabled && (
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-300">
                  ● AKTIF ({autoPlayDelayMs}ms)
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Mesin Denia otomatis memilih langkah terbaik di Simulator (berhenti saat skakmat/seri/toggle OFF). Hanya aktif untuk Admin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={autoPlayDelayMs}
              aria-label={t('autoPlaySpeedLabel')}
              onChange={(e) => onChangeAutoPlayDelay?.(Number(e.target.value) as AutoPlayDelayMs)}
              className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--ink-main)]"
            >
              <option value={300}>{t('autoPlaySpeedFast')}</option>
              <option value={600}>{t('autoPlaySpeedNormal')}</option>
              <option value={1000}>{t('autoPlaySpeedSlow')}</option>
            </select>

            <select
              value={autoPlayDepth}
              aria-label={t('autoPlayDepthLabel')}
              onChange={(e) => onChangeAutoPlayDepth?.(Number(e.target.value) as AutoPlayDepth)}
              className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--ink-main)]"
            >
              <option value={3}>{t('autoPlayDepthSmart')}</option>
              <option value={4}>{t('autoPlayDepthMaster')}</option>
              <option value={5}>{t('autoPlayDepthGm')}</option>
              <option value={6}>{t('autoPlayDepthMax')}</option>
            </select>

            <button
              type="button"
              onClick={() => onToggleAutoPlay(!autoPlayEnabled)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-colors ${
                autoPlayEnabled
                  ? 'border border-amber-500/50 bg-purple-700 text-amber-200 hover:bg-purple-800'
                  : 'bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]'
              }`}
            >
              {autoPlayEnabled ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Matikan Auto-Play
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Aktifkan Auto-Play
                </>
              )}
            </button>

            {onStepBestMove && (
              <button
                type="button"
                onClick={onStepBestMove}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
              >
                <StepForward className="h-3.5 w-3.5" aria-hidden="true" />
                Jalan 1x
              </button>
            )}

            {onOpenSimulator && (
              <button
                type="button"
                onClick={onOpenSimulator}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-purple-500/40 bg-purple-600/10 px-3 text-xs font-semibold text-purple-700 hover:bg-purple-600/20 dark:text-purple-200"
              >
                Lihat di Simulator
              </button>
            )}
          </div>
        </section>
      )}

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Menu Admin Panel"
        className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-inset)] p-1 sm:inline-flex"
      >
        {(
          [
            ['players', 'Manajemen Pemain', Users],
            ['rooms', 'Manajemen Meja PvP', Swords],
            ['settings', 'Pengaturan Web', Settings],
          ] as const
        ).map(([tabId, label, Icon]) => {
          const selected = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tabId)}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${
                selected
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-main)] shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-main)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Manajemen Pemain */}
      {activeTab === 'players' && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--ink-main)]">
                Daftar Pemain Terdaftar
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Ubah Elo Bullet/Blitz/Rapid, atur role user/admin, atau reset statistik pemain.
              </p>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={playerQuery}
                  onChange={(e) => setPlayerQuery(e.target.value)}
                  placeholder="Cari nama, email, UID..."
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-page)] pl-9 pr-3 text-sm text-[var(--ink-main)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadPlayers()}
                disabled={playersLoading}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${playersLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span className="hidden sm:inline">Muat Ulang</span>
              </button>
            </div>
          </div>

          {playersError && (
            <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              {playersError}
            </div>
          )}

          {/* Inline Editor Drawer/Card */}
          {editing && (
            <div className="mb-5 rounded-xl border-2 border-[var(--accent)]/40 bg-[var(--bg-page)] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--ink-main)]">
                    Edit Pemain: {editing.displayName}
                  </h3>
                  <p className="font-mono text-[11px] text-[var(--ink-muted)]">{editing.uid}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-inset)]"
                  aria-label="Tutup form edit"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {(
                  [
                    ['elo', 'Elo Utama'],
                    ['bulletElo', 'Bullet'],
                    ['blitzElo', 'Blitz'],
                    ['rapidElo', 'Rapid'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="block space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                      {label}
                    </span>
                    <input
                      type="number"
                      min={MIN_ELO}
                      max={MAX_ELO}
                      value={editing[field]}
                      onChange={(e) => setEditing((curr) => (curr ? { ...curr, [field]: e.target.value } : curr))}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 font-mono text-sm text-[var(--ink-main)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                ))}
                <label className="col-span-2 block space-y-1 sm:col-span-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    Role
                  </span>
                  <select
                    value={editing.role}
                    disabled={editing.uid === PRIMARY_ADMIN_UID}
                    onChange={(e) =>
                      setEditing((curr) =>
                        curr ? { ...curr, role: e.target.value === 'admin' ? 'admin' : 'user' } : curr
                      )
                    }
                    className="min-h-[38px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-sm font-semibold text-[var(--ink-main)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => void handleSavePlayer()}
                  disabled={savingPlayer}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {savingPlayer ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>
          )}

          {playersLoading && players.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--ink-muted)]">Memuat daftar pemain...</div>
          ) : filteredPlayers.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--ink-muted)]">
              Tidak ada pemain yang cocok dengan pencarian.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-inset)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    <th className="px-3 py-2.5">Pemain</th>
                    <th className="px-3 py-2.5">Email & UID</th>
                    <th className="px-3 py-2.5">Role</th>
                    <th className="px-3 py-2.5">Elo / Bullet / Blitz / Rapid</th>
                    <th className="px-3 py-2.5">Main</th>
                    <th className="px-3 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredPlayers.map((p) => {
                    const isPrimary = p.uid === PRIMARY_ADMIN_UID;
                    return (
                      <tr key={p.uid} className="hover:bg-[var(--bg-page)]">
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <PlayerProfileAvatar
                              displayName={p.displayName}
                              photoURL={p.photoURL}
                              avatarId={p.avatarId}
                              sizeClass="h-9 w-9 text-sm"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[var(--ink-main)]">
                                {p.displayName}
                              </div>
                              <TierTag tier={p.rankTier} compact />
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs font-medium text-[var(--ink-main)]">
                            {p.email || '-'}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyUid(p.uid)}
                            className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-muted)] hover:text-[var(--accent)]"
                            title="Salin UID"
                          >
                            <span>{p.uid.slice(0, 14)}...</span>
                            {copiedUid === p.uid ? (
                              <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase ${
                              p.role === 'admin'
                                ? 'border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]'
                                : 'border-[var(--border)] bg-[var(--bg-inset)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {isPrimary ? 'admin utama' : p.role}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs tabular-nums">
                          <span className="font-bold text-[var(--accent)]">{p.elo}</span>
                          <span className="mx-1.5 text-[var(--border-strong)]">|</span>
                          <span className="text-[var(--ink-muted)]">
                            {p.bulletElo} / {p.blitzElo} / {p.rapidElo}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                          {p.wins}/{p.losses}/{p.draws}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditPlayer(p)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-semibold text-[var(--ink-main)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </button>
                            {confirmResetUid === p.uid ? (
                              <>
                                <button
                                  type="button"
                                  disabled={savingPlayer}
                                  onClick={() => void handleResetStats(p)}
                                  className="min-h-[32px] rounded-md bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                >
                                  Yakin Reset
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmResetUid(null)}
                                  className="min-h-[32px] rounded-md border border-[var(--border)] px-2 text-xs text-[var(--ink-muted)]"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmResetUid(p.uid)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/5 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-500/15 dark:text-rose-300"
                              >
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                Reset
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Manajemen Meja PvP */}
      {activeTab === 'rooms' && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--ink-main)]">
                Daftar Meja PvP (pvp_rooms)
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                {stats.waitingRooms} menunggu · {stats.playingRooms} bermain ·{' '}
                {Math.max(0, stats.totalRooms - stats.waitingRooms - stats.playingRooms)} selesai
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadRooms()}
              disabled={roomsLoading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${roomsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Muat Ulang
            </button>
          </div>

          {roomsError && (
            <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              {roomsError}
            </div>
          )}

          {roomsLoading && rooms.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--ink-muted)]">Memuat meja PvP...</div>
          ) : rooms.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--ink-muted)]">
              Belum ada meja PvP tersimpan di Firestore.
            </div>
          ) : (
            <div className="space-y-2.5">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-page)] p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--accent)]">
                        #{room.id}
                      </span>
                      <span className="font-semibold text-[var(--ink-main)]">{room.name}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                          room.status === 'playing'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : room.status === 'waiting'
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : 'bg-[var(--bg-inset)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {room.status}
                      </span>
                      <span className="text-[11px] uppercase text-[var(--ink-muted)]">
                        {room.timeControl} · {room.rated ? 'Ranked' : 'Santai'}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      Putih: <strong className="text-[var(--ink-main)]">{room.whiteName || 'Kosong'}</strong> ({room.whiteElo}) · Hitam:{' '}
                      <strong className="text-[var(--ink-main)]">{room.blackName || 'Kosong'}</strong> ({room.blackElo}) ·{' '}
                      {room.movesCount} langkah · Game #{room.gameNumber} · {formatUpdatedTime(room.updatedAtMs)}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {confirmDeleteRoomId === room.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingRoomId === room.id}
                          onClick={() => void handleForceDeleteRoom(room)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {deletingRoomId === room.id ? 'Menghapus...' : 'Konfirmasi Hapus'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoomId(null)}
                          className="min-h-[36px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-muted)]"
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteRoomId(room.id)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Hapus / Tutup Meja Paksa
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Pengaturan Web (Live Config) */}
      {activeTab === 'settings' && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 sm:p-6">
          <div className="mb-5">
            <h2 className="font-display text-xl font-bold text-[var(--ink-main)]">
              Custom Pengaturan Web (Live Config)
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Perubahan disimpan ke dokumen Firestore <code className="font-mono">app_settings/global</code> dan langsung tampil ke semua pengguna.
            </p>
          </div>

          <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-6">
            {/* Banner Pengumuman */}
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-page)] p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-bold text-[var(--ink-main)]">Banner Pengumuman</div>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Tampil otomatis di halaman utama Lobby Hub ketika diaktifkan.
                    </p>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--ink-main)]">
                  <input
                    type="checkbox"
                    checked={announcementEnabled}
                    onChange={(e) => {
                      settingsDirtyRef.current = true;
                      setAnnouncementEnabled(e.target.checked);
                    }}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  {announcementEnabled ? 'Aktif' : 'Nonaktif'}
                </label>
              </div>
              <textarea
                rows={3}
                maxLength={280}
                value={announcementText}
                onChange={(e) => {
                  settingsDirtyRef.current = true;
                  setAnnouncementText(e.target.value);
                }}
                placeholder="Tulis pengumuman singkat untuk seluruh pemain (maks. 280 karakter)..."
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-main)] focus:border-[var(--accent)] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                {announcementEnabled && !announcementText.trim() ? (
                  <span className="font-medium text-amber-700 dark:text-amber-300">
                    Isi teks pengumuman agar banner tampil ke seluruh pengguna.
                  </span>
                ) : (
                  <span className="text-[var(--ink-muted)]">
                    Tampil di atas seluruh halaman &amp; dapat ditutup pengguna.
                  </span>
                )}
                <span className="text-[var(--ink-muted)] tabular-nums">
                  {announcementText.length}/280
                </span>
              </div>
            </div>

            {/* Mode Maintenance */}
            <div className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg-page)] p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-[var(--ink-main)]">Mode Maintenance</div>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Saat aktif, pengguna biasa melihat pemberitahuan pemeliharaan. Admin tetap bisa mengakses seluruh fitur dan menonaktifkannya.
                  </p>
                </div>
              </div>
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--ink-main)]">
                <input
                  type="checkbox"
                  checked={maintenanceMode}
                  onChange={(e) => {
                    settingsDirtyRef.current = true;
                    setMaintenanceMode(e.target.checked);
                  }}
                  className="h-4 w-4 accent-amber-600"
                />
                {maintenanceMode ? 'ON' : 'OFF'}
              </label>
            </div>

            {/* Default Elo Awal */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-page)] p-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-bold text-[var(--ink-main)]">
                  Default Elo Awal (Pemain Baru)
                </span>
                <p className="text-xs text-[var(--ink-muted)]">
                  Berlaku untuk pendaftaran akun baru dan saat mereset statistik pemain ({MIN_ELO}–{MAX_ELO}).
                </p>
                <input
                  type="number"
                  min={MIN_ELO}
                  max={MAX_ELO}
                  value={defaultInitialElo}
                  onChange={(e) => {
                    settingsDirtyRef.current = true;
                    setDefaultInitialElo(e.target.value);
                  }}
                  className="mt-2 min-h-[42px] w-full max-w-[180px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-base font-bold text-[var(--ink-main)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
