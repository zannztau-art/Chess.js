import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import {
  Copy,
  Flag,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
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
import type { PublicRoomState, RoomChatEntry, SeatRole } from '../lib/pvpLobbyLogic';
import { ChessBoard, type ActiveAnimation } from './ChessBoard';
import { ScoresheetPanel } from './ScoresheetPanel';
import { PromotionModal } from './PromotionModal';

interface LobbyViewProps {
  initialRoomCode?: string;
}

const SESSION_ROOM_KEY = 'chess_js_pvp_session';
const PLAYER_NAME_KEY = 'chess_js_pvp_name';

type ConnectionState = 'connecting' | 'connected' | 'disconnected';
type RoomRightTab = 'chat' | 'scoresheet';

export function LobbyView({ initialRoomCode }: LobbyViewProps) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const mountedRef = useRef(true);
  const chatLogRef = useRef<HTMLDivElement>(null);
  const animIdRef = useRef(1);
  const didAutoJoinRef = useRef(false);

  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [rooms, setRooms] = useState<PublicRoomState[]>([]);
  const [activeRoom, setActiveRoom] = useState<PublicRoomState | null>(null);
  const [seat, setSeat] = useState<SeatRole | null>(null);
  const [playerToken, setPlayerToken] = useState<string | null>(null);
  const [roomChat, setRoomChat] = useState<RoomChatEntry[]>([]);
  const [errorBanner, setErrorBanner] = useState('');
  const [noticeText, setNoticeText] = useState('');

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
  const [joinCode, setJoinCode] = useState((initialRoomCode || '').toUpperCase());
  const [chatInput, setChatInput] = useState('');
  const [roomTab, setRoomTab] = useState<RoomRightTab>('chat');

  // Board interaction states for live room
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Move[]>([]);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square; color: 'w' | 'b' } | null>(null);
  const [activeAnim, setActiveAnim] = useState<ActiveAnimation | null>(null);

  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;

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
    }, 2400);
  }, []);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    setErrorBanner('Koneksi WebSocket sedang terputus. Mencoba menyambung kembali...');
    return false;
  }, []);

  const connect = useCallback(() => {
    if (!mountedRef.current) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

    setConnState('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/lobby`);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mountedRef.current) {
        ws.close();
        return;
      }
      reconnectAttemptsRef.current = 0;
      setConnState('connected');
      setErrorBanner('');

      // Restore previous room session if available
      try {
        const savedRaw = sessionStorage.getItem(SESSION_ROOM_KEY);
        if (savedRaw) {
          const saved = JSON.parse(savedRaw) as { roomId?: string; playerToken?: string };
          if (saved.roomId && saved.playerToken && !didAutoJoinRef.current) {
            didAutoJoinRef.current = true;
            ws.send(
              JSON.stringify({
                type: 'room:join',
                roomId: saved.roomId,
                playerToken: saved.playerToken,
                playerName: playerNameRef.current.trim() || 'Pemain',
              })
            );
            return;
          }
        }
      } catch {
        sessionStorage.removeItem(SESSION_ROOM_KEY);
      }

      if (initialRoomCode && !didAutoJoinRef.current) {
        didAutoJoinRef.current = true;
        setJoinCode(initialRoomCode.toUpperCase());
      }
    };

    ws.onmessage = (event) => {
      if (!mountedRef.current) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (msg.type === 'lobby:update' && Array.isArray(msg.rooms)) {
        setRooms(msg.rooms as PublicRoomState[]);
        return;
      }

      if (msg.type === 'room:joined') {
        const joinedRoom = msg.room as PublicRoomState;
        const joinedSeat = msg.seat as SeatRole;
        const token = typeof msg.playerToken === 'string' ? msg.playerToken : null;
        setActiveRoom(joinedRoom);
        setSeat(joinedSeat);
        setPlayerToken(token);
        setRoomChat(Array.isArray(msg.chat) ? (msg.chat as RoomChatEntry[]) : []);
        setSelectedSquare(null);
        setLegalTargets([]);
        setErrorBanner('');
        if (token) {
          try {
            sessionStorage.setItem(
              SESSION_ROOM_KEY,
              JSON.stringify({ roomId: joinedRoom.id, playerToken: token })
            );
          } catch {
            // Ignore storage errors
          }
        }
        return;
      }

      if (msg.type === 'room:state') {
        const nextRoom = msg.room as PublicRoomState;
        setActiveRoom(nextRoom);
        setSelectedSquare(null);
        setLegalTargets([]);
        if (msg.lastMoveObj && typeof msg.lastMoveObj === 'object') {
          const mv = msg.lastMoveObj as Move;
          const token = animIdRef.current++;
          setActiveAnim({ move: mv, token });
          window.setTimeout(() => {
            if (mountedRef.current) setActiveAnim(null);
          }, 250);
        }
        return;
      }

      if (msg.type === 'room:chat' && msg.message) {
        const entry = msg.message as RoomChatEntry;
        setRoomChat((prev) => (prev.some((m) => m.id === entry.id) ? prev : [...prev, entry]));
        return;
      }

      if (msg.type === 'room:error' && typeof msg.error === 'string') {
        setErrorBanner(msg.error);
        if (/tidak ditemukan/i.test(msg.error)) {
          try {
            sessionStorage.removeItem(SESSION_ROOM_KEY);
          } catch {
            // Ignore
          }
        }
      }
    };

    ws.onclose = () => {
      if (!mountedRef.current) return;
      wsRef.current = null;
      setConnState('disconnected');
      if (reconnectAttemptsRef.current < 5) {
        const delay = Math.min(5000, 600 * Math.pow(2, reconnectAttemptsRef.current));
        reconnectAttemptsRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(() => connect(), delay);
      }
    };

    ws.onerror = () => {
      setErrorBanner((prev) => prev || 'Gagal terhubung ke server lobby PvP.');
    };
  }, [initialRoomCode]);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  // Build chess.js view instance from authoritative server FEN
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
  const flipped = seat === 'b';

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner('');
    sendWs({
      type: 'room:create',
      name: roomName.trim(),
      playerName: playerName.trim() || 'Pemain 1',
      preferredColor,
    });
    setRoomName('');
  };

  const handleJoinRoom = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setErrorBanner('Masukkan kode meja terlebih dahulu.');
      return;
    }
    setErrorBanner('');
    sendWs({
      type: 'room:join',
      roomId: clean,
      playerName: playerName.trim() || 'Pemain 2',
    });
  };

  const handleLeaveRoom = () => {
    sendWs({ type: 'room:leave' });
    setActiveRoom(null);
    setSeat(null);
    setPlayerToken(null);
    setRoomChat([]);
    setSelectedSquare(null);
    setLegalTargets([]);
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
    if (!activeRoom) return;
    sendWs({
      type: 'room:move',
      roomId: activeRoom.id,
      from,
      to,
      ...(promotion ? { promotion } : {}),
    });
    setSelectedSquare(null);
    setLegalTargets([]);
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
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatInput('');
    sendWs({
      type: 'room:chat',
      roomId: activeRoom.id,
      text: trimmed,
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

  const shareUrl = activeRoom
    ? `${window.location.origin}/?room=${activeRoom.id}`
    : '';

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

  // Suppress unused warning on playerToken (kept for debugging/state clarity)
  void playerToken;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
            Lobby PvP Online
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Buat meja, bagikan kode undangan, dan mainkan catur real-time langsung antar pemain.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
          {!activeRoom && (
            <button
              type="button"
              onClick={() => sendWs({ type: 'lobby:list' })}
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
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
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
                className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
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
                placeholder="Contoh: Duel Santai"
                className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">Pilih Warna</span>
              <select
                value={preferredColor}
                onChange={(e) => setPreferredColor(e.target.value as 'random' | 'w' | 'b')}
                className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <option value="random">Acak (Putih / Hitam)</option>
                <option value="w">Putih (Jalan dulu)</option>
                <option value="b">Hitam</option>
              </select>
            </label>

            <button
              type="submit"
              disabled={connState !== 'connected'}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Buat Meja PvP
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
                  className="min-h-[44px] flex-1 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-3 font-mono text-sm uppercase tracking-wider text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                />
                <button
                  type="button"
                  disabled={connState !== 'connected'}
                  onClick={() => handleJoinRoom(joinCode)}
                  className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-4 text-sm font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)] disabled:opacity-50"
                >
                  Gabung
                </button>
              </div>
            </div>
          </form>

          {/* Active rooms list */}
          <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
                Daftar Meja Aktif
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)]">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {rooms.length} meja
              </span>
            </div>

            {rooms.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-12 text-center">
                <p className="text-sm font-medium text-[var(--ink-main)]">
                  Belum ada meja PvP aktif saat ini.
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Buat meja baru di sebelah kiri lalu bagikan kodenya ke lawan Anda.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] overflow-hidden rounded-lg border border-[var(--border)]">
                {rooms.map((r) => {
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
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[var(--ink-main)]">{r.name}</span>
                          <span className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink-main)]">
                            {r.id}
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
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                          <span>
                            Putih: {r.players.w ? r.players.w.name : '(Kosong)'}
                          </span>
                          <span>
                            Hitam: {r.players.b ? r.players.b.name : '(Kosong)'}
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
      ) : (
        <div className="space-y-4">
          {/* Active room toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold text-[var(--ink-main)]">
                    {activeRoom.name}
                  </span>
                  <span className="rounded bg-[var(--bg-inset)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--ink-main)]">
                    {activeRoom.id}
                  </span>
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  Posisi Anda:{' '}
                  <strong className="text-[var(--ink-main)]">
                    {seat === 'w' ? 'Putih' : seat === 'b' ? 'Hitam' : 'Penonton'}
                  </strong>
                  {activeRoom.spectatorCount > 0 ? ` · ${activeRoom.spectatorCount} penonton` : ''}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                  onClick={() => sendWs({ type: 'room:resign', roomId: activeRoom.id })}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--err)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--err)] hover:bg-[var(--err-soft)]"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  Menyerah
                </button>
              )}
              {activeRoom.status === 'finished' && (seat === 'w' || seat === 'b') && (
                <button
                  type="button"
                  onClick={() => sendWs({ type: 'room:rematch', roomId: activeRoom.id })}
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

          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,532px)_minmax(0,1fr)]">
            {/* Live PvP Chessboard */}
            <section aria-label="Papan PvP Online">
              <ChessBoard
                board={board}
                turn={activeRoom.turn}
                flipped={flipped}
                gameMode="sandbox"
                selectedSquare={selectedSquare}
                legalTargets={legalTargets}
                lastMove={activeRoom.lastMove}
                inCheck={activeRoom.inCheck}
                isGameOver={activeRoom.status === 'finished'}
                isBusy={activeRoom.status !== 'playing' || !isMyTurn}
                isHumanTurn={isMyTurn}
                evalLabel={evalLabel}
                evalPercent={evalPercent}
                activeAnimation={activeAnim}
                onSquareClick={handleSquareClick}
                onPieceDrop={attemptBoardMove}
              />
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
                  <div className="font-semibold text-[var(--ink-muted)]">Putih</div>
                  <div className="mt-0.5 truncate font-semibold text-[var(--ink-main)]">
                    {activeRoom.players.w ? activeRoom.players.w.name : 'Menunggu...'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    {activeRoom.players.w
                      ? activeRoom.players.w.connected
                        ? 'Online'
                        : 'Terputus'
                      : 'Kursi kosong'}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5">
                  <div className="font-semibold text-[var(--ink-muted)]">Hitam</div>
                  <div className="mt-0.5 truncate font-semibold text-[var(--ink-main)]">
                    {activeRoom.players.b ? activeRoom.players.b.name : 'Menunggu...'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    {activeRoom.players.b
                      ? activeRoom.players.b.connected
                        ? 'Online'
                        : 'Terputus'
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
                              {entry.senderName} ({entry.seat === 'w' ? 'Putih' : entry.seat === 'b' ? 'Hitam' : 'Penonton'})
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
                        className="min-h-[44px] flex-1 min-w-0 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                      />
                      <button
                        type="submit"
                        disabled={connState !== 'connected'}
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
