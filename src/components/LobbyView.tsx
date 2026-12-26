import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowUpDown,
  Award,
  BookOpen,
  Bot,
  Clock,
  Copy,
  Flag,
  History,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  evalToPercentage,
  evaluateBoard,
  formatEvalLabel,
} from '../lib/chessLogic';
import {
  calculateEloChange,
  clampElo,
  formatEloDelta,
  formatWinRate,
  getRankTier,
  INITIAL_ELO,
  TIME_CONTROL_LABELS,
  type TimeControl,
} from '../lib/elo';
import { getAutoPlayBudget, getBestDeniaMoveAsync } from '../lib/deniaEngine';
import { getOpeningCategoryColor, matchOpeningFromHistory } from '../lib/openingBook';
import { classifyPlayedMove, type MoveClassification } from '../lib/moveClassifier';
import { formatQuotaErrorMessage, isQuotaExceededError } from '../lib/firebase';
import {
  fetchLeaderboard,
  fetchMatchHistory,
  recordMatchOutcome,
  type MatchRecord,
  type PlayerProfile,
} from '../lib/profileService';
import {
  closeWaitingRoom,
  createPvpRoom,
  formatPvpFirestoreError,
  joinPvpRoom,
  normalizeRoomCode,
  rematchPvpRoom,
  resignPvpRoom,
  sendPvpChatMessage,
  submitPvpMove,
  subscribeLobbyRooms,
  subscribePvpMessages,
  subscribePvpRoom,
  type FirestoreConnectionState,
} from '../lib/pvpFirestore';
import type { PublicRoomState, RoomChatEntry, SeatRole } from '../lib/pvpLobbyLogic';
import { useAuth, PRIMARY_ADMIN_UID } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { AdminAutoPlayBar, type AutoPlayDelayMs, type AutoPlayDepth } from './AdminPanel';
import { ChessBoard, type ActiveAnimation } from './ChessBoard';
import { FlipBoardStage } from './FlipBoardStage';
import { ScoresheetPanel } from './ScoresheetPanel';
import { MatchOutcomeOverlay, type MatchOutcomeKind } from './MatchOutcomeOverlay';
import {
  AchievementBadgesGrid,
  FeaturedBadgeInline,
  PlayerProfileAvatar,
  PlayerProfileStrip,
  TierTag,
} from './ProfileBadgeSet';
import { PromotionModal } from './PromotionModal';

interface LobbyViewProps {
  initialRoomCode?: string;
  initialTab?: LobbyTab;
  onOpenAccount: () => void;
  autoPlayEnabled?: boolean;
  autoPlayDelayMs?: AutoPlayDelayMs;
  autoPlayDepth?: AutoPlayDepth;
  onToggleAutoPlay?: (enabled: boolean) => void;
  onChangeAutoPlayDelay?: (delayMs: AutoPlayDelayMs) => void;
  onChangeAutoPlayDepth?: (depth: AutoPlayDepth) => void;
}

const SESSION_ROOM_KEY = 'chess_js_pvp_session';
const PLAYER_NAME_KEY = 'chess_js_pvp_name';
const AUTO_MATCH_WAIT_SECONDS = 60;
const AUTO_BOT_NAMES = [
  'Raka Pratama',
  'Nadia Kusuma',
  'Bima Saputra',
  'Tari Wijaya',
  'Dimas Hakim',
  'Sari Lestari',
  'Arif Hidayat',
  'Citra Maharani',
  'Fajar Nugroho',
  'Lina Permata',
];

