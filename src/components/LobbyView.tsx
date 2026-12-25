import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowUpDown,
  Award,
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
  UserCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  detectOpening,
  evalToPercentage,
  evaluateBoard,
  formatEvalLabel,
} from '../lib/chessLogic';
import {
  formatEloDelta,
  formatWinRate,
  INITIAL_ELO,
  TIME_CONTROL_LABELS,
  type TimeControl,
} from '../lib/elo';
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
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ChessBoard, type ActiveAnimation } from './ChessBoard';
import { FlipBoardStage } from './FlipBoardStage';
import { ScoresheetPanel } from './ScoresheetPanel';
import { PromotionModal } from './PromotionModal';

interface LobbyViewProps {
  initialRoomCode?: string;
  initialTab?: LobbyTab;
  onOpenAccount: () => void;
}

const SESSION_ROOM_KEY = 'chess_js_pvp_session';
const PLAYER_NAME_KEY = 'chess_js_pvp_name';

type ConnectionState = FirestoreConnectionState;
type LobbyTab = 'rooms' | 'leaderboard' | 'history';
type RoomRightTab = 'chat' | 'scoresheet';
type RatedFilter = 'all' | 'rated' | 'casual';
type TimeFilter = 'all' | TimeControl;

export function LobbyView({ initialRoomCode, initialTab = 'rooms', onOpenAccount }: LobbyViewProps) {
  const { authReady, user, profile, setLocalProfile } = useAuth();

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

  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const userRef = useRef(user);
  userRef.current = user;
  activeRoomRef.current = activeRoom;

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

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError('');
    try {
      const rows = await fetchLeaderboard(50);
      if (mountedRef.current) setLeaderboard(rows);
    } catch (err) {
      if (mountedRef.current) {
        setLeaderboardError(
          isQuotaExceededError(err)
            ? formatQuotaErrorMessage()
            : 'Gagal memuat papan peringkat dari database.'
        );
      }
    } finally {
      if (mountedRef.current) setLeaderboardLoading(false);
    }
  }, []);

  const loadMatchHistory = useCallback(async (uid: string) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const rows = await fetchMatchHistory(uid, 30);
      if (mountedRef.current) setMatchHistory(rows);
    } catch (err) {
      if (mountedRef.current) {
        setHistoryError(
          isQuotaExceededError(err)
            ? formatQuotaErrorMessage()
            : 'Gagal memuat riwayat pertandingan.'
        );
      }
    } finally {
      if (mountedRef.current) setHistoryLoading(false);
    }
  }, []);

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
    if (activeRoomIdState) {
      if (lobbyUnsubRef.current) {
        lobbyUnsubRef.current();
        lobbyUnsubRef.current = null;
      }
      return;
    }
    attachLobbyListener();
    return () => {
      if (lobbyUnsubRef.current) {
        lobbyUnsubRef.current();
        lobbyUnsubRef.current = null;
      }
    };
  }, [activeRoomIdState, attachLobbyListener]);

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

  // Real-time room & chat listeners while inside a room
  useEffect(() => {
    if (!activeRoomIdState) return;

    const unsubRoom = subscribePvpRoom(
      activeRoomIdState,
      (nextRoom) => {
        if (!mountedRef.current) return;
        if (!nextRoom) {
          setErrorBanner('Meja ini telah ditutup oleh pembuatnya.');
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
  }, [activeRoomIdState]);

  // Auto-record finished match once for signed-in, verified players
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'finished') return;
    if (seat !== 'w' && seat !== 'b') return;
    if (!user || !user.emailVerified || !profile) {
      if (activeRoom.rated) {
        setMatchSaveNote('Masuk dengan akun terverifikasi agar skor ELO tersimpan ke papan peringkat.');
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

    setMatchSaveNote('Menyimpan hasil pertandingan ke akun Anda...');
    void recordMatchOutcome({
      uid: user.uid,
      matchId,
      roomId: activeRoom.id,
      opponentName: opponent.name,
      opponentUid: opponent.uid || '',
      opponentElo: opponent.elo,
      playerColor: seat,
      result: outcome,
      resultText: activeRoom.resultText || 'Pertandingan selesai.',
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
              ? `Hasil tersimpan · Perubahan ELO: ${formatEloDelta(res.eloDelta)}`
              : 'Pertandingan santai disimpan ke riwayat.'
          );
        } else {
          setMatchSaveNote('Hasil pertandingan ini sudah tercatat sebelumnya.');
        }
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        setMatchSaveNote(
          isQuotaExceededError(err)
            ? formatQuotaErrorMessage()
            : 'Gagal menyimpan hasil ke cloud saat ini.'
        );
      });
  }, [activeRoom, seat, user, profile, setLocalProfile]);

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
  const openingName = activeRoom ? detectOpening(activeRoom.history) : '';
  const isMyTurn = Boolean(
    activeRoom &&
      activeRoom.status === 'playing' &&
      (seat === 'w' || seat === 'b') &&
      activeRoom.turn === seat
  );
  const { t } = useLanguage();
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
      setErrorBanner(
        'Silakan masuk dengan akun Google atau email terverifikasi untuk membuat meja, bermain, atau mengirim pesan.'
      );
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
        setErrorBanner(formatPvpFirestoreError(err, 'Gagal membuat meja PvP baru.'));
      })
      .finally(() => {
        if (mountedRef.current) setBusyAction(false);
      });
  };

  const handleJoinRoom = (code: string) => {
    const clean = normalizeRoomCode(code);
    if (!clean) {
      setErrorBanner('Masukkan kode meja terlebih dahulu.');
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
          showNotice('Masuk dengan akun terverifikasi untuk mengambil kursi pemain.');
        }
        try {
          sessionStorage.setItem(SESSION_ROOM_KEY, JSON.stringify({ roomId: res.room.id }));
        } catch {
          // Ignore storage errors
        }
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        setErrorBanner(formatPvpFirestoreError(err, 'Gagal bergabung ke meja PvP.'));
      })
      .finally(() => {
        if (mountedRef.current) setBusyAction(false);
      });
  };

  const handleLeaveRoom = () => {
    const current = activeRoomRef.current;
    if (current && user?.uid && current.status === 'waiting' && current.players.w?.uid === user.uid && !current.players.b) {
      void closeWaitingRoom(current.id, user.uid);
    } else if (current && user?.uid && current.status === 'waiting' && current.players.b?.uid === user.uid && !current.players.w) {
      void closeWaitingRoom(current.id, user.uid);
    }
    setActiveRoom(null);
    setActiveRoomIdState('');
    setSeat(null);
    setRoomChat([]);
    setSelectedSquare(null);
    setLegalTargets([]);
    setMatchSaveNote('');
    prevHistoryLenRef.current = 0;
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
    void submitPvpMove({
      roomId: activeRoom.id,
      uid: user.uid,
      from,
      to,
      promotion,
    }).catch((err) => {
      if (!mountedRef.current) return;
      setErrorBanner(formatPvpFirestoreError(err, 'Gagal menyimpan langkah ke Firestore.'));
    });
  };

  const handleResign = () => {
    if (!activeRoom || !user?.uid) return;
    setErrorBanner('');
    void resignPvpRoom({ roomId: activeRoom.id, uid: user.uid }).catch((err) => {
      if (!mountedRef.current) return;
      setErrorBanner(formatPvpFirestoreError(err, 'Gagal memproses penyerahan.'));
    });
  };

  const handleRematch = () => {
    if (!activeRoom || !user?.uid) return;
    setErrorBanner('');
    setMatchSaveNote('');
    prevHistoryLenRef.current = 0;
    void rematchPvpRoom({ roomId: activeRoom.id, uid: user.uid }).catch((err) => {
      if (!mountedRef.current) return;
      setErrorBanner(formatPvpFirestoreError(err, 'Gagal memulai tanding ulang.'));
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
      setErrorBanner(formatPvpFirestoreError(err, 'Gagal mengirim pesan obrolan.'));
    });
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showNotice(`${label} disalin.`);
    } catch {
      setErrorBanner(`Gagal menyalin ${label}.`);
    }
  };

  const shareUrl = activeRoom ? `${window.location.origin}/?room=${activeRoom.id}` : '';

  const connLabel =
    connState === 'connected'
      ? 'Terhubung'
      : connState === 'connecting'
        ? 'Menghubungkan...'
        : 'Terputus';

  const statusHeadline = useMemo(() => {
    if (!activeRoom) return '';
    if (activeRoom.status === 'waiting') {
      return `Menunggu lawan bergabung ke meja ${activeRoom.id}...`;
    }
    if (activeRoom.status === 'finished') {
      return activeRoom.resultText || 'Permainan selesai.';
    }
    const turnName = activeRoom.turn === 'w' ? 'Putih' : 'Hitam';
    const youTag = seat === activeRoom.turn ? ' (Giliran Anda)' : '';
    const checkTag = activeRoom.inCheck ? ' · Skak' : '';
    return `Giliran ${turnName}${youTag}${checkTag}`;
  }, [activeRoom, seat]);

  const myDelta =
    activeRoom?.eloSummary && (seat === 'w' || seat === 'b')
      ? seat === 'w'
        ? activeRoom.eloSummary.whiteDelta
        : activeRoom.eloSummary.blackDelta
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
            Lobby PvP &amp; Peringkat ELO
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Mainkan catur online berperingkat atau santai, pantau papan peringkat, dan simpan riwayat Anda.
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
              Muat Ulang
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
          {/* Lobby main navigation tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Bagian lobby PvP"
              className="grid w-full max-w-lg grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-1"
            >
              {(
                [
                  ['rooms', 'Meja PvP', Users],
                  ['leaderboard', 'Peringkat', Trophy],
                  ['history', 'Riwayat', History],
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

            {profile ? (
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[var(--ok)]" aria-hidden="true" />
                <span className="max-w-[120px] truncate">{profile.displayName}</span>
                <span className="font-mono text-[var(--accent)]">{profile.elo}</span>
                <span className="hidden text-[var(--ink-muted)] sm:inline">{profile.rankTier}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
              >
                <Award className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                Masuk untuk Simpan ELO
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
                  Buat Meja Baru
                </h2>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">Nama Anda</span>
                  <input
                    type="text"
                    maxLength={24}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Contoh: Andi"
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">
                    Nama Meja (opsional)
                  </span>
                  <input
                    type="text"
                    maxLength={40}
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Contoh: Duel Rapid Malam"
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">Jenis (ELO)</span>
                    <select
                      value={roomRated ? 'rated' : 'casual'}
                      onChange={(e) => setRoomRated(e.target.value === 'rated')}
                      className="min-h-[42px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    >
                      <option value="rated">Berperingkat</option>
                      <option value="casual">Santai</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">Kontrol Waktu</span>
                    <select
                      value={timeControl}
                      onChange={(e) => setTimeControl(e.target.value as TimeControl)}
                      className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    >
                      {(Object.keys(TIME_CONTROL_LABELS) as TimeControl[]).map((tc) => (
                        <option key={tc} value={tc}>
                          {TIME_CONTROL_LABELS[tc]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">Pilih Warna</span>
                  <select
                    value={preferredColor}
                    onChange={(e) => setPreferredColor(e.target.value as 'random' | 'w' | 'b')}
                    className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    <option value="random">Acak (Putih / Hitam)</option>
                    <option value="w">Putih (Jalan dulu)</option>
                    <option value="b">Hitam</option>
                  </select>
                </label>

                {(!user || !user.emailVerified) && (
                  <p className="rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 py-2 text-xs text-[var(--ink-muted)]">
                    Anda dapat melihat &amp; menonton meja secara langsung. Untuk membuat meja atau bermain,{' '}
                    <button
                      type="button"
                      onClick={onOpenAccount}
                      className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
                    >
                      masuk dengan akun terverifikasi
                    </button>
                    .
                  </p>
                )}

                <button
                  type="submit"
                  disabled={connState !== 'connected' || busyAction || !user || !user.emailVerified}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {busyAction ? 'Membuat Meja...' : 'Buat Meja PvP'}
                </button>

                <div className="border-t border-[var(--border)] pt-4">
                  <label htmlFor="join-room-code" className="text-xs font-semibold text-[var(--ink-muted)]">
                    Punya Kode Meja?
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="join-room-code"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="Contoh: K7M4P2"
                      className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 font-mono text-sm uppercase tracking-wider text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    />
                    <button
                      type="button"
                      disabled={connState !== 'connected'}
                      onClick={() => handleJoinRoom(joinCode)}
                      className="inline-flex min-h-[42px] shrink-0 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-4 text-sm font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)] disabled:opacity-50"
                    >
                      Gabung
                    </button>
                  </div>
                </div>
              </form>

              {/* Active rooms list */}
              <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
                    Daftar Meja Aktif
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)]">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {filteredRooms.length} / {rooms.length} meja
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
                      placeholder="Cari nama meja, kode, atau pemain..."
                      aria-label="Cari meja PvP"
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-page)] pl-8 pr-3 text-xs text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                    />
                  </div>
                  <select
                    value={ratedFilter}
                    aria-label="Filter jenis meja"
                    onChange={(e) => setRatedFilter(e.target.value as RatedFilter)}
                    className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)]"
                  >
                    <option value="all">Semua Jenis</option>
                    <option value="rated">Berperingkat</option>
                    <option value="casual">Santai</option>
                  </select>
                  <select
                    value={timeFilter}
                    aria-label="Filter kontrol waktu"
                    onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
                    className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)]"
                  >
                    <option value="all">Semua Waktu</option>
                    {(Object.keys(TIME_CONTROL_LABELS) as TimeControl[]).map((tc) => (
                      <option key={tc} value={tc}>
                        {TIME_CONTROL_LABELS[tc]}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredRooms.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-12 text-center">
                    <p className="text-sm font-medium text-[var(--ink-main)]">
                      {rooms.length === 0
                        ? 'Belum ada meja PvP aktif saat ini.'
                        : 'Tidak ada meja yang cocok dengan filter.'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      {rooms.length === 0
                        ? 'Buat meja baru di sebelah kiri lalu bagikan kodenya ke lawan Anda.'
                        : 'Ubah kata kunci pencarian atau pilih filter lain.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)] overflow-hidden rounded-lg border border-[var(--border)]">
                    {filteredRooms.map((r) => {
                      const hasOpenSeat = !r.players.w || !r.players.b;
                      const statusLabel =
                        r.status === 'waiting'
                          ? 'Menunggu'
                          : r.status === 'playing'
                            ? 'Bermain'
                            : 'Selesai';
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
                                {r.rated ? 'Berperingkat' : 'Santai'}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {TIME_CONTROL_LABELS[r.timeControl]}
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
                                Putih:{' '}
                                {r.players.w
                                  ? `${r.players.w.name} (${r.players.w.elo} · ${r.players.w.rankTier})`
                                  : '(Kosong)'}
                              </span>
                              <span>
                                Hitam:{' '}
                                {r.players.b
                                  ? `${r.players.b.name} (${r.players.b.elo} · ${r.players.b.rankTier})`
                                  : '(Kosong)'}
                              </span>
                              {r.spectatorCount > 0 && <span>{r.spectatorCount} penonton</span>}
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
                            {hasOpenSeat ? 'Gabung' : 'Tonton'}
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
                    Papan Peringkat ELO
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    50 pemain teratas berdasarkan rating ELO dari pertandingan PvP berperingkat.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={leaderboardLoading}
                  onClick={() => void loadLeaderboard()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Segarkan
                </button>
              </div>

              {leaderboardError && (
                <div role="alert" className="rounded-lg border border-[var(--err)] bg-[var(--err-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--err)]">
                  {leaderboardError}
                </div>
              )}

              {leaderboardLoading ? (
                <div className="py-12 text-center text-sm text-[var(--ink-muted)]">
                  Memuat papan peringkat...
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-12 text-center">
                  <p className="text-sm font-medium text-[var(--ink-main)]">
                    Belum ada pemain terdaftar di papan peringkat.
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Masuk dengan Google dan selesaikan pertandingan berperingkat pertama Anda.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--bg-inset)] text-[11px] font-semibold text-[var(--ink-muted)]">
                        <th className="px-3 py-2.5 w-14">Rank</th>
                        <th className="px-3 py-2.5">Pemain</th>
                        <th className="px-3 py-2.5">Tingkat</th>
                        <th className="px-3 py-2.5 text-right">ELO</th>
                        <th className="px-3 py-2.5 text-right">M / K / S</th>
                        <th className="px-3 py-2.5 text-right">Rasio Menang</th>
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
                                {row.photoURL ? (
                                  <img
                                    src={row.photoURL}
                                    alt={row.displayName}
                                    referrerPolicy="no-referrer"
                                    className="h-6 w-6 shrink-0 rounded-full border border-[var(--border)] object-cover"
                                  />
                                ) : (
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-[var(--accent-fg)]">
                                    {row.displayName.slice(0, 1).toUpperCase()}
                                  </span>
                                )}
                                <span className="truncate font-semibold text-[var(--ink-main)]">
                                  {row.displayName}
                                  {isMe ? ' (Anda)' : ''}
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-[var(--ink-muted)]">{row.rankTier}</td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-[var(--accent)]">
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
                    Masuk untuk melihat statistik ELO dan riwayat pertandingan Anda.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                  >
                    <Award className="h-4 w-4" aria-hidden="true" />
                    Masuk / Daftar Akun
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
                        Statistik &amp; Riwayat ({profile.displayName})
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Tingkat saat ini: <strong>{profile.rankTier}</strong> · Puncak ELO:{' '}
                        <strong>{profile.peakElo}</strong>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={onOpenAccount}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
                      >
                        Kelola Akun
                      </button>
                      <button
                        type="button"
                        disabled={historyLoading}
                        onClick={() => void loadMatchHistory(user.uid)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${historyLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                        Muat Ulang
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">ELO Saat Ini</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--accent)]">
                        {profile.elo}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Total Main</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--ink-main)]">
                        {profile.gamesPlayed}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Menang</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--ok)]">
                        {profile.wins}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Kalah / Seri</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--ink-main)]">
                        {profile.losses} / {profile.draws}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3 col-span-2 sm:col-span-1">
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Rasio Menang</div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-[var(--ink-main)]">
                        {formatWinRate(profile.wins, profile.gamesPlayed)}
                      </div>
                    </div>
                  </div>

                  {historyError && (
                    <div role="alert" className="rounded-lg border border-[var(--err)] bg-[var(--err-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--err)]">
                      {historyError}
                    </div>
                  )}

                  {historyLoading ? (
                    <div className="py-8 text-center text-sm text-[var(--ink-muted)]">
                      Memuat riwayat pertandingan...
                    </div>
                  ) : matchHistory.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-10 text-center">
                      <p className="text-sm font-medium text-[var(--ink-main)]">
                        Belum ada riwayat pertandingan PvP yang tersimpan.
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        Selesaikan satu pertandingan di tab Meja PvP untuk mulai mencatat skor.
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
                                {m.result === 'win' ? 'Menang' : m.result === 'loss' ? 'Kalah' : 'Seri'}
                              </span>
                              <span className="font-semibold text-[var(--ink-main)]">
                                vs {m.opponentName} ({m.opponentElo})
                              </span>
                              <span className="text-[var(--ink-muted)]">
                                · {TIME_CONTROL_LABELS[m.timeControl]}
                              </span>
                              <span className="text-[var(--ink-muted)]">
                                · {m.rated ? 'Berperingkat' : 'Santai'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              {m.resultText} · Meja {m.roomId} · {m.movesCount} langkah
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
                              <span className="text-[var(--ink-muted)]">Santai</span>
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
                    {activeRoom.rated ? 'Berperingkat (ELO)' : 'Santai'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {TIME_CONTROL_LABELS[activeRoom.timeControl]}
                  </span>
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  Posisi Anda:{' '}
                  <strong className="text-[var(--ink-main)]">
                    {seat === 'w' ? 'Putih' : seat === 'b' ? 'Hitam' : 'Penonton'}
                  </strong>
                  {` · Partai #${activeRoom.gameNumber}`}
                  {activeRoom.spectatorCount > 0 ? ` · ${activeRoom.spectatorCount} penonton` : ''}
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
                onClick={() => void copyText(activeRoom.id, 'Kode meja')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Salin Kode
              </button>
              <button
                type="button"
                onClick={() => void copyText(shareUrl, 'Link undangan')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)]"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Link Undangan
              </button>
              {activeRoom.status === 'playing' && (seat === 'w' || seat === 'b') && (
                <button
                  type="button"
                  onClick={handleResign}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--err)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--err)] hover:bg-[var(--err-soft)]"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  Menyerah
                </button>
              )}
              {activeRoom.status === 'finished' && (seat === 'w' || seat === 'b') && (
                <button
                  type="button"
                  onClick={handleRematch}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Tanding Ulang
                </button>
              )}
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Keluar
              </button>
            </div>
          </div>

          {activeRoom.status === 'finished' && (myDelta !== null || matchSaveNote) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {myDelta !== null && activeRoom.rated && (
                  <span
                    className={`font-mono text-sm font-bold ${
                      myDelta > 0
                        ? 'text-[var(--ok)]'
                        : myDelta < 0
                          ? 'text-[var(--err)]'
                          : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    Perkiraan ELO Anda: {formatEloDelta(myDelta)}
                  </span>
                )}
                {matchSaveNote && (
                  <span className="text-[var(--ink-muted)]">{matchSaveNote}</span>
                )}
              </div>
              {!user && activeRoom.rated && (
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
                >
                  Masuk Sekarang
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,532px)_minmax(0,1fr)]">
            {/* Live PvP Chessboard */}
            <section aria-label="Papan PvP Online">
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
                <span>{statusHeadline}</span>
                {openingName && (
                  <span className="text-xs font-normal italic text-[var(--ink-muted)]">
                    {openingName}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5">
                  <div className="flex items-center justify-between font-semibold text-[var(--ink-muted)]">
                    <span>Putih</span>
                    {activeRoom.players.w && (
                      <span className="font-mono text-[var(--accent)]">
                        {activeRoom.players.w.elo}
                        {activeRoom.eloSummary ? ` (${formatEloDelta(activeRoom.eloSummary.whiteDelta)})` : ''}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate font-semibold text-[var(--ink-main)]">
                    {activeRoom.players.w ? activeRoom.players.w.name : 'Menunggu...'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    {activeRoom.players.w
                      ? `${activeRoom.players.w.rankTier} · ${activeRoom.players.w.connected ? 'Online' : 'Terputus'}`
                      : 'Kursi kosong'}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5">
                  <div className="flex items-center justify-between font-semibold text-[var(--ink-muted)]">
                    <span>Hitam</span>
                    {activeRoom.players.b && (
                      <span className="font-mono text-[var(--accent)]">
                        {activeRoom.players.b.elo}
                        {activeRoom.eloSummary ? ` (${formatEloDelta(activeRoom.eloSummary.blackDelta)})` : ''}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate font-semibold text-[var(--ink-main)]">
                    {activeRoom.players.b ? activeRoom.players.b.name : 'Menunggu...'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    {activeRoom.players.b
                      ? `${activeRoom.players.b.rankTier} · ${activeRoom.players.b.connected ? 'Online' : 'Terputus'}`
                      : 'Kursi kosong'}
                  </div>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Panel meja PvP"
                className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-1"
              >
                {(
                  [
                    ['chat', 'Obrolan Meja'],
                    ['scoresheet', 'Buku Skor'],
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
                          Sapa lawan Anda di obrolan meja ini.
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
                              {entry.seat === 'w' ? 'Putih' : entry.seat === 'b' ? 'Hitam' : 'Penonton'})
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
                        placeholder="Tulis pesan ke lawan..."
                        aria-label="Pesan obrolan meja"
                        className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                      />
                      <button
                        type="submit"
                        disabled={connState !== 'connected' || !user || !user.emailVerified}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Kirim
                      </button>
                    </form>
                  </div>
                ) : (
                  <ScoresheetPanel
                    history={activeRoom.history}
                    pgn={activeRoom.pgn}
                    fen={activeRoom.fen}
                    onCopyPgn={() => void copyText(activeRoom.pgn, 'Notasi PGN')}
                    onCopyFen={() => void copyText(activeRoom.fen, 'Posisi FEN')}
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
    </div>
  );
}