function isBotUid(uid?: string | null): boolean {
  return Boolean(uid && uid.startsWith('auto_bot_'));
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

type ConnectionState = FirestoreConnectionState;
type LobbyTab = 'rooms' | 'leaderboard' | 'history';
type RoomRightTab = 'chat' | 'scoresheet';
type RatedFilter = 'all' | 'rated' | 'casual';
type TimeFilter = 'all' | TimeControl;
type ClockPresetId = 'unlimited' | '1+0' | '3+2' | '10+0' | 'stopwatch';

const CLOCK_PRESETS: Record<ClockPresetId, { baseMs: number; incMs: number; countUp: boolean }> = {
  unlimited: { baseMs: 0, incMs: 0, countUp: false },
  '1+0': { baseMs: 60_000, incMs: 0, countUp: false },
  '3+2': { baseMs: 180_000, incMs: 2_000, countUp: false },
  '10+0': { baseMs: 600_000, incMs: 0, countUp: false },
  stopwatch: { baseMs: 0, incMs: 0, countUp: true },
};

function formatClockMs(ms: number, preset: ClockPresetId): string {
  if (preset === 'unlimited') return '∞';
  const clamped = Math.max(0, ms);
  const totalSec = preset === 'stopwatch' ? Math.floor(clamped / 1000) : Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function LobbyView({
  initialRoomCode,
  initialTab = 'rooms',
  onOpenAccount,
  autoPlayEnabled = false,
  autoPlayDelayMs = 600,
  autoPlayDepth = 4,
  onToggleAutoPlay,
  onChangeAutoPlayDelay,
  onChangeAutoPlayDepth,
}: LobbyViewProps) {
  const { authReady, user, profile, isAdmin, setLocalProfile } = useAuth();
  const { t } = useLanguage();
  const canUseAutoPlay = isAdmin || user?.uid === PRIMARY_ADMIN_UID;

  const timeControlLabel = useCallback(
    (tc: TimeControl): string => {
      if (tc === 'classic') return t('pvpTimeClassic');
      if (tc === 'unlimited') return t('pvpTimeUnlimited');
      return TIME_CONTROL_LABELS[tc];
    },
    [t]
  );

  const mountedRef = useRef(true);
  const chatLogRef = useRef<HTMLDivElement>(null);
  const animIdRef = useRef(1);
  const didAutoJoinRef = useRef(false);
  const recordedMatchesRef = useRef<Set<string>>(new Set());
  const prevHistoryLenRef = useRef<number>(0);
  const activeRoomRef = useRef<PublicRoomState | null>(null);
  const lobbyUnsubRef = useRef<(() => void) | null>(null);

  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>(initialTab);
  const [rooms, setRooms] = useState<PublicRoomState[]>([]);
  const [activeRoom, setActiveRoom] = useState<PublicRoomState | null>(null);
  const [activeRoomIdState, setActiveRoomIdState] = useState<string>('');
  const [seat, setSeat] = useState<SeatRole | null>(null);
  const [roomChat, setRoomChat] = useState<RoomChatEntry[]>([]);
  const [errorBanner, setErrorBanner] = useState('');
  const [noticeText, setNoticeText] = useState('');
  const [matchSaveNote, setMatchSaveNote] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  // Leaderboard & History state
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState('');
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  // Form states
  const [playerName, setPlayerName] = useState(() => {
    try {
      return sessionStorage.getItem(PLAYER_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [roomName, setRoomName] = useState('');
  const [preferredColor, setPreferredColor] = useState<'random' | 'w' | 'b'>('random');
  const [roomRated, setRoomRated] = useState(true);
  const [timeControl, setTimeControl] = useState<TimeControl>('rapid');
  const [joinCode, setJoinCode] = useState((initialRoomCode || '').toUpperCase());
  const [chatInput, setChatInput] = useState('');
  const [roomTab, setRoomTab] = useState<RoomRightTab>('chat');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [ratedFilter, setRatedFilter] = useState<RatedFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');

  // Board interaction states for live room
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Move[]>([]);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square; color: 'w' | 'b' } | null>(null);
  const [activeAnim, setActiveAnim] = useState<ActiveAnimation | null>(null);

  // 60-second Auto-Match Bot state (keeps room rated!)
  const [waitSecondsLeft, setWaitSecondsLeft] = useState<number>(AUTO_MATCH_WAIT_SECONDS);
  const [isBotMatch, setIsBotMatch] = useState(false);
  const [botThinking, setBotThinking] = useState(false);
  const botGameRef = useRef<Chess | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const botUidRef = useRef<string>('');
  const [moveQualities, setMoveQualities] = useState<Record<number, MoveClassification>>({});
  const classifyTokenRef = useRef(0);

  // Admin-only PvP Auto-Play guards (strictly runs only on admin's own turn)
  const pvpAutoTimerRef = useRef<number | null>(null);
  const pvpAutoReqIdRef = useRef(0);
  const pvpAutoThinkingRef = useRef(false);
  const [pvpAutoThinking, setPvpAutoThinking] = useState(false);
  const sendMoveRef = useRef<(from: Square, to: Square, promotion?: PieceSymbol) => void>(() => {});
  const autoPlayEnabledRef = useRef(autoPlayEnabled);
  autoPlayEnabledRef.current = autoPlayEnabled;
  const autoPlayDelayMsRef = useRef(autoPlayDelayMs);
  autoPlayDelayMsRef.current = autoPlayDelayMs;
  const autoPlayDepthRef = useRef(autoPlayDepth);
  autoPlayDepthRef.current = autoPlayDepth;
  const canUseAutoPlayRef = useRef(canUseAutoPlay);
  canUseAutoPlayRef.current = canUseAutoPlay;
  const onToggleAutoPlayRef = useRef(onToggleAutoPlay);
  onToggleAutoPlayRef.current = onToggleAutoPlay;

  // Chess Clock / Stopwatch state (default: unlimited)
  const [clockPreset, setClockPreset] = useState<ClockPresetId>('unlimited');
  const [whiteClockMs, setWhiteClockMs] = useState(0);
  const [blackClockMs, setBlackClockMs] = useState(0);
  const [timeoutWinner, setTimeoutWinner] = useState<'w' | 'b' | null>(null);
  const clockLastTickRef = useRef<number>(Date.now());
  const prevClockPlyRef = useRef<number>(0);
  const prevClockRoomKeyRef = useRef<string>('');
  const timeoutHandledRef = useRef<boolean>(false);

  const resetPvpClocks = useCallback((preset: ClockPresetId = clockPreset) => {
    const cfg = CLOCK_PRESETS[preset];
    setWhiteClockMs(cfg.baseMs);
    setBlackClockMs(cfg.baseMs);
    setTimeoutWinner(null);
    timeoutHandledRef.current = false;
    clockLastTickRef.current = Date.now();
    prevClockPlyRef.current = activeRoomRef.current?.history.length ?? 0;
  }, [clockPreset]);

  const cancelPvpAutoPlay = useCallback(() => {
    pvpAutoReqIdRef.current++;
    pvpAutoThinkingRef.current = false;
    setPvpAutoThinking(false);
    if (pvpAutoTimerRef.current) {
      window.clearTimeout(pvpAutoTimerRef.current);
      pvpAutoTimerRef.current = null;
    }
  }, []);

  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const userRef = useRef(user);
  userRef.current = user;
  activeRoomRef.current = activeRoom;

  useEffect(() => {
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
      cancelPvpAutoPlay();
    };
  }, [cancelPvpAutoPlay]);

  const schedulePvpMoveClassification = useCallback(
    (fenBefore: string, playedSan: string, historyAfter: string[]) => {
      const plyIndex = historyAfter.length - 1;
      if (plyIndex < 0) return;
      const epoch = classifyTokenRef.current;
      window.setTimeout(() => {
        if (epoch !== classifyTokenRef.current) return;
        try {
          const result = classifyPlayedMove({
            fenBefore,
            playedSan,
            historyAfter,
            depth: 3,
          });
          if (epoch !== classifyTokenRef.current) return;
          setMoveQualities((prev) => ({ ...prev, [plyIndex]: result }));
        } catch {
          // Ignore transient classification error
        }
      }, 30);
    },
    []
  );

  // Sync display name from account profile when signed in
  useEffect(() => {
    if (profile?.displayName) {
      setPlayerName(profile.displayName);
    }
  }, [profile?.displayName]);

  useEffect(() => {
    try {
      if (playerName.trim()) {
        sessionStorage.setItem(PLAYER_NAME_KEY, playerName.trim());
      }
    } catch {
      // Ignore storage errors
    }
  }, [playerName]);

  useEffect(() => {
    if (chatLogRef.current) {
      chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
    }
  }, [roomChat.length]);

  const showNotice = useCallback((msg: string) => {
    setNoticeText(msg);
    window.setTimeout(() => {
      if (mountedRef.current) setNoticeText((cur) => (cur === msg ? '' : cur));
    }, 2800);
  }, []);

  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const lastOutcomeKeyRef = useRef('');

  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'finished') {
      setOutcomeOpen(false);
      return;
    }
    const key = `${activeRoom.id}:${activeRoom.gameNumber}`;
    if (lastOutcomeKeyRef.current !== key) {
      lastOutcomeKeyRef.current = key;
      setOutcomeOpen(true);
    }
  }, [activeRoom?.id, activeRoom?.gameNumber, activeRoom?.status]);

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError('');
    try {
      const rows = await fetchLeaderboard(50);
      if (mountedRef.current) setLeaderboard(rows);
    } catch (err) {
      if (mountedRef.current) {
        setLeaderboardError(
          isQuotaExceededError(err) ? formatQuotaErrorMessage() : t('pvpLbError')
        );
      }
    } finally {
      if (mountedRef.current) setLeaderboardLoading(false);
    }
  }, [t]);

  const loadMatchHistory = useCallback(async (uid: string) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const rows = await fetchMatchHistory(uid, 30);
      if (mountedRef.current) setMatchHistory(rows);
    } catch (err) {
      if (mountedRef.current) {
        setHistoryError(
          isQuotaExceededError(err) ? formatQuotaErrorMessage() : t('pvpHistError')
        );
      }
    } finally {
      if (mountedRef.current) setHistoryLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (lobbyTab === 'leaderboard' && authReady) {
      void loadLeaderboard();
    }
  }, [lobbyTab, authReady, loadLeaderboard]);

  useEffect(() => {
    if (lobbyTab === 'history' && authReady && user?.uid) {
      void loadMatchHistory(user.uid);
    }
  }, [lobbyTab, authReady, user?.uid, loadMatchHistory]);

  const attachLobbyListener = useCallback(() => {
    if (lobbyUnsubRef.current) {
      lobbyUnsubRef.current();
      lobbyUnsubRef.current = null;
    }
    setErrorBanner('');
    lobbyUnsubRef.current = subscribeLobbyRooms(
      (nextRooms) => {
        if (!mountedRef.current) return;
        setRooms(nextRooms);
      },
      (state) => {
        if (!mountedRef.current) return;
        setConnState(state);
      },
      (message) => {
        if (!mountedRef.current) return;
        setErrorBanner(message);
      }
    );
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (activeRoomIdState && !isBotMatch) {
      if (lobbyUnsubRef.current) {
        lobbyUnsubRef.current();
        lobbyUnsubRef.current = null;
      }
      return;
    }
    if (isBotMatch) return;
    attachLobbyListener();
    return () => {
      if (lobbyUnsubRef.current) {
        lobbyUnsubRef.current();
        lobbyUnsubRef.current = null;
      }
    };
  }, [activeRoomIdState, isBotMatch, attachLobbyListener]);

  // Restore saved room session or prefill room invite code
  useEffect(() => {
    if (!authReady || didAutoJoinRef.current) return;
    didAutoJoinRef.current = true;

    try {
      const savedRaw = sessionStorage.getItem(SESSION_ROOM_KEY);
      if (savedRaw) {
        const saved = JSON.parse(savedRaw) as { roomId?: string };
        const cleanSaved = saved.roomId ? normalizeRoomCode(saved.roomId) : '';
        if (cleanSaved && user?.uid) {
          void joinPvpRoom({
            roomId: cleanSaved,
            uid: user.uid,
            playerName: profileRef.current?.displayName || playerNameRef.current.trim() || 'Pemain',
            elo: profileRef.current?.elo ?? INITIAL_ELO,
          })
            .then((res) => {
              if (!mountedRef.current) return;
              prevHistoryLenRef.current = res.room.history.length;
              setActiveRoom(res.room);
              setActiveRoomIdState(res.room.id);
              setSeat(res.seat);
              setMatchSaveNote('');
            })
            .catch(() => {
              try {
                sessionStorage.removeItem(SESSION_ROOM_KEY);
              } catch {
                // Ignore storage errors
              }
            });
          return;
        }
      }
    } catch {
      try {
        sessionStorage.removeItem(SESSION_ROOM_KEY);
      } catch {
        // Ignore storage errors
      }
    }

    if (initialRoomCode) {
      setJoinCode(normalizeRoomCode(initialRoomCode));
    }
  }, [authReady, initialRoomCode, user?.uid]);

  // Real-time room & chat listeners while inside a human room
  useEffect(() => {
    if (!activeRoomIdState || isBotMatch) return;

    const unsubRoom = subscribePvpRoom(
      activeRoomIdState,
      (nextRoom) => {
        if (!mountedRef.current) return;
        if (!nextRoom) {
          setErrorBanner(t('pvpErrRoomClosed'));
          setActiveRoom(null);
          setActiveRoomIdState('');
          setSeat(null);
          setRoomChat([]);
          prevHistoryLenRef.current = 0;
          try {
            sessionStorage.removeItem(SESSION_ROOM_KEY);
          } catch {
            // Ignore
          }
          return;
        }

        // Trigger piece move animation when a new move lands from Firestore
        if (
          nextRoom.lastMove &&
          nextRoom.history.length > prevHistoryLenRef.current &&
          nextRoom.history.length > 0
        ) {
          const san = nextRoom.history[nextRoom.history.length - 1];
          const animMove = {
            from: nextRoom.lastMove.from,
            to: nextRoom.lastMove.to,
            color: nextRoom.turn === 'w' ? 'b' : 'w',
            san,
            piece: 'p',
            flags: 'n',
            before: nextRoom.fen,
            after: nextRoom.fen,
            lan: `${nextRoom.lastMove.from}${nextRoom.lastMove.to}`,
          } as Move;
          const token = animIdRef.current++;
          setActiveAnim({ move: animMove, token });
          window.setTimeout(() => {
            if (mountedRef.current) setActiveAnim(null);
          }, 250);
        }
        prevHistoryLenRef.current = nextRoom.history.length;

        // Keep seat synchronized (including color swap on rematch!)
        const currentUid = userRef.current?.uid || '';
        if (currentUid) {
          if (nextRoom.players.w?.uid === currentUid) {
            setSeat('w');
          } else if (nextRoom.players.b?.uid === currentUid) {
            setSeat('b');
          } else {
            setSeat('spectator');
          }
        } else {
          setSeat('spectator');
        }

        setActiveRoom(nextRoom);
        setSelectedSquare(null);
        setLegalTargets([]);
      },
      (state) => {
        if (!mountedRef.current) return;
        setConnState(state);
      },
      (message) => {
        if (!mountedRef.current) return;
        setErrorBanner(message);
      }
    );

    const unsubChat = subscribePvpMessages(
      activeRoomIdState,
      (entries) => {
        if (!mountedRef.current) return;
        setRoomChat(entries);
      },
      (message) => {
        if (!mountedRef.current) return;
        setErrorBanner(message);
      }
    );

    return () => {
      unsubRoom();
      unsubChat();
    };
  }, [activeRoomIdState, isBotMatch, t]);

  // Auto-record finished match once for signed-in, verified players
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'finished') return;
    if (seat !== 'w' && seat !== 'b') return;
    if (!user || !user.emailVerified || !profile) {
      if (activeRoom.rated) {
        setMatchSaveNote(t('pvpNeedVerifySave'));
      }
      return;
    }
    const opponent = seat === 'w' ? activeRoom.players.b : activeRoom.players.w;
    if (!opponent) return;

    const matchId = `${activeRoom.id}_g${activeRoom.gameNumber}_${user.uid}`;
    if (recordedMatchesRef.current.has(matchId)) return;
    recordedMatchesRef.current.add(matchId);

    const outcome: 'win' | 'loss' | 'draw' =
      activeRoom.winner === 'd' || activeRoom.winner === null
        ? 'draw'
        : activeRoom.winner === seat
          ? 'win'
          : 'loss';

    const serverDelta = activeRoom.eloSummary
      ? seat === 'w'
        ? activeRoom.eloSummary.whiteDelta
        : activeRoom.eloSummary.blackDelta
      : 0;

    setMatchSaveNote(t('pvpSavingMatch'));
    void recordMatchOutcome({
      uid: user.uid,
      matchId,
      roomId: activeRoom.id,
      opponentName: opponent.name,
      opponentUid: opponent.uid || '',
      opponentElo: opponent.elo,
      playerColor: seat,
      result: outcome,
      resultText: activeRoom.resultText || t('pvpGameFinished'),
      rated: activeRoom.rated,
      timeControl: activeRoom.timeControl,
      pgn: activeRoom.pgn,
      movesCount: activeRoom.history.length,
      serverEloDelta: serverDelta,
    })
      .then((res) => {
        if (!mountedRef.current) return;
        if (res.profile) {
          setLocalProfile(res.profile);
        }
        if (res.saved) {
          setMatchSaveNote(
            activeRoom.rated
              ? t('pvpSavedRated', { delta: formatEloDelta(res.eloDelta) })
              : t('pvpSavedCasual')
          );
        } else {
          setMatchSaveNote(t('pvpAlreadySaved'));
        }
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        setMatchSaveNote(
          isQuotaExceededError(err) ? formatQuotaErrorMessage() : t('pvpSaveFailed')
        );
      });
  }, [activeRoom, seat, user, profile, setLocalProfile, t]);

  const game = useMemo(() => {
    if (!activeRoom) return new Chess();
    try {
      return new Chess(activeRoom.fen);
    } catch {
      return new Chess();
    }
  }, [activeRoom]);

  const board = game.board();
  const evalScore = evaluateBoard(game);
  const evalLabel = formatEvalLabel(evalScore);
  const evalPercent = evalToPercentage(evalScore);
  const openingMatch = activeRoom ? matchOpeningFromHistory(activeRoom.history) : null;
  const lastMoveBadge =
    activeRoom && activeRoom.history.length > 0
      ? (moveQualities[activeRoom.history.length - 1] ?? null)
      : null;
  const isMyTurn = Boolean(
    activeRoom &&
      activeRoom.status === 'playing' &&
      (seat === 'w' || seat === 'b') &&
      activeRoom.turn === seat &&
      !botThinking
  );
  const [manualFlipOffset, setManualFlipOffset] = useState(false);
  const [isBoardFlipping, setIsBoardFlipping] = useState(false);
  const activeRoomId = activeRoom?.id ?? '';

  useEffect(() => {
    setManualFlipOffset(false);
  }, [activeRoomId]);

  const flipped = manualFlipOffset ? seat !== 'b' : seat === 'b';

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((r) => {
      if (ratedFilter === 'rated' && !r.rated) return false;
      if (ratedFilter === 'casual' && r.rated) return false;
      if (timeFilter !== 'all' && r.timeControl !== timeFilter) return false;
      if (q) {
        const hay = [r.name, r.id, r.players.w?.name || '', r.players.b?.name || '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rooms, ratedFilter, timeFilter, searchQuery]);

  const requireVerifiedUser = (): { uid: string; displayName: string; elo: number } | null => {
    if (!user || !user.emailVerified) {
      setErrorBanner(t('pvpErrNeedAuth'));
      if (!user) onOpenAccount();
      return null;
    }
    return {
      uid: user.uid,
      displayName: playerName.trim() || profile?.displayName || user.displayName || 'Pemain',
      elo: profile?.elo ?? INITIAL_ELO,
    };
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const actor = requireVerifiedUser();
    if (!actor || busyAction) return;
    setErrorBanner('');
    setBusyAction(true);
    void createPvpRoom({
      uid: actor.uid,
      playerName: actor.displayName,
      elo: actor.elo,
      name: roomName.trim(),
      preferredColor,
      rated: roomRated,
      timeControl,
    })
      .then((res) => {
        if (!mountedRef.current) return;
        prevHistoryLenRef.current = 0;
        setActiveRoom(res.room);
        setActiveRoomIdState(res.room.id);
        setSeat(res.seat);
        setRoomChat([]);
        setMatchSaveNote('');
        setRoomName('');
        try {
          sessionStorage.setItem(SESSION_ROOM_KEY, JSON.stringify({ roomId: res.room.id }));
        } catch {
          // Ignore storage errors
        }
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        setErrorBanner(formatPvpFirestoreError(err, t('pvpErrCreate')));
      })
      .finally(() => {
        if (mountedRef.current) setBusyAction(false);
      });
  };

  const handleJoinRoom = (code: string) => {
    const clean = normalizeRoomCode(code);
    if (!clean) {
      setErrorBanner(t('pvpErrNeedCode'));
      return;
    }
    if (busyAction) return;
    setErrorBanner('');
    setBusyAction(true);

    const canSit = Boolean(user && user.emailVerified);
    void joinPvpRoom({
      roomId: clean,
      uid: canSit && user ? user.uid : '',
      playerName: playerName.trim() || profile?.displayName || user?.displayName || 'Pemain',
      elo: profile?.elo ?? INITIAL_ELO,
    })
      .then((res) => {
        if (!mountedRef.current) return;
        prevHistoryLenRef.current = res.room.history.length;
        setActiveRoom(res.room);
        setActiveRoomIdState(res.room.id);
        setSeat(res.seat);
        setRoomChat([]);
        setMatchSaveNote('');
        if (!canSit && res.seat === 'spectator' && res.room.status === 'waiting') {
          showNotice(t('pvpNeedAuthToSit'));
        }
        try {
          sessionStorage.setItem(SESSION_ROOM_KEY, JSON.stringify({ roomId: res.room.id }));
        } catch {
          // Ignore storage errors
        }
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        setErrorBanner(formatPvpFirestoreError(err, t('pvpErrJoin')));
      })
      .finally(() => {
        if (mountedRef.current) setBusyAction(false);
      });
  };

  const triggerBotReply = useCallback(
    (roomSnapshot: PublicRoomState, humanSeat: 'w' | 'b') => {
      const botSeat: 'w' | 'b' = humanSeat === 'w' ? 'b' : 'w';
      const g = botGameRef.current;
      if (!g || g.isGameOver() || g.turn() !== botSeat) return;

      const botElo = roomSnapshot.players[botSeat]?.elo ?? INITIAL_ELO;
      const depth = botElo < 1100 ? 1 : botElo < 1450 ? 2 : botElo < 1850 ? 3 : 4;
      setBotThinking(true);
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
      botTimerRef.current = window.setTimeout(async () => {
        if (!mountedRef.current || !botGameRef.current || botGameRef.current.isGameOver()) {
          setBotThinking(false);
          return;
        }
        const gameInst = botGameRef.current;
        const fenBefore = gameInst.fen();
        const historyBefore = gameInst.history();
        const deniaRes = await getBestDeniaMoveAsync(fenBefore, {
          depth,
          maxMs: botElo >= 1850 ? 600 : 350,
          maxNodes: botElo >= 1850 ? 32000 : 12000,
          history: historyBefore,
          useOpeningBook: true,
          shouldAbort: () => !mountedRef.current || !botGameRef.current || botGameRef.current.isGameOver(),
        });
        if (!mountedRef.current || !botGameRef.current || botGameRef.current.isGameOver()) {
          setBotThinking(false);
          return;
        }
        setBotThinking(false);
        if (!deniaRes) return;
        const mv = gameInst.move(deniaRes.move);
        const historyAfter = gameInst.history();
        schedulePvpMoveClassification(fenBefore, mv.san, historyAfter);

        const token = animIdRef.current++;
        setActiveAnim({ move: mv, token });
        window.setTimeout(() => {
          if (mountedRef.current) setActiveAnim(null);
        }, 250);

        let status: PublicRoomState['status'] = 'playing';
        let winner: PublicRoomState['winner'] = null;
        let resultText = '';
        let eloSummary: PublicRoomState['eloSummary'] = null;

        if (gameInst.isGameOver()) {
          status = 'finished';
          if (gameInst.isCheckmate()) {
            winner = botSeat;
            resultText =
              botSeat === 'w'
                ? 'Skakmat! Putih (Bot) menang.'
                : 'Skakmat! Hitam (Bot) menang.';
          } else {
            winner = 'd';
            resultText = gameInst.isStalemate() ? 'Seri (Pat / Stalemate).' : 'Permainan berakhir Seri.';
          }
          if (roomSnapshot.rated && roomSnapshot.players.w && roomSnapshot.players.b) {
            const eloRes = calculateEloChange({
              whiteElo: roomSnapshot.players.w.elo,
              blackElo: roomSnapshot.players.b.elo,
              outcome: winner,
              whiteGames: humanSeat === 'w' ? profileRef.current?.gamesPlayed ?? 0 : 15,
              blackGames: humanSeat === 'b' ? profileRef.current?.gamesPlayed ?? 0 : 15,
            });
            eloSummary = {
              whiteBefore: roomSnapshot.players.w.elo,
              whiteAfter: eloRes.whiteNew,
              whiteDelta: eloRes.whiteDelta,
              blackBefore: roomSnapshot.players.b.elo,
              blackAfter: eloRes.blackNew,
              blackDelta: eloRes.blackDelta,
            };
          }
        }

        setActiveRoom((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            status,
            fen: gameInst.fen(),
            pgn: gameInst.pgn() || '*',
            history: historyAfter,
            turn: gameInst.turn(),
            inCheck: gameInst.inCheck(),
            lastMove: { from: mv.from, to: mv.to },
            winner,
            resultText,
            eloSummary,
          };
        });
      }, 520 + Math.floor(Math.random() * 480));
    },
    [schedulePvpMoveClassification]
  );

  const startBotAutoMatch = useCallback(() => {
    const current = activeRoomRef.current;
    if (!current || current.status !== 'waiting') return;
    const humanSeat: 'w' | 'b' = current.players.w ? 'w' : 'b';
    const botSeat: 'w' | 'b' = humanSeat === 'w' ? 'b' : 'w';
    const humanPlayer = current.players[humanSeat];
    if (!humanPlayer) return;

    // Delete waiting room from Firestore immediately so no stale table hangs in lobby
    if (userRef.current?.uid) {
      void closeWaitingRoom(current.id, userRef.current.uid);
    }
    try {
      sessionStorage.removeItem(SESSION_ROOM_KEY);
    } catch {
      // Ignore storage errors
    }

    const botName = AUTO_BOT_NAMES[Math.floor(Math.random() * AUTO_BOT_NAMES.length)];
    const eloOffset = Math.floor(Math.random() * 91) - 45;
    const botElo = clampElo(humanPlayer.elo + eloOffset);
    const botUid = `auto_bot_${current.id}`;
    botUidRef.current = botUid;

    const botInfo = {
      uid: botUid,
      name: botName,
      elo: botElo,
      rankTier: getRankTier(botElo),
      connected: true,
    };

    const g = new Chess();
    botGameRef.current = g;
    classifyTokenRef.current++;
    setMoveQualities({});
    setIsBotMatch(true);
    setSeat(humanSeat);
    setRoomChat([
      {
        id: `bot_hi_${Date.now()}`,
        senderName: `${botName} (Bot)`,
        seat: botSeat,
        text: `Halo ${humanPlayer.name}! Tidak ada lawan dalam 60 detik, saya (${botElo} ELO) siap bermain ${current.rated ? 'ranked' : 'kasual'} melawan Anda. Semoga beruntung!`,
        timestamp: Date.now(),
      },
    ]);

    const nextRoom: PublicRoomState = {
      ...current,
      status: 'playing',
      rated: current.rated, // Keep rated flag so ELO updates just like PvP
      fen: g.fen(),
      pgn: '*',
      history: [],
      turn: 'w',
      inCheck: false,
      lastMove: null,
      winner: null,
      resultText: '',
      eloSummary: null,
      players: {
        w: humanSeat === 'w' ? humanPlayer : botInfo,
        b: humanSeat === 'b' ? humanPlayer : botInfo,
      },
    };
    setActiveRoom(nextRoom);
    setActiveRoomIdState(current.id);
    showNotice(`Dipasangkan dengan ${botName} (Bot · ${botElo} ELO)`);

    if (humanSeat === 'b') {
      triggerBotReply(nextRoom, humanSeat);
    }
  }, [showNotice, triggerBotReply]);

  // 60-second waiting room countdown timer -> auto-match with equal-level rated Bot
  const isWaitingAsHost = Boolean(
    activeRoom &&
      !isBotMatch &&
      activeRoom.status === 'waiting' &&
      (seat === 'w' || seat === 'b')
  );

  useEffect(() => {
    if (!isWaitingAsHost) {
      setWaitSecondsLeft(AUTO_MATCH_WAIT_SECONDS);
      return;
    }
    setWaitSecondsLeft(AUTO_MATCH_WAIT_SECONDS);
    const intervalId = window.setInterval(() => {
      setWaitSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [isWaitingAsHost, activeRoomId]);

  useEffect(() => {
    if (isWaitingAsHost && waitSecondsLeft === 0) {
      startBotAutoMatch();
    }
  }, [isWaitingAsHost, waitSecondsLeft, startBotAutoMatch]);

  const handleLeaveRoom = () => {
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    cancelPvpAutoPlay();
    classifyTokenRef.current++;
    setMoveQualities({});
    setBotThinking(false);
    const current = activeRoomRef.current;
    if (
      !isBotMatch &&
      current &&
      user?.uid &&
      current.status === 'waiting' &&
      ((current.players.w?.uid === user.uid && !current.players.b) ||
        (current.players.b?.uid === user.uid && !current.players.w))
    ) {
      void closeWaitingRoom(current.id, user.uid);
    }
    botGameRef.current = null;
    setIsBotMatch(false);
    setActiveRoom(null);
    setActiveRoomIdState('');
    setSeat(null);
    setRoomChat([]);
    setSelectedSquare(null);
    setLegalTargets([]);
    setMatchSaveNote('');
    prevHistoryLenRef.current = 0;
    resetPvpClocks();
    try {
      sessionStorage.removeItem(SESSION_ROOM_KEY);
    } catch {
      // Ignore
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  };

  const sendMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (!activeRoom || !user?.uid) return;
    setSelectedSquare(null);
    setLegalTargets([]);
    setErrorBanner('');

    if (isBotMatch && botGameRef.current && (seat === 'w' || seat === 'b')) {
      const g = botGameRef.current;
      const fenBefore = g.fen();
      const mv = g.move({ from, to, promotion });
      if (!mv) return;
      const historyAfter = g.history();
      schedulePvpMoveClassification(fenBefore, mv.san, historyAfter);

      const token = animIdRef.current++;
      setActiveAnim({ move: mv, token });
      window.setTimeout(() => {
        if (mountedRef.current) setActiveAnim(null);
      }, 250);

      let status: PublicRoomState['status'] = 'playing';
      let winner: PublicRoomState['winner'] = null;
      let resultText = '';
      let eloSummary: PublicRoomState['eloSummary'] = null;

      if (g.isGameOver()) {
        status = 'finished';
        if (g.isCheckmate()) {
          winner = seat;
          resultText = seat === 'w' ? 'Skakmat! Putih menang.' : 'Skakmat! Hitam menang.';
        } else {
          winner = 'd';
          resultText = g.isStalemate() ? 'Seri (Pat / Stalemate).' : 'Permainan berakhir Seri.';
        }
        if (activeRoom.rated && activeRoom.players.w && activeRoom.players.b) {
          const eloRes = calculateEloChange({
            whiteElo: activeRoom.players.w.elo,
            blackElo: activeRoom.players.b.elo,
            outcome: winner,
            whiteGames: seat === 'w' ? profileRef.current?.gamesPlayed ?? 0 : 15,
            blackGames: seat === 'b' ? profileRef.current?.gamesPlayed ?? 0 : 15,
          });
          eloSummary = {
            whiteBefore: activeRoom.players.w.elo,
            whiteAfter: eloRes.whiteNew,
            whiteDelta: eloRes.whiteDelta,
            blackBefore: activeRoom.players.b.elo,
            blackAfter: eloRes.blackNew,
            blackDelta: eloRes.blackDelta,
          };
        }
      }

      const updatedRoom: PublicRoomState = {
        ...activeRoom,
        status,
        fen: g.fen(),
        pgn: g.pgn() || '*',
        history: historyAfter,
        turn: g.turn(),
        inCheck: g.inCheck(),
        lastMove: { from: mv.from, to: mv.to },
        winner,
        resultText,
        eloSummary,
      };
      setActiveRoom(updatedRoom);

      if (status === 'playing') {
        triggerBotReply(updatedRoom, seat);
      }
      return;
    }

    void submitPvpMove({
      roomId: activeRoom.id,
      uid: user.uid,
      from,
      to,
      promotion,
    }).catch((err) => {
      if (!mountedRef.current) return;
      setErrorBanner(formatPvpFirestoreError(err, t('pvpErrMove')));
    });
  };
  sendMoveRef.current = sendMove;

  const handlePvpStepBestMove = useCallback(() => {
    if (!canUseAutoPlayRef.current) return;
    const roomNow = activeRoomRef.current;
    if (!roomNow || roomNow.status !== 'playing') return;
    if (seat !== 'w' && seat !== 'b') return;
    if (roomNow.turn !== seat) return;
    if (botThinking || isBoardFlipping || pvpAutoThinkingRef.current) return;

    const reqId = ++pvpAutoReqIdRef.current;
    pvpAutoThinkingRef.current = true;
    setPvpAutoThinking(true);
    if (pvpAutoTimerRef.current) window.clearTimeout(pvpAutoTimerRef.current);

    pvpAutoTimerRef.current = window.setTimeout(async () => {
      pvpAutoTimerRef.current = null;
      if (reqId !== pvpAutoReqIdRef.current || !mountedRef.current || !canUseAutoPlayRef.current) {
        if (reqId === pvpAutoReqIdRef.current) {
          pvpAutoThinkingRef.current = false;
          setPvpAutoThinking(false);
        }
        return;
      }
      const latestRoom = activeRoomRef.current;
      if (!latestRoom || latestRoom.status !== 'playing' || latestRoom.turn !== seat) {
        pvpAutoThinkingRef.current = false;
        setPvpAutoThinking(false);
        return;
      }
      const budget = getAutoPlayBudget(autoPlayDelayMsRef.current, autoPlayDepthRef.current);
      const res = await getBestDeniaMoveAsync(latestRoom.fen, {
        depth: budget.targetDepth,
        maxMs: budget.maxMs,
        maxNodes: budget.maxNodes,
        history: latestRoom.history,
        useOpeningBook: true,
        shouldAbort: () =>
          reqId !== pvpAutoReqIdRef.current ||
          !mountedRef.current ||
          !canUseAutoPlayRef.current ||
          !autoPlayEnabledRef.current,
      });
      if (reqId !== pvpAutoReqIdRef.current || !mountedRef.current) return;
      pvpAutoThinkingRef.current = false;
      setPvpAutoThinking(false);
      if (!res) return;
      sendMoveRef.current(res.move.from, res.move.to, res.move.promotion);
    }, 25);
  }, [seat, botThinking, isBoardFlipping]);

  // Reset PvP clocks whenever room or gameNumber changes
  useEffect(() => {
    const key = activeRoom ? `${activeRoom.id}#${activeRoom.gameNumber}` : '';
    if (key !== prevClockRoomKeyRef.current) {
      prevClockRoomKeyRef.current = key;
      resetPvpClocks(clockPreset);
    }
  }, [activeRoom?.id, activeRoom?.gameNumber, clockPreset, resetPvpClocks]);

  // Apply increment when a PvP move completes
  useEffect(() => {
    if (!activeRoom) return;
    const len = activeRoom.history.length;
    const cfg = CLOCK_PRESETS[clockPreset];
    if (len > prevClockPlyRef.current && len > 0 && clockPreset !== 'unlimited' && !cfg.countUp && cfg.incMs > 0) {
      const movedSide = activeRoom.turn === 'w' ? 'b' : 'w';
      if (movedSide === 'w') setWhiteClockMs((v) => v + cfg.incMs);
      else setBlackClockMs((v) => v + cfg.incMs);
    }
    prevClockPlyRef.current = len;
    clockLastTickRef.current = Date.now();
  }, [activeRoom?.history.length, activeRoom?.turn, clockPreset]);

  // Drift-free PvP Chess Clock / Stopwatch ticker
  useEffect(() => {
    if (
      !activeRoom ||
      activeRoom.status !== 'playing' ||
      timeoutWinner ||
      clockPreset === 'unlimited' ||
      activeRoom.history.length === 0
    ) {
      return;
    }
    clockLastTickRef.current = Date.now();
    const cfg = CLOCK_PRESETS[clockPreset];
    const sideToTick = activeRoom.turn;
    const id = window.setInterval(() => {
      const now = Date.now();
      const elapsed = now - clockLastTickRef.current;
      clockLastTickRef.current = now;
      if (elapsed <= 0) return;
      if (cfg.countUp) {
        if (sideToTick === 'w') setWhiteClockMs((v) => v + elapsed);
        else setBlackClockMs((v) => v + elapsed);
      } else if (sideToTick === 'w') {
        setWhiteClockMs((prev) => {
          const next = Math.max(0, prev - elapsed);
          if (next === 0 && prev > 0) setTimeoutWinner('b');
          return next;
        });
      } else {
        setBlackClockMs((prev) => {
          const next = Math.max(0, prev - elapsed);
          if (next === 0 && prev > 0) setTimeoutWinner('w');
          return next;
        });
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [activeRoom?.status, activeRoom?.turn, activeRoom?.history.length, timeoutWinner, clockPreset]);

  // Handle PvP auto-timeout cleanly
  useEffect(() => {
    if (!timeoutWinner || timeoutHandledRef.current) return;
    timeoutHandledRef.current = true;
    cancelPvpAutoPlay();
    onToggleAutoPlayRef.current?.(false);
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    setBotThinking(false);

    const roomNow = activeRoomRef.current;
    if (!roomNow || roomNow.status !== 'playing') return;
    const winnerLabel = timeoutWinner === 'w' ? t('whiteSide') : t('blackSide');
    const timeoutText = t('clockTimeoutWin', { winner: winnerLabel });

    if (isBotMatch && (seat === 'w' || seat === 'b')) {
      let eloSummary: PublicRoomState['eloSummary'] = null;
      if (roomNow.rated && roomNow.players.w && roomNow.players.b) {
        const eloRes = calculateEloChange({
          whiteElo: roomNow.players.w.elo,
          blackElo: roomNow.players.b.elo,
          outcome: timeoutWinner,
          whiteGames: seat === 'w' ? profileRef.current?.gamesPlayed ?? 0 : 15,
          blackGames: seat === 'b' ? profileRef.current?.gamesPlayed ?? 0 : 15,
        });
        eloSummary = {
          whiteBefore: roomNow.players.w.elo,
          whiteAfter: eloRes.whiteNew,
          whiteDelta: eloRes.whiteDelta,
          blackBefore: roomNow.players.b.elo,
          blackAfter: eloRes.blackNew,
          blackDelta: eloRes.blackDelta,
        };
      }
      setActiveRoom({
        ...roomNow,
        status: 'finished',
        winner: timeoutWinner,
        resultText: timeoutText,
        eloSummary,
      });
    } else if (userRef.current?.uid && (seat === 'w' || seat === 'b') && seat !== timeoutWinner) {
      void resignPvpRoom({ roomId: roomNow.id, uid: userRef.current.uid }).catch(() => {
        // Ignore if room already closed/finished concurrently
      });
    }
  }, [timeoutWinner, cancelPvpAutoPlay, isBotMatch, seat, t]);

  // Execute PvP Auto-Play strictly on admin's own turn
  useEffect(() => {
    if (!canUseAutoPlay || !autoPlayEnabled) {
      cancelPvpAutoPlay();
      return;
    }
    if (!activeRoom || activeRoom.status !== 'playing') {
      cancelPvpAutoPlay();
      return;
    }
    if (seat !== 'w' && seat !== 'b') return;
    if (activeRoom.turn !== seat || botThinking || isBoardFlipping || pvpAutoThinkingRef.current) {
      return;
    }

    if (pvpAutoTimerRef.current) window.clearTimeout(pvpAutoTimerRef.current);
    pvpAutoTimerRef.current = window.setTimeout(() => {
      pvpAutoTimerRef.current = null;
      if (
        mountedRef.current &&
        canUseAutoPlayRef.current &&
        autoPlayEnabledRef.current &&
        activeRoomRef.current?.status === 'playing' &&
        activeRoomRef.current.turn === seat &&
        !pvpAutoThinkingRef.current
      ) {
        handlePvpStepBestMove();
      }
    }, autoPlayDelayMs);

    return () => {
      if (pvpAutoTimerRef.current) {
        window.clearTimeout(pvpAutoTimerRef.current);
        pvpAutoTimerRef.current = null;
      }
    };
  }, [
    canUseAutoPlay,
    autoPlayEnabled,
    autoPlayDelayMs,
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.turn,
    activeRoom?.history.length,
    seat,
    botThinking,
    isBoardFlipping,
    cancelPvpAutoPlay,
    handlePvpStepBestMove,
  ]);

  const handleResign = () => {
    if (!activeRoom || !user?.uid) return;
    setErrorBanner('');

    if (isBotMatch && (seat === 'w' || seat === 'b')) {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
      setBotThinking(false);
      const winner: 'w' | 'b' = seat === 'w' ? 'b' : 'w';
      let eloSummary: PublicRoomState['eloSummary'] = null;
      if (activeRoom.rated && activeRoom.players.w && activeRoom.players.b) {
        const eloRes = calculateEloChange({
          whiteElo: activeRoom.players.w.elo,
          blackElo: activeRoom.players.b.elo,
          outcome: winner,
          whiteGames: seat === 'w' ? profileRef.current?.gamesPlayed ?? 0 : 15,
          blackGames: seat === 'b' ? profileRef.current?.gamesPlayed ?? 0 : 15,
        });
        eloSummary = {
          whiteBefore: activeRoom.players.w.elo,
          whiteAfter: eloRes.whiteNew,
          whiteDelta: eloRes.whiteDelta,
          blackBefore: activeRoom.players.b.elo,
          blackAfter: eloRes.blackNew,
          blackDelta: eloRes.blackDelta,
        };
      }
      setActiveRoom({
        ...activeRoom,
        status: 'finished',
        winner,
        resultText: 'Anda menyerah.',
        eloSummary,
      });
      return;
    }

    void resignPvpRoom({ roomId: activeRoom.id, uid: user.uid }).catch((err) => {
      if (!mountedRef.current) return;
      setErrorBanner(formatPvpFirestoreError(err, t('pvpErrResign')));
    });
  };

  const handleRematch = () => {
    if (!activeRoom || !user?.uid) return;
    setErrorBanner('');
    setMatchSaveNote('');
    prevHistoryLenRef.current = 0;
    resetPvpClocks();

    if (isBotMatch && (seat === 'w' || seat === 'b')) {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
      classifyTokenRef.current++;
      setMoveQualities({});
      const g = new Chess();
      botGameRef.current = g;
      const nextSeat: 'w' | 'b' = seat === 'w' ? 'b' : 'w';
      setSeat(nextSeat);
      const nextRoom: PublicRoomState = {
        ...activeRoom,
        status: 'playing',
        gameNumber: activeRoom.gameNumber + 1,
        fen: g.fen(),
        pgn: '*',
        history: [],
        turn: 'w',
        inCheck: false,
        lastMove: null,
        winner: null,
        resultText: '',
        eloSummary: null,
        players: {
          w: activeRoom.players.b,
          b: activeRoom.players.w,
        },
      };
      setActiveRoom(nextRoom);
      if (nextSeat === 'b') {
        triggerBotReply(nextRoom, nextSeat);
      }
      return;
    }

    void rematchPvpRoom({ roomId: activeRoom.id, uid: user.uid }).catch((err) => {
      if (!mountedRef.current) return;
      setErrorBanner(formatPvpFirestoreError(err, t('pvpErrRematch')));
    });
  };

  const attemptBoardMove = (from: Square, to: Square) => {
    if (!isMyTurn) return;
    const moves = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (moves.length === 0) {
      setSelectedSquare(null);
      setLegalTargets([]);
      return;
    }
    if (moves.some((m) => m.promotion)) {
      setPendingPromo({ from, to, color: game.turn() });
      return;
    }
    sendMove(from, to);
  };

  const handleSquareClick = (sqName: Square) => {
    if (!activeRoom || !isMyTurn) return;
    if (selectedSquare === sqName) {
      setSelectedSquare(null);
      setLegalTargets([]);
      return;
    }
    if (selectedSquare && legalTargets.some((m) => m.to === sqName)) {
      attemptBoardMove(selectedSquare, sqName);
      return;
    }
    const piece = game.get(sqName);
    if (piece && piece.color === seat) {
      setSelectedSquare(sqName);
      setLegalTargets(game.moves({ square: sqName, verbose: true }));
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    const actor = requireVerifiedUser();
    if (!actor) return;
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatInput('');
    void sendPvpChatMessage({
      roomId: activeRoom.id,
      uid: actor.uid,
      senderName: actor.displayName,
      seat: seat || 'spectator',
      text: trimmed,
    }).catch((err) => {
      if (!mountedRef.current) return;
      setErrorBanner(formatPvpFirestoreError(err, t('pvpErrChat')));
    });
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showNotice(t('pvpCopied', { label }));
    } catch {
      setErrorBanner(t('pvpCopyFailed', { label }));
    }
  };

  const shareUrl = activeRoom ? `${window.location.origin}/?room=${activeRoom.id}` : '';

  const connLabel =
    connState === 'connected'
      ? t('pvpConnected')
      : connState === 'connecting'
        ? t('pvpConnecting')
        : t('pvpDisconnected');

  const statusHeadline = useMemo(() => {
    if (!activeRoom) return '';
    if (activeRoom.status === 'waiting') {
      return t('pvpWaitingOpponent', { id: activeRoom.id });
    }
    if (activeRoom.status === 'finished') {
      return activeRoom.resultText || t('pvpGameFinished');
    }
    const turnName = activeRoom.turn === 'w' ? t('whiteSide') : t('blackSide');
    const youTag = seat === activeRoom.turn ? t('pvpYourTurnTag') : '';
    const checkTag = activeRoom.inCheck ? t('pvpCheckTag') : '';
    return t('pvpTurnStatus', { side: turnName, you: youTag, check: checkTag });
  }, [activeRoom, seat, t]);

  const myDelta =
    activeRoom?.eloSummary && (seat === 'w' || seat === 'b')
      ? seat === 'w'
        ? activeRoom.eloSummary.whiteDelta
        : activeRoom.eloSummary.blackDelta
      : null;

  const myEloBefore =
    activeRoom?.eloSummary && (seat === 'w' || seat === 'b')
      ? seat === 'w'
        ? activeRoom.eloSummary.whiteBefore
        : activeRoom.eloSummary.blackBefore
      : null;

  const myEloAfter =
    activeRoom?.eloSummary && (seat === 'w' || seat === 'b')
      ? seat === 'w'
        ? activeRoom.eloSummary.whiteAfter
        : activeRoom.eloSummary.blackAfter
      : null;

  const pvpOutcomeKind: MatchOutcomeKind = useMemo(() => {
    if (!activeRoom || activeRoom.status !== 'finished' || activeRoom.winner === 'd') {
      return 'draw';
    }
    if (seat === 'w' || seat === 'b') {
      return activeRoom.winner === seat ? 'win' : 'loss';
    }
    return activeRoom.winner === 'w' ? 'white_win' : 'black_win';
  }, [activeRoom, seat]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
            {t('pvpTitle')}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            {t('pvpSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
              connState === 'connected'
                ? 'border-[var(--ok)] bg-[var(--bg-surface)] text-[var(--ok)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--ink-muted)]'
            }`}
          >
            {connState === 'connected' ? (
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {connLabel}
          </span>
          {!activeRoom && lobbyTab === 'rooms' && (
            <button
              type="button"
              onClick={attachLobbyListener}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {t('pvpRefresh')}
            </button>
          )}
        </div>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--err)] bg-[var(--err-soft)] px-4 py-3 text-sm font-medium text-[var(--err)]"
        >
          {errorBanner}
        </div>
      )}

      {noticeText && (
        <div
          role="status"
          className="rounded-lg border border-[var(--ok)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--ok)]"
        >
          {noticeText}
        </div>
      )}

      {!activeRoom ? (
        <div className="space-y-5">
          {profile && (
            <PlayerProfileStrip profile={profile} onOpenAccount={onOpenAccount} />
          )}

          {/* Lobby main navigation tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label={t('pvpTabsAria')}
              className="grid w-full max-w-lg grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-1"
            >
              {(
                [
                  ['rooms', t('pvpTabRooms'), Users],
                  ['leaderboard', t('pvpTabLeaderboard'), Trophy],
                  ['history', t('pvpTabHistory'), History],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={lobbyTab === id}
                  onClick={() => setLobbyTab(id)}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-2 text-xs font-semibold transition-colors sm:text-sm ${
                    lobbyTab === id
                      ? 'bg-[var(--bg-surface)] text-[var(--ink-main)] shadow-sm'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-main)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {!profile && (
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
              >
                <Award className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                {t('hubLoginCta')}
              </button>
            )}
          </div>

          {lobbyTab === 'rooms' && (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,390px)_minmax(0,1fr)]">
              {/* Create room card */}
              <form
                onSubmit={handleCreateRoom}
                className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5"
              >
                <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
                  {t('pvpCreateTitle')}
                </h2>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">{t('pvpYourName')}</span>
                  <input
                    type="text"
                    maxLength={24}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder={t('pvpYourNamePlaceholder')}
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">
                    {t('pvpRoomName')}
                  </span>
                  <input
                    type="text"
                    maxLength={40}
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder={t('pvpRoomNamePlaceholder')}
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">{t('pvpTypeLabel')}</span>
                    <select
                      value={roomRated ? 'rated' : 'casual'}
                      onChange={(e) => setRoomRated(e.target.value === 'rated')}
                      className="min-h-[42px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    >
                      <option value="rated">{t('pvpRated')}</option>
                      <option value="casual">{t('pvpCasual')}</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">{t('pvpTimeControl')}</span>
                    <select
                      value={timeControl}
                      onChange={(e) => setTimeControl(e.target.value as TimeControl)}
                      className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    >
                      {(Object.keys(TIME_CONTROL_LABELS) as TimeControl[]).map((tc) => (
                        <option key={tc} value={tc}>
                          {timeControlLabel(tc)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">{t('pvpColorLabel')}</span>
                  <select
                    value={preferredColor}
                    onChange={(e) => setPreferredColor(e.target.value as 'random' | 'w' | 'b')}
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    <option value="random">{t('pvpColorRandom')}</option>
                    <option value="w">{t('pvpColorWhite')}</option>
                    <option value="b">{t('pvpColorBlack')}</option>
                  </select>
                </label>

                {(!user || !user.emailVerified) && (
                  <p className="rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 py-2 text-xs text-[var(--ink-muted)]">
                    {t('pvpGuestHintPrefix')}
                    <button
                      type="button"
                      onClick={onOpenAccount}
                      className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
                    >
                      {t('pvpGuestHintLink')}
                    </button>
                    {t('pvpGuestHintSuffix')}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busyAction || connState !== 'connected'}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {busyAction ? t('pvpCreatingBtn') : t('pvpCreateBtn')}
                </button>

                <div className="border-t border-[var(--border)] pt-4">
                  <label htmlFor="join-room-code" className="text-xs font-semibold text-[var(--ink-muted)]">
                    {t('pvpHaveCode')}
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="join-room-code"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder={t('pvpCodePlaceholder')}
                      className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 font-mono text-sm uppercase tracking-wider text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    />
                    <button
                      type="button"
                      disabled={connState !== 'connected'}
                      onClick={() => handleJoinRoom(joinCode)}
                      className="inline-flex min-h-[42px] shrink-0 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-4 text-sm font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)] disabled:opacity-50"
                    >
                      {t('pvpJoinBtn')}
                    </button>
                  </div>
                </div>
              </form>

              {/* Active rooms list */}
              <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
                    {t('pvpActiveRoomsTitle')}
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)]">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('pvpRoomsCount', { filtered: filteredRooms.length, total: rooms.length })}
                  </span>
                </div>

                {/* Room filters */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('pvpSearchPlaceholder')}
                      aria-label={t('pvpSearchAria')}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-page)] pl-8 pr-3 text-xs text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    />
                  </div>
                  <select
                    value={ratedFilter}
                    aria-label={t('pvpFilterTypeAria')}
                    onChange={(e) => setRatedFilter(e.target.value as RatedFilter)}
                    className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)]"
                  >
                    <option value="all">{t('pvpAllTypes')}</option>
                    <option value="rated">{t('pvpRated')}</option>
                    <option value="casual">{t('pvpCasual')}</option>
                  </select>
                  <select
                    value={timeFilter}
                    aria-label={t('pvpFilterTimeAria')}
                    onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
                    className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)]"
                  >
                    <option value="all">{t('pvpAllTimes')}</option>
                    {(Object.keys(TIME_CONTROL_LABELS) as TimeControl[]).map((tc) => (
                      <option key={tc} value={tc}>
                        {timeControlLabel(tc)}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredRooms.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-12 text-center">
                    <p className="text-sm font-medium text-[var(--ink-main)]">
                      {rooms.length === 0 ? t('pvpEmptyRooms') : t('pvpNoMatchRooms')}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      {rooms.length === 0 ? t('pvpEmptyRoomsHint') : t('pvpNoMatchRoomsHint')}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)] overflow-hidden rounded-lg border border-[var(--border)]">
                    {filteredRooms.map((r) => {
                      const hasOpenSeat = !r.players.w || !r.players.b;
                      const statusLabel =
                        r.status === 'waiting'
                          ? t('pvpStatusWaiting')
                          : r.status === 'playing'
                            ? t('pvpStatusPlaying')
                            : t('pvpStatusFinished');
                      return (
                        <div
                          key={r.id}
                          className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-page)] p-3.5"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-semibold text-[var(--ink-main)]">{r.name}</span>
                              <span className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink-main)]">
                                {r.id}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                  r.rated ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                                }`}
                              >
                                {r.rated && <ShieldCheck className="h-3 w-3" aria-hidden="true" />}
                                {r.rated ? t('pvpRated') : t('pvpCasual')}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {timeControlLabel(r.timeControl)}
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  r.status === 'playing'
                                    ? 'text-[var(--ok)]'
                                    : r.status === 'waiting'
                                      ? 'text-[var(--accent)]'
                                      : 'text-[var(--ink-muted)]'
                                }`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                              <span>
                                {t('whiteSide')}:{' '}
                                {r.players.w
                                  ? `${r.players.w.name} (${r.players.w.elo} · ${r.players.w.rankTier})`
                                  : t('pvpSeatEmpty')}
                              </span>
                              <span>
                                {t('blackSide')}:{' '}
                                {r.players.b
                                  ? `${r.players.b.name} (${r.players.b.elo} · ${r.players.b.rankTier})`
                                  : t('pvpSeatEmpty')}
                              </span>
                              {r.spectatorCount > 0 && (
                                <span>{t('pvpSpectators', { n: r.spectatorCount })}</span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleJoinRoom(r.id)}
                            className={`inline-flex min-h-[40px] shrink-0 items-center rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                              hasOpenSeat
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]'
                                : 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-main)] hover:bg-[var(--bg-inset)]'
                            }`}
                          >
                            {hasOpenSeat ? t('pvpJoinBtn') : t('pvpWatchBtn')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {lobbyTab === 'leaderboard' && (
            <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
                    {t('pvpLbTitle')}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {t('pvpLbDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={leaderboardLoading}
                  onClick={() => void loadLeaderboard()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  {t('pvpRefresh')}
                </button>
              </div>

              {leaderboardError && (
                <div role="alert" className="rounded-lg border border-[var(--err)] bg-[var(--err-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--err)]">
                  {leaderboardError}
                </div>
              )}

              {leaderboardLoading ? (
                <div className="py-12 text-center text-sm text-[var(--ink-muted)]">
                  {t('pvpLbLoading')}
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-12 text-center">
                  <p className="text-sm font-medium text-[var(--ink-main)]">
                    {t('pvpLbEmpty')}
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    {t('pvpLbEmptyHint')}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--bg-inset)] text-[11px] font-semibold text-[var(--ink-muted)]">
                        <th className="px-3 py-2.5 w-14">{t('pvpLbColRank')}</th>
                        <th className="px-3 py-2.5">{t('pvpLbColPlayer')}</th>
                        <th className="px-3 py-2.5">{t('pvpLbColTier')}</th>
                        <th className="px-3 py-2.5 text-right">ELO</th>
                        <th className="px-3 py-2.5 text-right">{t('pvpLbColRecord')}</th>
                        <th className="px-3 py-2.5 text-right">{t('pvpLbColWinRate')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)] bg-[var(--bg-page)]">
                      {leaderboard.map((row, idx) => {
                        const isMe = user?.uid === row.uid;
                        return (
                          <tr
                            key={row.uid}
                            className={isMe ? 'bg-[var(--bg-inset)] font-semibold' : ''}
                          >
                            <td className="px-3 py-2.5 font-mono font-bold text-[var(--ink-muted)]">
                              #{idx + 1}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2">
                                <PlayerProfileAvatar
                                  displayName={row.displayName}
                                  photoURL={row.photoURL}
                                  avatarId={row.avatarId}
                                  sizeClass="h-7 w-7 text-xs"
                                />
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  <span className="truncate font-semibold text-[var(--ink-main)]">
                                    {row.displayName}
                                    {isMe ? t('pvpYouTag') : ''}
                                  </span>
                                  <FeaturedBadgeInline stats={row} />
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <TierTag tier={row.rankTier} compact />
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-[var(--accent)] tabular-nums">
                              {row.elo}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-[var(--ink-muted)]">
                              {row.wins}/{row.losses}/{row.draws}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-[var(--ink-main)]">
                              {formatWinRate(row.wins, row.gamesPlayed)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {lobbyTab === 'history' && (
            <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              {!user || !profile ? (
                <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-12 text-center">
                  <p className="text-sm font-medium text-[var(--ink-main)]">
                    {t('pvpHistGuest')}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                  >
                    <Award className="h-4 w-4" aria-hidden="true" />
                    {t('pvpHistLoginBtn')}
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
                        {t('pvpHistTitle', { name: profile.displayName })}
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {t('pvpHistCurrentTier')} <strong>{profile.rankTier}</strong> · {t('pvpHistPeakElo')}{' '}
                        <strong>{profile.peakElo}</strong>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={onOpenAccount}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
                      >
                        {t('pvpHistManageAcc')}
                      </button>
                      <button
                        type="button"
                        disabled={historyLoading}
                        onClick={() => void loadMatchHistory(user.uid)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${historyLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                        {t('pvpRefresh')}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">{t('pvpHistCurrentElo')}</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--accent)]">
                        {profile.elo}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">{t('pvpHistTotalGames')}</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--ink-main)]">
                        {profile.gamesPlayed}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">{t('accStatWins')}</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--ok)]">
                        {profile.wins}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">{t('pvpHistLossDraw')}</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--ink-main)]">
                        {profile.losses} / {profile.draws}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3 col-span-2 sm:col-span-1">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">{t('accStatWinRate')}</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--ink-main)]">
                        {formatWinRate(profile.wins, profile.gamesPlayed)}
                      </div>
                    </div>
                  </div>

                  <AchievementBadgesGrid stats={profile} />

                  {historyError && (
                    <div role="alert" className="rounded-lg border border-[var(--err)] bg-[var(--err-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--err)]">
                      {historyError}
                    </div>
                  )}

                  {historyLoading ? (
                    <div className="py-8 text-center text-sm text-[var(--ink-muted)]">
                      {t('pvpHistLoading')}
                    </div>
                  ) : matchHistory.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-10 text-center">
                      <p className="text-sm font-medium text-[var(--ink-main)]">
                        {t('pvpHistEmpty')}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        {t('pvpHistEmptyHint')}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border)] overflow-hidden rounded-lg border border-[var(--border)]">
                      {matchHistory.map((m) => (
                        <div
                          key={m.matchId}
                          className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-page)] p-3.5 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`font-bold ${
                                  m.result === 'win'
                                    ? 'text-[var(--ok)]'
                                    : m.result === 'loss'
                                      ? 'text-[var(--err)]'
                                      : 'text-[var(--ink-muted)]'
                                }`}
                              >
                                {m.result === 'win' ? t('accResWin') : m.result === 'loss' ? t('accResLoss') : t('accResDraw')}
                              </span>
                              <span className="font-semibold text-[var(--ink-main)]">
                                vs {m.opponentName} ({m.opponentElo})
                              </span>
                              <span className="text-[var(--ink-muted)]">
                                · {timeControlLabel(m.timeControl)}
                              </span>
                              <span className="text-[var(--ink-muted)]">
                                · {m.rated ? t('pvpRated') : t('pvpCasual')}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              {t('pvpHistRoomMeta', { text: m.resultText, roomId: m.roomId, moves: m.movesCount })}
                            </div>
                          </div>
                          <div className="font-mono text-sm font-bold">
                            {m.rated ? (
                              <span
                                className={
                                  m.eloDelta > 0
                                    ? 'text-[var(--ok)]'
                                    : m.eloDelta < 0
                                      ? 'text-[var(--err)]'
                                      : 'text-[var(--ink-muted)]'
                                }
                              >
                                {formatEloDelta(m.eloDelta)} ({m.eloAfter})
                              </span>
                            ) : (
                              <span className="text-[var(--ink-muted)]">{t('pvpCasual')}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active room toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-bold text-[var(--ink-main)]">
                    {activeRoom.name}
                  </span>
                  <span className="rounded bg-[var(--bg-inset)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--ink-main)]">
                    {activeRoom.id}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      activeRoom.rated ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {activeRoom.rated && <ShieldCheck className="h-3 w-3" aria-hidden="true" />}
                    {activeRoom.rated ? `${t('pvpRated')} (ELO)` : t('pvpCasual')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {timeControlLabel(activeRoom.timeControl)}
                  </span>
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  {t('pvpYourSeat')}{' '}
                  <strong className="text-[var(--ink-main)]">
                    {seat === 'w' ? t('whiteSide') : seat === 'b' ? t('blackSide') : t('pvpSpectator')}
                  </strong>
                  {` · ${t('pvpGameNumber', { n: activeRoom.gameNumber })}`}
                  {activeRoom.spectatorCount > 0 ? ` · ${t('pvpSpectators', { n: activeRoom.spectatorCount })}` : ''}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setManualFlipOffset((v) => !v)}
                disabled={isBoardFlipping}
                aria-label={t('flipBtn')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)] disabled:opacity-50"
              >
                <ArrowUpDown
                  className={`h-3.5 w-3.5 transition-transform duration-500 ${flipped ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
                {t('flipBtn')}
              </button>
              <button
                type="button"
                onClick={() => void copyText(activeRoom.id, t('pvpCodeLabel'))}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                {t('pvpCopyCode')}
              </button>
              <button
                type="button"
                onClick={() => void copyText(shareUrl, t('pvpLinkLabel'))}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)]"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t('pvpCopyLink')}
              </button>
              {activeRoom.status === 'playing' && (seat === 'w' || seat === 'b') && (
                <button
                  type="button"
                  onClick={handleResign}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--err)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--err)] hover:bg-[var(--err-soft)]"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('pvpResignBtn')}
                </button>
              )}
              {activeRoom.status === 'finished' && (seat === 'w' || seat === 'b') && (
                <button
                  type="button"
                  onClick={handleRematch}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('pvpRematchBtn')}
                </button>
              )}
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {t('pvpLeaveBtn')}
              </button>
            </div>
          </div>

          {isWaitingAsHost && (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-3 text-sm"
            >
              <div className="flex items-center gap-2.5 text-[var(--ink-main)]">
                <Clock className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span className="font-semibold">
                  {t('pvpFindingOpponent')}{' '}
                  <span className="font-mono text-[var(--accent)] tabular-nums">
                    {formatCountdown(waitSecondsLeft)}
                  </span>
                </span>
                <span className="hidden text-xs text-[var(--ink-muted)] sm:inline">
                  ({t('pvpAutoBotNote')} {activeRoom.rated ? '· Ranked ELO' : `· ${t('pvpCasual')}`})
                </span>
              </div>
              <button
                type="button"
                onClick={startBotAutoMatch}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
                {t('pvpPlayBotNow')}
              </button>
            </div>
          )}

          {activeRoom.status === 'finished' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {myDelta !== null && activeRoom.rated && (
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${
                      myDelta > 0
                        ? 'elo-delta-rise border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ok)]'
                        : myDelta < 0
                          ? 'elo-delta-drop border-[var(--err)]/40 bg-[var(--err-soft)] text-[var(--err)]'
                          : 'border-[var(--border)] bg-[var(--bg-inset)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {t('pvpEstElo', { delta: formatEloDelta(myDelta) })}
                  </span>
                )}
                {matchSaveNote && (
                  <span className="text-[var(--ink-muted)]">{matchSaveNote}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setOutcomeOpen(true)}
                  className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
                >
                  {t('outcomeViewBtn')}
                </button>
                {!user && activeRoom.rated && (
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="font-semibold text-[var(--ink-main)] underline-offset-4 hover:underline"
                  >
                    {t('pvpSignInNow')}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,532px)_minmax(0,1fr)]">
            {/* Live PvP Chessboard */}
            <section aria-label={t('navPvpLong')} className="space-y-2.5">
              {canUseAutoPlay && onToggleAutoPlay && onChangeAutoPlayDelay && onChangeAutoPlayDepth && (
                <AdminAutoPlayBar
                  isAdmin={isAdmin}
                  userUid={user?.uid}
                  enabled={autoPlayEnabled}
                  delayMs={autoPlayDelayMs}
                  depth={autoPlayDepth}
                  onToggle={(next) => {
                    if (!next) cancelPvpAutoPlay();
                    onToggleAutoPlay(next);
                  }}
                  onChangeDelay={onChangeAutoPlayDelay}
                  onChangeDepth={onChangeAutoPlayDepth}
                  onStepBestMove={handlePvpStepBestMove}
                  stepDisabled={activeRoom.status !== 'playing' || !isMyTurn || pvpAutoThinking || isBoardFlipping}
                  hintKey="autoPlayPvpHint"
                />
              )}

              {/* PvP Chess Clock / Stopwatch */}
              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    {t('clockLabel')}
                  </span>
                  <select
                    aria-label={t('clockLabel')}
                    value={clockPreset}
                    onChange={(e) => {
                      const next = e.target.value as ClockPresetId;
                      setClockPreset(next);
                      resetPvpClocks(next);
                    }}
                    className="min-h-[32px] rounded-md border border-[var(--border)] bg-[var(--bg-page)] px-2 text-[11px] font-semibold text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    <option value="unlimited">{t('clockUnlimited')}</option>
                    <option value="1+0">{t('clockBullet')}</option>
                    <option value="3+2">{t('clockBlitz')}</option>
                    <option value="10+0">{t('clockRapid')}</option>
                    <option value="stopwatch">{t('clockStopwatch')}</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['b', 'w'] as const).map((side) => {
                    const ms = side === 'w' ? whiteClockMs : blackClockMs;
                    const isActive =
                      clockPreset !== 'unlimited' &&
                      activeRoom.status === 'playing' &&
                      !timeoutWinner &&
                      activeRoom.turn === side;
                    const isLow =
                      clockPreset !== 'unlimited' &&
                      !CLOCK_PRESETS[clockPreset].countUp &&
                      ms < 30_000;
                    const label = side === 'w' ? t('whiteSide') : t('blackSide');
                    return (
                      <div
                        key={side}
                        className={`flex items-center justify-between rounded-lg border px-3 py-1.5 transition-colors ${
                          isLow
                            ? 'border-[var(--err)] bg-[var(--err-soft)] text-[var(--err)]'
                            : isActive
                              ? 'border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--ink-main)]'
                              : 'border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-muted)]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold">
                          <span
                            aria-hidden="true"
                            className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
                              side === 'w'
                                ? 'border-neutral-400 bg-white'
                                : 'border-neutral-600 bg-neutral-900'
                            }`}
                          />
                          <span className="truncate">{label}</span>
                        </div>
                        <span className="font-mono text-sm font-bold tabular-nums">
                          {formatClockMs(ms, clockPreset)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <FlipBoardStage flipped={flipped} onFlippingChange={setIsBoardFlipping}>
                {(displayFlipped, isFlipping) => (
                  <ChessBoard
                    board={board}
                    turn={activeRoom.turn}
                    flipped={displayFlipped}
                    gameMode="sandbox"
                    selectedSquare={selectedSquare}
                    legalTargets={legalTargets}
                    lastMove={activeRoom.lastMove}
                    inCheck={activeRoom.inCheck}
                    isGameOver={activeRoom.status === 'finished'}
                    isBusy={activeRoom.status !== 'playing' || !isMyTurn || isFlipping}
                    isHumanTurn={isMyTurn}
                    evalLabel={evalLabel}
                    evalPercent={evalPercent}
                    activeAnimation={activeAnim}
                    lastMoveBadge={lastMoveBadge}
                    onSquareClick={handleSquareClick}
                    onPieceDrop={attemptBoardMove}
                  />
                )}
              </FlipBoardStage>
            </section>

            {/* Match status + Room chat + Scoresheet */}
            <section className="min-w-0 space-y-4">
              <div
                role="status"
                aria-live="polite"
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm font-semibold ${
                  activeRoom.status === 'finished'
                    ? 'border-[var(--accent)] bg-[var(--bg-inset)] text-[var(--ink-main)]'
                    : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink-main)]'
                }`}
              >
                <span>{botThinking ? t('pvpBotThinking') : statusHeadline}</span>
                {openingMatch && (
                  <span
                    title={openingMatch.description}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${getOpeningCategoryColor(openingMatch.category)}`}
                  >
                    <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {openingMatch.name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-1 font-semibold text-[var(--ink-muted)]">
                    <span>{t('whiteSide')}</span>
                    {activeRoom.players.w && (
                      <span className="font-mono text-[var(--accent)] tabular-nums">
                        {activeRoom.players.w.elo}
                        {activeRoom.eloSummary && (
                          <span
                            className={`ml-1 ${
                              activeRoom.eloSummary.whiteDelta > 0
                                ? 'text-[var(--ok)]'
                                : activeRoom.eloSummary.whiteDelta < 0
                                  ? 'text-[var(--err)]'
                                  : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            ({formatEloDelta(activeRoom.eloSummary.whiteDelta)})
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    {activeRoom.players.w && (
                      <PlayerProfileAvatar
                        displayName={activeRoom.players.w.name}
                        sizeClass="h-6 w-6 text-[11px]"
                      />
                    )}
                    <div className="flex min-w-0 items-center gap-1.5 truncate font-semibold text-[var(--ink-main)]">
                      <span className="truncate">
                        {activeRoom.players.w ? activeRoom.players.w.name : t('pvpWaitingDot')}
                      </span>
                      {activeRoom.players.w && isBotUid(activeRoom.players.w.uid) && (
                        <span className="shrink-0 rounded border border-purple-500/40 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-200">
                          {t('pvpBotBadge')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                    {activeRoom.players.w ? (
                      <>
                        <TierTag tier={activeRoom.players.w.rankTier} compact />
                        <span>{activeRoom.players.w.connected ? t('pvpOnline') : t('pvpOffline')}</span>
                      </>
                    ) : (
                      <span>{t('pvpEmptySeatLabel')}</span>
                    )}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-1 font-semibold text-[var(--ink-muted)]">
                    <span>{t('blackSide')}</span>
                    {activeRoom.players.b && (
                      <span className="font-mono text-[var(--accent)] tabular-nums">
                        {activeRoom.players.b.elo}
                        {activeRoom.eloSummary && (
                          <span
                            className={`ml-1 ${
                              activeRoom.eloSummary.blackDelta > 0
                                ? 'text-[var(--ok)]'
                                : activeRoom.eloSummary.blackDelta < 0
                                  ? 'text-[var(--err)]'
                                  : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            ({formatEloDelta(activeRoom.eloSummary.blackDelta)})
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    {activeRoom.players.b && (
                      <PlayerProfileAvatar
                        displayName={activeRoom.players.b.name}
                        sizeClass="h-6 w-6 text-[11px]"
                      />
                    )}
                    <div className="flex min-w-0 items-center gap-1.5 truncate font-semibold text-[var(--ink-main)]">
                      <span className="truncate">
                        {activeRoom.players.b ? activeRoom.players.b.name : t('pvpWaitingDot')}
                      </span>
                      {activeRoom.players.b && isBotUid(activeRoom.players.b.uid) && (
                        <span className="shrink-0 rounded border border-purple-500/40 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-200">
                          {t('pvpBotBadge')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                    {activeRoom.players.b ? (
                      <>
                        <TierTag tier={activeRoom.players.b.rankTier} compact />
                        <span>{activeRoom.players.b.connected ? t('pvpOnline') : t('pvpOffline')}</span>
                      </>
                    ) : (
                      <span>{t('pvpEmptySeatLabel')}</span>
                    )}
                  </div>
                </div>
              </div>

              <div
                role="tablist"
                aria-label={t('pvpRoomPanelAria')}
                className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-1"
              >
                {(
                  [
                    ['chat', t('pvpRoomTabChat')],
                    ['scoresheet', t('pvpRoomTabScoresheet')],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={roomTab === id}
                    onClick={() => setRoomTab(id)}
                    className={`min-h-[40px] rounded-md px-3 text-xs font-semibold transition-colors sm:text-sm ${
                      roomTab === id
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-main)] shadow-sm'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-main)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
                {roomTab === 'chat' ? (
                  <div className="space-y-3">
                    <div
                      ref={chatLogRef}
                      aria-live="polite"
                      className="flex min-h-[160px] max-h-[280px] flex-col gap-2 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3"
                    >
                      {roomChat.length === 0 ? (
                        <p className="my-auto text-center text-xs text-[var(--ink-muted)]">
                          {t('pvpChatEmpty')}
                        </p>
                      ) : (
                        roomChat.map((entry) => (
                          <div
                            key={entry.id}
                            className={`max-w-[92%] rounded-lg border px-3 py-2 text-sm ${
                              entry.seat === seat
                                ? 'self-end border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--ink-main)]'
                                : 'self-start border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink-main)]'
                            }`}
                          >
                            <div className="text-[11px] font-bold text-[var(--ink-muted)]">
                              {entry.senderName} (
                              {entry.seat === 'w' ? t('whiteSide') : entry.seat === 'b' ? t('blackSide') : t('pvpSpectator')})
                            </div>
                            <div className="mt-0.5 break-words">{entry.text}</div>
                          </div>
                        ))
                      )}
                    </div>

                    <form onSubmit={handleSendChat} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={300}
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={t('pvpChatPlaceholder')}
                        aria-label={t('pvpChatAria')}
                        className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                      />
                      <button
                        type="submit"
                        disabled={connState !== 'connected'}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('pvpSendBtn')}
                      </button>
                    </form>
                  </div>
                ) : (
                  <ScoresheetPanel
                    history={activeRoom.history}
                    pgn={activeRoom.pgn}
                    fen={activeRoom.fen}
                    moveQualities={moveQualities}
                    onCopyPgn={() => void copyText(activeRoom.pgn, 'PGN')}
                    onCopyFen={() => void copyText(activeRoom.fen, 'FEN')}
                  />
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      <PromotionModal
        color={pendingPromo?.color ?? null}
        onSelect={(piece: PieceSymbol) => {
          if (!pendingPromo) return;
          const { from, to } = pendingPromo;
          setPendingPromo(null);
          sendMove(from, to, piece);
        }}
        onCancel={() => {
          setPendingPromo(null);
          setSelectedSquare(null);
          setLegalTargets([]);
        }}
      />

      {activeRoom && activeRoom.status === 'finished' && (
        <MatchOutcomeOverlay
          open={outcomeOpen}
          kind={pvpOutcomeKind}
          detailText={activeRoom.resultText || undefined}
          rated={activeRoom.rated && (seat === 'w' || seat === 'b')}
          eloBefore={myEloBefore}
          eloAfter={myEloAfter}
          eloDelta={myDelta}
          primaryActionLabel={seat === 'w' || seat === 'b' ? t('pvpRematchBtn') : undefined}
          onPrimaryAction={
            seat === 'w' || seat === 'b'
              ? () => {
                  setOutcomeOpen(false);
                  handleRematch();
                }
              : undefined
          }
          onClose={() => setOutcomeOpen(false)}
        />
      )}
    </div>
  );
}
