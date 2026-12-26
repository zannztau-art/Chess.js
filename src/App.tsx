import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import { ArrowLeft, ArrowUpDown, BookOpen, Clock, Megaphone, Moon, Pause, Play, RotateCcw, Shield, Sun, Undo2, User, Volume2, VolumeX, X } from 'lucide-react';
import {
  evalToPercentage,
  evaluateBoard,
  explainInvalidCode,
  formatEvalLabel,
  getBestAiMove,
  isHumanTurnForMode,
  PIECE_NAMES,
  resolveSmartMove,
  type GameMode,
} from './lib/chessLogic';
import {
  buildChessSystemPrompt,
  callProviderApi,
  parseBotJson,
  PROVIDERS,
  type ApiProvider,
  type ApiTurnMessage,
} from './lib/chatbotApi';
import { ChessBoard, type ActiveAnimation } from './components/ChessBoard';
import { ChatbotPanel, type UiChatMessage } from './components/ChatbotPanel';
import { CodeConsolePanel, type ConsoleEntry } from './components/CodeConsolePanel';
import { ScoresheetPanel } from './components/ScoresheetPanel';
import { PromotionModal } from './components/PromotionModal';
import { LobbyView } from './components/LobbyView';
import { LobbyHubView, type PvPStartTab } from './components/LobbyHubView';
import { AccountModal } from './components/AccountModal';
import { AdminAutoPlayBar, AdminPanel, type AutoPlayDelayMs, type AutoPlayDepth } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, PRIMARY_ADMIN_UID, useAuth } from './contexts/AuthContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { LANGUAGES, type LanguageCode } from './lib/i18n';
import { COACH_STORAGE_KEY, DEFAULT_COACH_ID, getCoachById, isValidCoachId, type CoachId } from './lib/coaches';
import {
  DENIA_DEFAULT_DEPTH,
  detectPlayerBlunder,
  evaluateDeniaPosition,
  getAutoPlayBudget,
  getBestDeniaMoveAsync,
  getDeniaDialog,
  isEndgamePosition,
  pickRandomPlaystyle,
  shouldSwitchPlaystyle,
  type DeniaDialogEvent,
  type DeniaPlaystyle,
} from './lib/deniaEngine';
import {
  formatOpeningContextForAi,
  getOpeningCategoryColor,
  matchOpeningFromHistory,
  pickRandomDeniaOpening,
} from './lib/openingBook';
import { classifyPlayedMove, type MoveClassification } from './lib/moveClassifier';
import {
  ambientAudio,
  loadAmbientPrefs,
  saveAmbientPrefs,
  type AmbientAudioPrefs,
  type AmbientTheme,
} from './lib/ambientAudio';

import { getAvatarGlyph } from './lib/profileService';
import { TIER_VISUALS } from './lib/badges';
import { MatchOutcomeOverlay, type MatchOutcomeKind } from './components/MatchOutcomeOverlay';
import { TemplateSwitcher } from './components/TemplateSwitcher';
import { FlipBoardStage } from './components/FlipBoardStage';
import {
  DEFAULT_TEMPLATE_ID,
  isValidTemplateId,
  TEMPLATE_STORAGE_KEY,
  type BoardTemplateId,
} from './lib/templates';

const AUTO_PLAY_DELAY_KEY = 'chess_js_autoplay_delay';
const AUTO_PLAY_DEPTH_KEY = 'chess_js_autoplay_depth';
const ANNOUNCEMENT_DISMISS_KEY = 'chess_js_dismissed_announcement';

const AMBIENT_THEME_IDS: ReadonlyArray<AmbientTheme> = ['off', 'lofi', 'hall'];

type AppView = 'hub' | 'simulator' | 'lobby' | 'admin';
type RightTab = 'chat' | 'code' | 'scoresheet';

const VIEW_ORDER: Record<AppView, number> = {
  hub: 0,
  simulator: 1,
  lobby: 2,
  admin: 3,
};

const SESSION_KEY = 'klub_catur_api_cfg';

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

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}

function AppContent() {
  const { user, profile, isAdmin, appSettings } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const canUseAutoPlay = isAdmin || user?.uid === PRIMARY_ADMIN_UID;
  const [accountOpen, setAccountOpen] = useState(false);
  const [headerImgError, setHeaderImgError] = useState(false);
  useEffect(() => {
    setHeaderImgError(false);
  }, [profile?.photoURL]);
  const gameRef = useRef<Chess>(new Chess());
  const nextIdRef = useRef(1);
  const aiTimerRef = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const engineReqIdRef = useRef(0);
  const isAiThinkingRef = useRef(false);
  const isCalculatingRef = useRef(false);
  const chatAbortRef = useRef<AbortController | null>(null);
  const apiHistoryRef = useRef<ApiTurnMessage[]>([]);
  const classifyTokenRef = useRef(0);
  const autoPlayTimerRef = useRef<number | null>(null);
  const deniaLastSwitchPlyRef = useRef(0);
  const deniaLastEvalRef = useRef<number | null>(null);
  const clockLastTickRef = useRef<number>(Date.now());
  const prevClockPlyRef = useRef<number>(0);

  const initialRoomCode = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('room') || '';
    } catch {
      return '';
    }
  }, []);

  const [view, setView] = useState<AppView>(initialRoomCode ? 'lobby' : 'hub');
  const [slideDir, setSlideDir] = useState<'forward' | 'back'>('forward');
  const [pvpStartTab, setPvpStartTab] = useState<PvPStartTab>('rooms');
  const [rightTab, setRightTab] = useState<RightTab>('chat');
  const [isDark, setIsDark] = useState(false);
  const [templateId, setTemplateId] = useState<BoardTemplateId>(() => {
    try {
      const saved = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
      if (isValidTemplateId(saved)) return saved;
    } catch {
      // Ignore storage access errors
    }
    return DEFAULT_TEMPLATE_ID;
  });

  // Ambient Web Audio API state
  const [audioState, setAudioState] = useState<AmbientAudioPrefs>(() => loadAmbientPrefs());

  // Admin-only Auto-Play Engine state (synced across AdminPanel, Simulator & PvP)
  const [autoPlayEnabled, setAutoPlayEnabled] = useState(false);
  const [autoPlayDelayMs, setAutoPlayDelayMs] = useState<AutoPlayDelayMs>(() => {
    try {
      const saved = Number(window.localStorage.getItem(AUTO_PLAY_DELAY_KEY));
      if (saved === 300 || saved === 600 || saved === 1000) return saved;
    } catch {
      // Ignore storage errors
    }
    return 600;
  });
  const [autoPlayDepth, setAutoPlayDepth] = useState<AutoPlayDepth>(() => {
    try {
      const saved = Number(window.localStorage.getItem(AUTO_PLAY_DEPTH_KEY));
      if (saved === 3 || saved === 4 || saved === 5 || saved === 6) return saved;
    } catch {
      // Ignore storage errors
    }
    return 4;
  });

  // Chess Clock / Stopwatch state (default: unlimited)
  const [clockPreset, setClockPreset] = useState<ClockPresetId>('unlimited');
  const [whiteClockMs, setWhiteClockMs] = useState(0);
  const [blackClockMs, setBlackClockMs] = useState(0);
  const [timeoutWinner, setTimeoutWinner] = useState<'w' | 'b' | null>(null);

  // Dismissed announcement text tracker (automatically resets when admin changes or clears the text)
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string>(() => {
    try {
      return window.localStorage.getItem(ANNOUNCEMENT_DISMISS_KEY) || '';
    } catch {
      return '';
    }
  });

  // Move quality badges (plyIndex -> MoveClassification)
  const [moveQualities, setMoveQualities] = useState<Record<number, MoveClassification>>({});

  // Version counter triggers React re-renders cleanly after mutating gameRef
  const [boardVersion, setBoardVersion] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [isBoardFlipping, setIsBoardFlipping] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>('sandbox');
  const [bossDenia, setBossDenia] = useState(false);
  const [deniaDialogEvent, setDeniaDialogEvent] = useState<DeniaDialogEvent>('start');
  const [deniaPlaystyle, setDeniaPlaystyle] = useState<DeniaPlaystyle>(() => pickRandomPlaystyle());
  const [deniaOpeningId, setDeniaOpeningId] = useState<string | null>(null);
  const preMoveEvalRef = useRef<number | null>(null);
  const [aiDepth, setAiDepth] = useState(2);
  const [aiWhiteDepth, setAiWhiteDepth] = useState(2);
  const [aiBlackDepth, setAiBlackDepth] = useState(2);
  const [aiVsAiRunning, setAiVsAiRunning] = useState(false);
  const [aiVsAiDelayMs, setAiVsAiDelayMs] = useState(650);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square; color: 'w' | 'b' } | null>(null);
  const [activeAnim, setActiveAnim] = useState<ActiveAnimation | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Chatbot API & AI Coach state
  const [coachId, setCoachId] = useState<CoachId>(() => {
    try {
      const saved = window.localStorage.getItem(COACH_STORAGE_KEY);
      if (isValidCoachId(saved)) return saved;
    } catch {
      // Ignore storage access errors
    }
    return DEFAULT_COACH_ID;
  });
  const [apiProvider, setApiProvider] = useState<ApiProvider>('gemini');
  const [apiModel, setApiModel] = useState('gemini-3.5-flash-lite');
  const [apiCustomUrl, setApiCustomUrl] = useState('https://api.groq.com/openai/v1/chat/completions');
  const [apiKey, setApiKey] = useState('');
  const [autoChatReply, setAutoChatReply] = useState(false);
  const [rememberKey, setRememberKey] = useState(false);
  const [configExpanded, setConfigExpanded] = useState(true);
  const [chatMessages, setChatMessages] = useState<UiChatMessage[]>([]);

  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([
    {
      id: 0,
      text: 'Konsol lokal siap. Ketik kode seperti e4 lalu c6, atau pakai tab Chatbot API.',
      tone: 'info',
    },
  ]);

  // Restore optional sessionStorage API config on mount
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const cfg = JSON.parse(raw);
      if (cfg.provider) setApiProvider(cfg.provider);
      if (cfg.model) {
        setApiModel(
          cfg.provider === 'gemini' &&
            (cfg.model === 'gemini-2.5-flash' || cfg.model === 'gemini-2.5-pro')
            ? 'gemini-3.5-flash-lite'
            : cfg.model
        );
      }
      if (cfg.customUrl) setApiCustomUrl(cfg.customUrl);
      if (cfg.apiKey && cfg.provider !== 'gemini') setApiKey(cfg.apiKey);
      if (typeof cfg.autoChatReply === 'boolean') setAutoChatReply(cfg.autoChatReply);
      setRememberKey(true);
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }, []);

  useEffect(() => {
    if (!rememberKey) {
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        provider: apiProvider,
        model: apiModel,
        customUrl: apiCustomUrl,
        apiKey: apiProvider === 'gemini' ? '' : apiKey,
        autoChatReply,
      })
    );
  }, [rememberKey, apiProvider, apiModel, apiCustomUrl, apiKey, autoChatReply]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    if (templateId === DEFAULT_TEMPLATE_ID) {
      document.documentElement.removeAttribute('data-template');
    } else {
      document.documentElement.setAttribute('data-template', templateId);
    }
    try {
      window.localStorage.setItem(TEMPLATE_STORAGE_KEY, templateId);
    } catch {
      // Ignore storage errors
    }
  }, [templateId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COACH_STORAGE_KEY, coachId);
    } catch {
      // Ignore storage errors
    }
  }, [coachId]);

  const cancelPendingEngine = useCallback(() => {
    engineReqIdRef.current++;
    isAiThinkingRef.current = false;
    isCalculatingRef.current = false;
    if (aiTimerRef.current) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    if (autoPlayTimerRef.current) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
    if (animTimerRef.current) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingEngine();
      chatAbortRef.current?.abort();
    };
  }, [cancelPendingEngine]);

  // Persist Admin Auto-Play preferences (delay & depth only; enabled defaults to false on reload)
  useEffect(() => {
    try {
      window.localStorage.setItem(AUTO_PLAY_DELAY_KEY, String(autoPlayDelayMs));
    } catch {
      // Ignore storage errors
    }
  }, [autoPlayDelayMs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AUTO_PLAY_DEPTH_KEY, String(autoPlayDepth));
    } catch {
      // Ignore storage errors
    }
  }, [autoPlayDepth]);

  // Clear stale dismissed announcement key when announcement is turned off or emptied
  useEffect(() => {
    const trimmed = appSettings.announcementText.trim();
    if (!appSettings.announcementEnabled || !trimmed) {
      if (dismissedAnnouncement) {
        setDismissedAnnouncement('');
      }
      try {
        window.localStorage.removeItem(ANNOUNCEMENT_DISMISS_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }, [appSettings.announcementEnabled, appSettings.announcementText, dismissedAnnouncement]);

  // Automatically disable Admin Auto-Play if user is not Admin
  useEffect(() => {
    if (!canUseAutoPlay && autoPlayEnabled) {
      setAutoPlayEnabled(false);
    }
  }, [canUseAutoPlay, autoPlayEnabled]);

  const navigateTo = useCallback((next: AppView) => {
    setView((prev) => {
      if (prev === next) return prev;
      setSlideDir(VIEW_ORDER[next] >= VIEW_ORDER[prev] ? 'forward' : 'back');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return next;
    });
  }, []);

  const handleFlipBoard = useCallback(() => {
    if (isBoardFlipping) return;
    setFlipped((f) => !f);
  }, [isBoardFlipping]);

  const bump = useCallback(() => setBoardVersion((v) => v + 1), []);

  const logConsole = useCallback((text: string, tone: ConsoleEntry['tone'] = 'info') => {
    const id = nextIdRef.current++;
    setConsoleEntries((prev) => [...prev.slice(-39), { id, text, tone }]);
  }, []);

  const appendChat = useCallback(
    (role: UiChatMessage['role'], label: string, text: string, executedMoves?: string[]) => {
      const id = nextIdRef.current++;
      setChatMessages((prev) => [...prev, { id, role, label, text, executedMoves }]);
    },
    []
  );

  // Derived chess state
  const game = gameRef.current;
  const board = game.board();
  const turn = game.turn();
  const history = game.history();
  const inCheck = game.inCheck();
  const inCheckmate = game.isCheckmate();
  const inStalemate = game.isStalemate();
  const inDraw = game.isDraw();
  const isGameOver = game.isGameOver() || timeoutWinner !== null;
  const openingMatch = matchOpeningFromHistory(history);
  const rawEval = evaluateBoard(game);
  const evalLabel = formatEvalLabel(rawEval);
  const evalPercent = evalToPercentage(rawEval);
  const isHumanTurn = isHumanTurnForMode(gameMode, turn);
  const isBusy = isAnimating || isAiThinking || isChatLoading;
  const legalSanSamples = !isGameOver && isHumanTurn ? game.moves().slice(0, 8) : [];
  const pgn = game.pgn() || '*';
  const fen = game.fen();
  const lastMoveBadge = history.length > 0 ? (moveQualities[history.length - 1] ?? null) : null;
  void boardVersion;

  const resetClocks = useCallback((preset: ClockPresetId = clockPreset) => {
    const cfg = CLOCK_PRESETS[preset];
    setWhiteClockMs(cfg.baseMs);
    setBlackClockMs(cfg.baseMs);
    setTimeoutWinner(null);
    clockLastTickRef.current = Date.now();
    prevClockPlyRef.current = gameRef.current.history().length;
  }, [clockPreset]);

  // Apply clock increment when a move completes
  useEffect(() => {
    const cfg = CLOCK_PRESETS[clockPreset];
    if (history.length > prevClockPlyRef.current && history.length > 0 && clockPreset !== 'unlimited' && !cfg.countUp && cfg.incMs > 0) {
      const movedSide = turn === 'w' ? 'b' : 'w';
      if (movedSide === 'w') setWhiteClockMs((v) => v + cfg.incMs);
      else setBlackClockMs((v) => v + cfg.incMs);
    }
    prevClockPlyRef.current = history.length;
    clockLastTickRef.current = Date.now();
  }, [history.length, turn, clockPreset]);

  // Drift-free Chess Clock / Stopwatch ticker
  useEffect(() => {
    if (view !== 'simulator' || clockPreset === 'unlimited' || isGameOver || history.length === 0) {
      return;
    }
    clockLastTickRef.current = Date.now();
    const cfg = CLOCK_PRESETS[clockPreset];
    const id = window.setInterval(() => {
      const now = Date.now();
      const elapsed = now - clockLastTickRef.current;
      clockLastTickRef.current = now;
      if (elapsed <= 0) return;

      if (cfg.countUp) {
        if (turn === 'w') setWhiteClockMs((v) => v + elapsed);
        else setBlackClockMs((v) => v + elapsed);
      } else if (turn === 'w') {
        setWhiteClockMs((prev) => {
          const next = Math.max(0, prev - elapsed);
          if (next === 0 && prev > 0) {
            setTimeoutWinner('b');
          }
          return next;
        });
      } else {
        setBlackClockMs((prev) => {
          const next = Math.max(0, prev - elapsed);
          if (next === 0 && prev > 0) {
            setTimeoutWinner('w');
          }
          return next;
        });
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [view, clockPreset, isGameOver, history.length, turn]);

  // Stop engine & Auto-Play cleanly when countdown hits 00:00
  useEffect(() => {
    if (!timeoutWinner) return;
    cancelPendingEngine();
    setAiVsAiRunning(false);
    setAutoPlayEnabled(false);
    setIsAiThinking(false);
    setIsAnimating(false);
    setActiveAnim(null);
    const winnerLabel = timeoutWinner === 'w' ? t('whiteSide') : t('blackSide');
    logConsole(t('clockTimeoutWin', { winner: winnerLabel }), 'info');
  }, [timeoutWinner, cancelPendingEngine, logConsole, t]);

  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const prevGameOverRef = useRef(false);

  useEffect(() => {
    if (isGameOver && !prevGameOverRef.current) {
      setOutcomeOpen(true);
    } else if (!isGameOver && prevGameOverRef.current) {
      setOutcomeOpen(false);
    }
    prevGameOverRef.current = isGameOver;
  }, [isGameOver]);

  const simOutcomeKind: MatchOutcomeKind = useMemo(() => {
    const winnerSide = timeoutWinner ?? (inCheckmate ? (turn === 'w' ? 'b' : 'w') : null);
    if (!winnerSide) return 'draw';
    if (gameMode === 'ai-black') return winnerSide === 'w' ? 'win' : 'loss';
    if (gameMode === 'ai-white') return winnerSide === 'b' ? 'win' : 'loss';
    return winnerSide === 'w' ? 'white_win' : 'black_win';
  }, [timeoutWinner, inCheckmate, turn, gameMode]);

  const statusText = useMemo(() => {
    if (timeoutWinner) {
      const winner = timeoutWinner === 'w' ? t('whiteSide') : t('blackSide');
      return t('clockTimeoutWin', { winner });
    }
    if (isChatLoading) return t('statusContactingApi');
    if (isAiThinking) {
      return bossDenia && gameMode !== 'ai-vs-ai'
        ? t('statusDeniaThinking')
        : t('statusEngineThinking');
    }
    if (inCheckmate) {
      const winner = turn === 'w' ? t('blackSide') : t('whiteSide');
      return t('statusCheckmate', { winner });
    }
    if (inStalemate) return t('statusStalemate');
    if (inDraw) return t('statusDraw');
    const side = turn === 'w' ? t('whiteSide') : t('blackSide');
    return inCheck ? t('statusCheck', { side }) : t('statusTurn', { side });
  }, [timeoutWinner, isChatLoading, isAiThinking, bossDenia, gameMode, inCheckmate, inStalemate, inDraw, turn, inCheck, t]);

  // Ref mirroring latest state for async callbacks
  const stateRef = useRef({
    gameMode,
    bossDenia,
    deniaPlaystyle,
    deniaOpeningId,
    isAdmin: canUseAutoPlay,
    autoPlayEnabled,
    autoPlayDelayMs,
    autoPlayDepth,
    aiDepth,
    aiWhiteDepth,
    aiBlackDepth,
    aiVsAiRunning,
    aiVsAiDelayMs,
    autoChatReply,
    coachId,
    lang,
    apiProvider,
    apiModel,
    apiKey,
    apiCustomUrl,
    isBusy,
  });
  stateRef.current = {
    gameMode,
    bossDenia,
    deniaPlaystyle,
    deniaOpeningId,
    isAdmin: canUseAutoPlay,
    autoPlayEnabled,
    autoPlayDelayMs,
    autoPlayDepth,
    aiDepth,
    aiWhiteDepth,
    aiBlackDepth,
    aiVsAiRunning,
    aiVsAiDelayMs,
    autoChatReply,
    coachId,
    lang,
    apiProvider,
    apiModel,
    apiKey,
    apiCustomUrl,
    isBusy,
  };

  const scheduleMoveClassification = useCallback((fenBefore: string, playedSan: string, historyAfter: string[]) => {
    const plyIndex = historyAfter.length - 1;
    if (plyIndex < 0) return;
    const epoch = classifyTokenRef.current;
    const isFastAuto = stateRef.current.autoPlayEnabled;
    window.setTimeout(() => {
      if (epoch !== classifyTokenRef.current) return;
      try {
        const result = classifyPlayedMove({
          fenBefore,
          playedSan,
          historyAfter,
          depth: isFastAuto ? 2 : 3,
        });
        if (epoch !== classifyTokenRef.current) return;
        setMoveQualities((prev) => ({ ...prev, [plyIndex]: result }));
      } catch {
        // Ignore transient classification error
      }
    }, isFastAuto ? 180 : 30);
  }, []);

  const runLocalAiMove = useCallback((scheduleNextAi = false, allowSandbox = false) => {
    const g = gameRef.current;
    if (g.isGameOver()) {
      setAiVsAiRunning(false);
      return;
    }
    if (isAiThinkingRef.current || isCalculatingRef.current) return;
    const modeNow = stateRef.current.gameMode;
    if (!allowSandbox && modeNow !== 'ai-vs-ai' && isHumanTurnForMode(modeNow, g.turn())) {
      return;
    }
    const turnColor = g.turn();
    const depthToUse =
      modeNow === 'ai-vs-ai'
        ? turnColor === 'w'
          ? stateRef.current.aiWhiteDepth
          : stateRef.current.aiBlackDepth
        : stateRef.current.aiDepth;

    const isDeniaTurn =
      stateRef.current.bossDenia &&
      (modeNow === 'ai-black' || modeNow === 'ai-white');

    const reqId = ++engineReqIdRef.current;
    isAiThinkingRef.current = true;
    setIsAiThinking(true);
    if (isDeniaTurn) setDeniaDialogEvent('thinking');
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    aiTimerRef.current = window.setTimeout(async () => {
      aiTimerRef.current = null;
      if (reqId !== engineReqIdRef.current) return;
      if (g.isGameOver()) {
        isAiThinkingRef.current = false;
        isCalculatingRef.current = false;
        setIsAiThinking(false);
        setAiVsAiRunning(false);
        return;
      }
      if (stateRef.current.gameMode === 'ai-vs-ai' && scheduleNextAi && !stateRef.current.aiVsAiRunning) {
        isAiThinkingRef.current = false;
        isCalculatingRef.current = false;
        setIsAiThinking(false);
        return;
      }
      if (!allowSandbox && stateRef.current.gameMode !== 'ai-vs-ai' && isHumanTurnForMode(stateRef.current.gameMode, g.turn())) {
        isAiThinkingRef.current = false;
        isCalculatingRef.current = false;
        setIsAiThinking(false);
        return;
      }
      isCalculatingRef.current = true;

      const fenBefore = g.fen();
      const historyBefore = g.history();
      const deniaColor: 'w' | 'b' = g.turn();
      let activeStyle = stateRef.current.deniaPlaystyle;
      if (isDeniaTurn) {
        const evalNowWhite = evaluateDeniaPosition(fenBefore, activeStyle);
        const nextStyle = shouldSwitchPlaystyle(
          historyBefore.length,
          deniaLastSwitchPlyRef.current,
          evalNowWhite,
          deniaColor,
          {
            currentStyle: activeStyle,
            isEndgame: isEndgamePosition(fenBefore),
            inCheck: g.inCheck(),
            lastEvalWhiteCp: deniaLastEvalRef.current,
          }
        );
        deniaLastEvalRef.current = evalNowWhite;
        if (nextStyle && nextStyle !== activeStyle) {
          // Switch playstyle 100% silently in the background
          activeStyle = nextStyle;
          deniaLastSwitchPlyRef.current = historyBefore.length;
          setDeniaPlaystyle(nextStyle);
        }
      }

      const deniaRes = isDeniaTurn
        ? await getBestDeniaMoveAsync(fenBefore, {
            depth: DENIA_DEFAULT_DEPTH,
            maxMs: 800,
            maxNodes: 55000,
            style: activeStyle,
            history: historyBefore,
            preferredOpeningId: stateRef.current.deniaOpeningId,
            useOpeningBook: true,
            shouldAbort: () => reqId !== engineReqIdRef.current,
          })
        : null;
      const result = isDeniaTurn
        ? deniaRes
          ? { move: deniaRes.move, score: deniaRes.scoreCp }
          : null
        : getBestAiMove(fenBefore, depthToUse);

      if (reqId !== engineReqIdRef.current) return;
      isAiThinkingRef.current = false;
      isCalculatingRef.current = false;
      setIsAiThinking(false);
      if (!result) {
        setAiVsAiRunning(false);
        bump();
        return;
      }
      const mv = g.move(result.move);
      const historyAfter = g.history();
      scheduleMoveClassification(fenBefore, mv.san, historyAfter);
      const side = mv.color === 'w' ? 'Putih' : 'Hitam';
      const capNote = mv.captured ? ` dan memakan ${PIECE_NAMES[mv.captured]}` : '';
      if (isDeniaTurn) {
        const bookNote = deniaRes?.fromBook ? ' [Book]' : '';
        logConsole(
          `BOSS Denia (${side}${bookNote}) memilih: ${mv.san}${capNote}.`,
          'ai'
        );
        if (g.isCheckmate()) {
          setDeniaDialogEvent('checkmate_denia');
        } else if (g.isDraw() || g.isStalemate()) {
          setDeniaDialogEvent('draw');
        } else if (deniaRes?.refutedTrap) {
          setDeniaDialogEvent('refute_trap');
        } else if (preMoveEvalRef.current !== null) {
          const playerColor = stateRef.current.gameMode === 'ai-black' ? 'w' : 'b';
          const afterEval = evaluateDeniaPosition(g.fen(), activeStyle);
          if (detectPlayerBlunder(preMoveEvalRef.current, afterEval, playerColor)) {
            setDeniaDialogEvent('blunder');
          } else {
            setDeniaDialogEvent('start');
          }
          preMoveEvalRef.current = null;
        } else {
          setDeniaDialogEvent('start');
        }
      } else {
        logConsole(`Mesin lokal (${side}) memilih kode: ${mv.san}${capNote}.`, 'ai');
      }

      const token = nextIdRef.current++;
      setSelectedSquare(null);
      setLegalTargets([]);
      setLastMove({ from: mv.from, to: mv.to });
      setIsAnimating(true);
      setActiveAnim({ move: mv, token });
      bump();
      const animMs = mv.promotion ? 600 : 250;
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      animTimerRef.current = window.setTimeout(() => {
        animTimerRef.current = null;
        if (reqId !== engineReqIdRef.current) return;
        setIsAnimating(false);
        setActiveAnim(null);
        bump();
        if (g.isGameOver()) {
          setAiVsAiRunning(false);
          setAutoPlayEnabled(false);
          return;
        }
        if (
          stateRef.current.gameMode === 'ai-vs-ai' &&
          stateRef.current.aiVsAiRunning
        ) {
          if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
          aiTimerRef.current = window.setTimeout(
            () => runLocalAiMove(true),
            stateRef.current.aiVsAiDelayMs
          );
        }
      }, animMs);
    }, isDeniaTurn ? 85 : 60);
  }, [bump, logConsole, scheduleMoveClassification]);

  const maybeTriggerAiTurn = useCallback(() => {
    const g = gameRef.current;
    if (g.isGameOver()) {
      setAiVsAiRunning(false);
      return;
    }
    if (isAiThinkingRef.current) return;
    if (stateRef.current.gameMode === 'ai-vs-ai') {
      if (!stateRef.current.aiVsAiRunning) return;
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = window.setTimeout(
        () => runLocalAiMove(true),
        stateRef.current.aiVsAiDelayMs
      );
      return;
    }
    if (!isHumanTurnForMode(stateRef.current.gameMode, g.turn())) {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = window.setTimeout(() => runLocalAiMove(false), 180);
    }
  }, [runLocalAiMove]);

  useEffect(() => {
    if (gameMode !== 'ai-vs-ai') return;
    if (aiVsAiRunning && !isGameOver && !isAnimating && !isAiThinking) {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = window.setTimeout(() => runLocalAiMove(true), 120);
    } else if (!aiVsAiRunning && aiTimerRef.current) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, [gameMode, aiVsAiRunning, isGameOver, isAnimating, isAiThinking, runLocalAiMove]);

  // Admin-only single-step best move via non-blocking Denia engine
  const handleStepBestMove = useCallback(() => {
    if (!stateRef.current.isAdmin) return;
    const g = gameRef.current;
    if (g.isGameOver() || stateRef.current.isBusy || isAiThinkingRef.current || isCalculatingRef.current) return;
    const fenBefore = g.fen();
    const historyBefore = g.history();
    const reqId = ++engineReqIdRef.current;
    isAiThinkingRef.current = true;
    isCalculatingRef.current = true;
    setIsAiThinking(true);
    if (autoPlayTimerRef.current) window.clearTimeout(autoPlayTimerRef.current);
    autoPlayTimerRef.current = window.setTimeout(async () => {
      autoPlayTimerRef.current = null;
      if (reqId !== engineReqIdRef.current || !stateRef.current.isAdmin || g.isGameOver()) {
        if (reqId === engineReqIdRef.current) {
          isAiThinkingRef.current = false;
          isCalculatingRef.current = false;
          setIsAiThinking(false);
        }
        return;
      }
      const budget = getAutoPlayBudget(stateRef.current.autoPlayDelayMs, stateRef.current.autoPlayDepth);
      const deniaRes = await getBestDeniaMoveAsync(fenBefore, {
        depth: budget.targetDepth,
        maxMs: budget.maxMs,
        maxNodes: budget.maxNodes,
        style: stateRef.current.deniaPlaystyle,
        history: historyBefore,
        useOpeningBook: true,
        shouldAbort: () => reqId !== engineReqIdRef.current || !stateRef.current.isAdmin,
      });
      if (reqId !== engineReqIdRef.current) return;
      isAiThinkingRef.current = false;
      isCalculatingRef.current = false;
      setIsAiThinking(false);
      if (!deniaRes) {
        setAutoPlayEnabled(false);
        return;
      }
      const mv = g.move(deniaRes.move);
      const historyAfter = g.history();
      scheduleMoveClassification(fenBefore, mv.san, historyAfter);
      logConsole(
        `[ADMIN AUTO-PLAY] ${mv.color === 'w' ? 'Putih' : 'Hitam'} → ${mv.san}.`,
        'ai'
      );
      const token = nextIdRef.current++;
      setSelectedSquare(null);
      setLegalTargets([]);
      setLastMove({ from: mv.from, to: mv.to });
      setIsAnimating(true);
      setActiveAnim({ move: mv, token });
      bump();
      const animMs = mv.promotion ? 600 : 240;
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      animTimerRef.current = window.setTimeout(() => {
        animTimerRef.current = null;
        if (reqId !== engineReqIdRef.current) return;
        setIsAnimating(false);
        setActiveAnim(null);
        bump();
        if (g.isGameOver()) {
          setAutoPlayEnabled(false);
          return;
        }
        if (
          stateRef.current.gameMode === 'ai-black' ||
          stateRef.current.gameMode === 'ai-white'
        ) {
          maybeTriggerAiTurn();
        }
      }, animMs);
    }, 45);
  }, [bump, logConsole, maybeTriggerAiTurn, scheduleMoveClassification]);

  // Admin-only Auto-Play timer loop (only runs in Simulator when it's human's turn and no engine is thinking)
  useEffect(() => {
    if (!canUseAutoPlay || !autoPlayEnabled || view !== 'simulator') return;
    if (isGameOver) {
      setAutoPlayEnabled(false);
      return;
    }
    if (isBusy || isAiThinkingRef.current || !isHumanTurn) return;
    if (autoPlayTimerRef.current) window.clearTimeout(autoPlayTimerRef.current);
    autoPlayTimerRef.current = window.setTimeout(() => {
      autoPlayTimerRef.current = null;
      if (
        stateRef.current.isAdmin &&
        stateRef.current.autoPlayEnabled &&
        !stateRef.current.isBusy &&
        !isAiThinkingRef.current
      ) {
        handleStepBestMove();
      }
    }, autoPlayDelayMs);
    return () => {
      if (autoPlayTimerRef.current) {
        window.clearTimeout(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    };
  }, [canUseAutoPlay, autoPlayEnabled, autoPlayDelayMs, view, isGameOver, isBusy, isHumanTurn, handleStepBestMove]);

  const sendChatToApi = useCallback(
    async (userMessage: string, isAutoTurn = false) => {
      const trimmed = userMessage.trim();
      if (!trimmed) return;
      const cfg = stateRef.current;

      if (!cfg.apiModel.trim()) {
        appendChat('error', t('chatErrorConfigTitle'), t('chatErrorConfigMsg'));
        return;
      }
      if (!cfg.apiKey.trim() && cfg.apiProvider !== 'gemini' && cfg.apiProvider !== 'custom') {
        appendChat('error', t('chatErrorKeyTitle'), t('chatErrorKeyMsg'));
        setConfigExpanded(true);
        setRightTab('chat');
        return;
      }

      if (!isAutoTurn) {
        appendChat('user', t('chatYou'), trimmed);
      }
      apiHistoryRef.current.push({ role: 'user', content: trimmed });
      if (apiHistoryRef.current.length > 12) {
        apiHistoryRef.current = apiHistoryRef.current.slice(-12);
      }

      setIsChatLoading(true);
      const controller = new AbortController();
      chatAbortRef.current = controller;

      try {
        const g = gameRef.current;
        const turnName = g.turn() === 'w' ? 'Putih' : 'Hitam';
        const statusDesc = g.isCheckmate()
          ? 'Skakmat (permainan selesai)'
          : g.isDraw()
            ? 'Seri / Remis (permainan selesai)'
            : g.inCheck()
              ? `Berjalan (${turnName} sedang Skak)`
              : 'Berjalan normal';

        const systemPrompt = buildChessSystemPrompt({
          turnName,
          statusDesc,
          fen: g.fen(),
          pgn: g.pgn(),
          legalMoves: g.moves(),
          coachId: cfg.coachId,
          lang: cfg.lang,
          openingContext: formatOpeningContextForAi(g.history()),
        });

        const rawReply = await callProviderApi({
          provider: cfg.apiProvider,
          model: cfg.apiModel.trim(),
          apiKey: cfg.apiKey.trim(),
          customUrl: cfg.apiCustomUrl.trim(),
          systemPrompt,
          messages: apiHistoryRef.current,
          signal: controller.signal,
        });

        const parsed = parseBotJson(rawReply);
        apiHistoryRef.current.push({ role: 'assistant', content: parsed.reply });

        if (parsed.action === 'reset') {
          g.reset();
          setLastMove(null);
          setSelectedSquare(null);
          setLegalTargets([]);
          bump();
          logConsole('Chatbot mereset papan ke posisi awal.', 'info');
        } else if (parsed.action === 'undo' && g.history().length > 0) {
          g.undo();
          const hist = g.history({ verbose: true });
          const prev = hist[hist.length - 1];
          setLastMove(prev ? { from: prev.from, to: prev.to } : null);
          bump();
          logConsole('Chatbot membatalkan langkah terakhir.', 'info');
        }

        const activeCoach = getCoachById(cfg.coachId);
        const providerLabel = `${activeCoach.name} · ${cfg.apiModel.trim()}`;
        appendChat('assistant', providerLabel, parsed.reply, parsed.moves);

        setIsChatLoading(false);
        chatAbortRef.current = null;

        if (parsed.moves.length > 0) {
          let idx = 0;
          const step = () => {
            if (idx >= parsed.moves.length || gameRef.current.isGameOver()) {
              bump();
              return;
            }
            const tok = parsed.moves[idx++];
            const mv = resolveSmartMove(gameRef.current, tok);
            if (!mv) {
              appendChat(
                'error',
                t('chatLegalWarnTitle'),
                t('chatLegalWarnMsg', { move: tok })
              );
              bump();
              return;
            }
            const token = nextIdRef.current++;
            setSelectedSquare(null);
            setLegalTargets([]);
            setLastMove({ from: mv.from, to: mv.to });
            setIsAnimating(true);
            setActiveAnim({ move: mv, token });
            bump();
            window.setTimeout(() => {
              setIsAnimating(false);
              setActiveAnim(null);
              bump();
              window.setTimeout(step, 60);
            }, 250);
          };
          step();
        }
      } catch (err: unknown) {
        apiHistoryRef.current.pop();
        if (err instanceof Error && err.name === 'AbortError') {
          appendChat('error', t('chatAbortedTitle'), t('chatAbortedMsg'));
        } else {
          appendChat(
            'error',
            t('chatFailedTitle'),
            err instanceof Error ? err.message : 'Terjadi kesalahan jaringan atau CORS.'
          );
        }
        setIsChatLoading(false);
        chatAbortRef.current = null;
      }
    },
    [appendChat, bump, logConsole, t]
  );

  const executeAnimatedMove = useCallback(
    (
      mv: Move,
      silent = false,
      source: 'human' | 'local-ai' | 'chatbot' = 'human',
      onDone?: () => void,
      fenBefore?: string
    ) => {
      const token = nextIdRef.current++;
      setIsAnimating(true);
      setLastMove({ from: mv.from, to: mv.to });
      setSelectedSquare(null);
      setLegalTargets([]);
      setActiveAnim({ move: mv, token });

      const historyAfter = gameRef.current.history();
      if (fenBefore) {
        scheduleMoveClassification(fenBefore, mv.san, historyAfter);
      }

      if (!silent) {
        const side = mv.color === 'w' ? 'Putih' : 'Hitam';
        const op = matchOpeningFromHistory(historyAfter)?.name ?? '';
        const capNote = mv.captured ? ` (memakan ${PIECE_NAMES[mv.captured]})` : '';
        logConsole(
          `${side} melangkah ${mv.san} (${mv.from} ke ${mv.to})${capNote}${op ? `, Pembukaan: ${op}` : ''}.`,
          'ok'
        );
      }
      bump();

      const animMs = mv.promotion ? 600 : 250;
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      animTimerRef.current = window.setTimeout(() => {
        animTimerRef.current = null;
        setIsAnimating(false);
        setActiveAnim(null);
        bump();
        if (onDone) {
          onDone();
          return;
        }
        const g = gameRef.current;
        const cfg = stateRef.current;
        if (g.isGameOver()) {
          if (cfg.bossDenia && source === 'human') {
            setDeniaDialogEvent(g.isCheckmate() ? 'checkmate_player' : 'draw');
          }
          return;
        }
        if (source === 'human' && cfg.gameMode === 'sandbox' && cfg.autoChatReply) {
          if (cfg.apiKey.trim() || cfg.apiProvider === 'gemini' || cfg.apiProvider === 'custom') {
            void sendChatToApi(t('chatAutoPrompt', { move: mv.san }), true);
            return;
          }
        }
        maybeTriggerAiTurn();
      }, animMs);
    },
    [bump, logConsole, maybeTriggerAiTurn, scheduleMoveClassification, sendChatToApi, t]
  );

  const playSequence = useCallback(
    (tokens: string[]) => {
      let idx = 0;
      const step = () => {
        const g = gameRef.current;
        if (idx >= tokens.length || g.isGameOver()) {
          maybeTriggerAiTurn();
          return;
        }
        const tok = tokens[idx++];
        const fenBefore = g.fen();
        const mv = resolveSmartMove(g, tok);
        if (!mv) {
          logConsole(explainInvalidCode(g, tok), 'err');
          bump();
          return;
        }
        executeAnimatedMove(
          mv,
          false,
          'human',
          () => {
            window.setTimeout(step, 60);
          },
          fenBefore
        );
      };
      step();
    },
    [bump, executeAnimatedMove, logConsole, maybeTriggerAiTurn]
  );

  const attemptBoardMove = (from: Square, to: Square) => {
    const g = gameRef.current;
    const moves = g.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (moves.length === 0) {
      setSelectedSquare(null);
      setLegalTargets([]);
      return;
    }
    if (moves.some((m) => m.promotion)) {
      setPendingPromo({ from, to, color: g.turn() });
      return;
    }
    if (stateRef.current.bossDenia && (stateRef.current.gameMode === 'ai-black' || stateRef.current.gameMode === 'ai-white')) {
      preMoveEvalRef.current = evaluateDeniaPosition(g.fen());
    }
    const fenBefore = g.fen();
    const mv = g.move({ from, to });
    if (mv) executeAnimatedMove(mv, false, 'human', undefined, fenBefore);
  };

  const handleSquareClick = (sqName: Square) => {
    const g = gameRef.current;
    if (isBusy || g.isGameOver() || !isHumanTurn) return;

    if (selectedSquare === sqName) {
      setSelectedSquare(null);
      setLegalTargets([]);
      return;
    }

    if (selectedSquare && legalTargets.some((m) => m.to === sqName)) {
      attemptBoardMove(selectedSquare, sqName);
      return;
    }

    const piece = g.get(sqName);
    if (piece && piece.color === g.turn()) {
      setSelectedSquare(sqName);
      setLegalTargets(g.moves({ square: sqName, verbose: true }));
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const handleReset = () => {
    cancelPendingEngine();
    classifyTokenRef.current++;
    chatAbortRef.current?.abort();
    setAiVsAiRunning(false);
    setAutoPlayEnabled(false);
    gameRef.current.reset();
    setMoveQualities({});
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    setPendingPromo(null);
    setActiveAnim(null);
    setIsAnimating(false);
    setIsAiThinking(false);
    resetClocks();
    preMoveEvalRef.current = null;
    deniaLastSwitchPlyRef.current = 0;
    deniaLastEvalRef.current = null;
    if (stateRef.current.bossDenia) {
      const deniaSide = stateRef.current.gameMode === 'ai-white' ? 'w' : 'b';
      setDeniaOpeningId(pickRandomDeniaOpening(deniaSide).id);
      setDeniaPlaystyle(pickRandomPlaystyle());
      setDeniaDialogEvent('start');
    }
    bump();
    logConsole('Papan dikembalikan ke posisi awal.', 'info');
    if (stateRef.current.gameMode !== 'ai-vs-ai') {
      maybeTriggerAiTurn();
    }
  };

  const handleUndo = () => {
    const g = gameRef.current;
    if (isBusy || g.history().length === 0) return;
    cancelPendingEngine();
    classifyTokenRef.current++;
    g.undo();
    if (gameMode !== 'sandbox' && !isHumanTurnForMode(gameMode, g.turn()) && g.history().length > 0) {
      g.undo();
    }
    const newLen = g.history().length;
    setMoveQualities((prev) => {
      const next: Record<number, MoveClassification> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (Number(k) < newLen) next[Number(k)] = v;
      }
      return next;
    });
    const hist = g.history({ verbose: true });
    const prev = hist[hist.length - 1];
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    setSelectedSquare(null);
    setLegalTargets([]);
    setIsAiThinking(false);
    setIsAnimating(false);
    setActiveAnim(null);
    deniaLastEvalRef.current = null;
    bump();
    logConsole('Langkah terakhir dibatalkan (Undo).', 'info');
    maybeTriggerAiTurn();
  };

  const handleHint = () => {
    const g = gameRef.current;
    if (g.isGameOver()) {
      logConsole('Permainan sudah selesai, tidak ada saran langkah.', 'err');
      return;
    }
    const best = getBestAiMove(g.fen(), aiDepth);
    if (best) {
      const side = g.turn() === 'w' ? 'Putih' : 'Hitam';
      logConsole(
        `Saran mesin lokal untuk ${side}: coba kode ${best.move.san} (${best.move.from} ke ${best.move.to}).`,
        'ai'
      );
    }
  };

  const handleDemoCaroKann = () => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    gameRef.current.reset();
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    bump();
    logConsole('Memuat simulasi Pertahanan Caro-Kann: 1. e4 c6 2. d4 d5.', 'ai');
    playSequence(['e4', 'c6', 'd4', 'd5']);
  };

  const handleCodeInput = (rawInput: string) => {
    if (isBusy) return;
    const text = rawInput.trim();
    if (!text) return;
    const lower = text.toLowerCase();

    if (['saran', 'hint', 'rekomendasi', 'best'].includes(lower)) {
      handleHint();
      return;
    }
    if (['ai', 'ai jalan', 'auto', 'bot'].includes(lower)) {
      runLocalAiMove(false, true);
      return;
    }
    if (['undo', 'batal', 'mundur'].includes(lower)) {
      handleUndo();
      return;
    }
    if (['reset', 'ulang', 'baru'].includes(lower)) {
      handleReset();
      return;
    }
    if (lower.includes('caro')) {
      handleDemoCaroKann();
      return;
    }
    if (lower.includes('sicilian')) {
      gameRef.current.reset();
      bump();
      playSequence(['e4', 'c5', 'Nf3', 'd6', 'd4']);
      return;
    }
    if (lower.includes('italian')) {
      gameRef.current.reset();
      bump();
      playSequence(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']);
      return;
    }

    const cleaned = text.replace(/\d+\.+/g, ' ').trim();
    const tokens = cleaned.split(/[\s,]+/).filter(Boolean);
    if (tokens.length === 1) {
      if (stateRef.current.bossDenia && (stateRef.current.gameMode === 'ai-black' || stateRef.current.gameMode === 'ai-white')) {
        preMoveEvalRef.current = evaluateDeniaPosition(gameRef.current.fen());
      }
      const fenBefore = gameRef.current.fen();
      const mv = resolveSmartMove(gameRef.current, tokens[0]);
      if (mv) {
        executeAnimatedMove(mv, false, 'human', undefined, fenBefore);
      } else {
        preMoveEvalRef.current = null;
        logConsole(explainInvalidCode(gameRef.current, tokens[0]), 'err');
      }
    } else if (tokens.length > 1) {
      playSequence(tokens);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      logConsole(`${label} berhasil disalin ke papan klip.`, 'ok');
    } catch {
      logConsole(`Gagal menyalin ${label}: izin papan klip diblokir.`, 'err');
    }
  };

  const updateAmbientPrefs = (next: AmbientAudioPrefs) => {
    setAudioState(next);
    saveAmbientPrefs(next);
    ambientAudio.apply(next);
  };

  const handleAmbientThemeChange = (theme: AmbientTheme) => {
    updateAmbientPrefs({ ...audioState, theme, muted: theme === 'off' ? audioState.muted : false });
  };

  const handleAmbientMuteToggle = () => {
    const nextMuted = !audioState.muted;
    const nextTheme: AmbientTheme = !nextMuted && audioState.theme === 'off' ? 'lofi' : audioState.theme;
    updateAmbientPrefs({ ...audioState, theme: nextTheme, muted: nextMuted });
  };

  const handleAmbientVolumeChange = (volume: number) => {
    updateAmbientPrefs({ ...audioState, volume });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-main)]">
      {/* Clean Top Bar (page switcher removed) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:min-h-[64px] sm:flex-nowrap sm:gap-4 sm:px-6 sm:py-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => navigateTo('hub')}
              className="font-display shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-[var(--ink-main)] sm:text-xl"
            >
              chess.js
            </button>

            {/* Inline Ambient Audio Controls (desktop) */}
            <div className="hidden items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2 py-1 lg:flex">
              <button
                type="button"
                onClick={handleAmbientMuteToggle}
                aria-label={audioState.muted || audioState.theme === 'off' ? t('audioEnableAria') : t('audioMuteAria')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
              >
                {audioState.muted || audioState.theme === 'off' ? (
                  <VolumeX className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                )}
              </button>
              <select
                value={audioState.theme}
                onChange={(e) => handleAmbientThemeChange(e.target.value as AmbientTheme)}
                aria-label={t('audioThemeAria')}
                className="h-7 rounded border-0 bg-transparent pr-1 text-[11px] font-semibold text-[var(--ink-main)] focus:outline-none"
              >
                {AMBIENT_THEME_IDS.map((themeId) => (
                  <option key={themeId} value={themeId}>
                    {themeId === 'off' ? t('audioOff') : themeId === 'lofi' ? t('audioLofi') : t('audioHall')}
                  </option>
                ))}
              </select>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioState.volume}
                onChange={(e) => handleAmbientVolumeChange(Number(e.target.value))}
                aria-label={t('audioVolumeAria')}
                className="h-1.5 w-16 cursor-pointer accent-[var(--accent)]"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <TemplateSwitcher value={templateId} onChange={setTemplateId} />

            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              aria-label={t('langSelectLabel')}
              className="min-h-[34px] shrink-0 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-1.5 text-[11px] font-semibold text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] sm:min-h-[40px] sm:px-2.5 sm:text-xs"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.short} · {l.label}
                </option>
              ))}
            </select>

            {canUseAutoPlay && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                aria-label={t('hubAdminPanel')}
                className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-2 text-xs font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] sm:min-h-[40px] sm:px-3"
              >
                <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="hidden md:inline">{t('hubAdminPanel')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label={user && profile ? `${profile.displayName} (${profile.elo} ELO)` : t('loginBtn')}
              className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-1.5 text-xs font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)] sm:min-h-[40px] sm:px-3"
            >
              {user && profile ? (
                <>
                  {getAvatarGlyph(profile.avatarId) ? (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-bold text-[var(--accent-fg)]">
                      {getAvatarGlyph(profile.avatarId)}
                    </span>
                  ) : profile.photoURL && !headerImgError ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      onError={() => setHeaderImgError(true)}
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-[var(--accent-fg)]">
                      {profile.displayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden max-w-[96px] truncate md:inline">{profile.displayName}</span>
                  <span
                    aria-hidden="true"
                    className={`hidden text-xs leading-none sm:inline ${TIER_VISUALS[profile.rankTier].textClass}`}
                  >
                    {TIER_VISUALS[profile.rankTier].badgeGlyph}
                  </span>
                  <span className="hidden font-mono font-bold text-[var(--accent)] tabular-nums sm:inline">
                    {profile.elo}
                  </span>
                </>
              ) : (
                <>
                  <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('loginBtn')}</span>
                </>
              )}
            </button>
          </div>

          {/* Inline Ambient Audio Controls strip for mobile & tablet (zero overflow) */}
          <div className="flex w-full items-center gap-2 border-t border-[var(--border)] pt-2 lg:hidden">
            <button
              type="button"
              onClick={handleAmbientMuteToggle}
              aria-label={audioState.muted || audioState.theme === 'off' ? t('audioEnableAria') : t('audioMuteAria')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-page)] text-[var(--ink-main)]"
            >
              {audioState.muted || audioState.theme === 'off' ? (
                <VolumeX className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              )}
            </button>
            <select
              value={audioState.theme}
              onChange={(e) => handleAmbientThemeChange(e.target.value as AmbientTheme)}
              aria-label={t('audioThemeAria')}
              className="min-h-[32px] min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2 text-xs font-semibold text-[var(--ink-main)]"
            >
              {AMBIENT_THEME_IDS.map((themeId) => (
                <option key={themeId} value={themeId}>
                  {themeId === 'off' ? t('audioOff') : themeId === 'lofi' ? t('audioLofi') : t('audioHall')}
                </option>
              ))}
            </select>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audioState.volume}
              onChange={(e) => handleAmbientVolumeChange(Number(e.target.value))}
              aria-label={t('audioVolumeAria')}
              className="h-1.5 w-24 shrink-0 cursor-pointer accent-[var(--accent)]"
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1220px] overflow-x-clip px-4 py-6 sm:px-6 sm:py-8">
        {/* Global dismissible Announcement Banner across Hub, Simulator, PvP & Admin */}
        {(() => {
          const trimmedText = appSettings.announcementText.trim();
          const showBanner =
            appSettings.announcementEnabled &&
            trimmedText.length > 0 &&
            dismissedAnnouncement !== trimmedText;
          if (!showBanner) return null;
          return (
            <div
              role="status"
              aria-label={t('announcementLabel')}
              className="mb-5 flex items-start gap-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-3 text-sm text-[var(--ink-main)]"
            >
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <span className="sr-only">{t('announcementLabel')}: </span>
                <p className="break-words whitespace-pre-line leading-relaxed">{trimmedText}</p>
              </div>
              <button
                type="button"
                aria-label={t('announcementDismiss')}
                onClick={() => {
                  setDismissedAnnouncement(trimmedText);
                  try {
                    window.localStorage.setItem(ANNOUNCEMENT_DISMISS_KEY, trimmedText);
                  } catch {
                    // Ignore storage errors
                  }
                }}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-black/10 hover:text-[var(--ink-main)] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })()}

        <div
          key={view}
          className={slideDir === 'back' ? 'page-slide-left' : 'page-slide-right'}
        >
          {view !== 'hub' && (
            <div className="mb-4">
              <button
                type="button"
                onClick={() => navigateTo('hub')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {t('backToLobby')}
              </button>
            </div>
          )}

          {view === 'hub' ? (
            <LobbyHubView
              onOpenSimulator={(presetMode, isDenia = false) => {
                if (presetMode) {
                  cancelPendingEngine();
                  setIsAiThinking(false);
                  setIsAnimating(false);
                  setActiveAnim(null);
                  setGameMode(presetMode);
                  setBossDenia(isDenia);
                  if (isDenia) {
                    deniaLastSwitchPlyRef.current = 0;
                    deniaLastEvalRef.current = null;
                    setDeniaOpeningId(pickRandomDeniaOpening(presetMode === 'ai-white' ? 'w' : 'b').id);
                    setDeniaPlaystyle(pickRandomPlaystyle());
                    setDeniaDialogEvent('start');
                  }
                  setAiVsAiRunning(false);
                  if (presetMode === 'ai-black' || presetMode === 'ai-white') {
                    aiTimerRef.current = window.setTimeout(() => {
                      aiTimerRef.current = null;
                      if (!isHumanTurnForMode(presetMode, gameRef.current.turn())) {
                        runLocalAiMove(false);
                      }
                    }, 120);
                  }
                }
                navigateTo('simulator');
              }}
              onOpenPvp={(tab = 'rooms') => {
                setPvpStartTab(tab);
                navigateTo('lobby');
              }}
              onOpenAccount={() => setAccountOpen(true)}
              onOpenAdmin={() => navigateTo('admin')}
            />
          ) : view === 'admin' ? (
            <AdminPanel
              onBack={() => navigateTo('hub')}
              autoPlayEnabled={autoPlayEnabled}
              autoPlayDelayMs={autoPlayDelayMs}
              autoPlayDepth={autoPlayDepth}
              onToggleAutoPlay={(enabled) => {
                if (!canUseAutoPlay) return;
                if (!enabled) {
                  cancelPendingEngine();
                  setIsAiThinking(false);
                  setIsAnimating(false);
                  setActiveAnim(null);
                }
                setAutoPlayEnabled(enabled);
              }}
              onChangeAutoPlayDelay={setAutoPlayDelayMs}
              onChangeAutoPlayDepth={setAutoPlayDepth}
              onStepBestMove={handleStepBestMove}
              onOpenSimulator={() => navigateTo('simulator')}
            />
          ) : appSettings.maintenanceMode && !canUseAutoPlay ? (
            <section className="mx-auto max-w-lg rounded-2xl border border-amber-500/40 bg-[var(--bg-surface)] p-8 text-center">
              <h1 className="font-display text-2xl font-bold text-[var(--ink-main)]">
                {t('maintenanceTitle')}
              </h1>
              <p className="mt-2 break-words whitespace-pre-line text-sm text-[var(--ink-muted)]">
                {appSettings.announcementEnabled && appSettings.announcementText.trim()
                  ? appSettings.announcementText.trim()
                  : t('maintenanceDefaultMsg')}
              </p>
              <button
                type="button"
                onClick={() => navigateTo('hub')}
                className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                {t('backToLobby')}
              </button>
            </section>
          ) : view === 'lobby' ? (
            <LobbyView
              initialRoomCode={initialRoomCode}
              initialTab={pvpStartTab}
              onOpenAccount={() => setAccountOpen(true)}
              autoPlayEnabled={autoPlayEnabled}
              autoPlayDelayMs={autoPlayDelayMs}
              autoPlayDepth={autoPlayDepth}
              onToggleAutoPlay={(enabled) => {
                if (!canUseAutoPlay) return;
                if (!enabled) {
                  cancelPendingEngine();
                  setIsAiThinking(false);
                  setIsAnimating(false);
                  setActiveAnim(null);
                }
                setAutoPlayEnabled(enabled);
              }}
              onChangeAutoPlayDelay={setAutoPlayDelayMs}
              onChangeAutoPlayDepth={setAutoPlayDepth}
            />
          ) : (
            <div className="space-y-6">
            {/* Compact workspace toolbar */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-main)] sm:text-3xl">
                  {t('simTitle')}
                </h1>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  {t('simSubtitleClean')}
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">{t('modeLabel')}</span>
                  <select
                    value={
                      bossDenia && gameMode === 'ai-black'
                        ? 'denia-black'
                        : bossDenia && gameMode === 'ai-white'
                          ? 'denia-white'
                          : gameMode
                    }
                    disabled={isAnimating}
                    onChange={(e) => {
                      const val = e.target.value;
                      cancelPendingEngine();
                      setIsAiThinking(false);
                      setIsAnimating(false);
                      setActiveAnim(null);
                      const isDenia = val === 'denia-black' || val === 'denia-white';
                      const nextMode: GameMode =
                        val === 'denia-black'
                          ? 'ai-black'
                          : val === 'denia-white'
                            ? 'ai-white'
                            : (val as GameMode);
                      setBossDenia(isDenia);
                      if (isDenia) {
                        deniaLastSwitchPlyRef.current = gameRef.current.history().length;
                        deniaLastEvalRef.current = null;
                        setDeniaOpeningId(pickRandomDeniaOpening(nextMode === 'ai-white' ? 'w' : 'b').id);
                        setDeniaPlaystyle(pickRandomPlaystyle());
                        setDeniaDialogEvent('start');
                      }
                      setGameMode(nextMode);
                      setAiVsAiRunning(false);
                      if (nextMode === 'ai-black' || nextMode === 'ai-white') {
                        aiTimerRef.current = window.setTimeout(() => {
                          aiTimerRef.current = null;
                          if (!isHumanTurnForMode(nextMode, gameRef.current.turn())) {
                            runLocalAiMove(false);
                          }
                        }, 120);
                      }
                    }}
                    className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] disabled:opacity-50"
                  >
                    <option value="sandbox">{t('modeSandbox')}</option>
                    <option value="ai-black">{t('modeAiBlack')}</option>
                    <option value="ai-white">{t('modeAiWhite')}</option>
                    <option value="denia-black">{t('modeDeniaBlack')}</option>
                    <option value="denia-white">{t('modeDeniaWhite')}</option>
                    <option value="ai-vs-ai">{t('modeAiVsAi')}</option>
                  </select>
                </label>

                {gameMode !== 'ai-vs-ai' && !bossDenia && (
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[var(--ink-muted)]">{t('depthLabel')}</span>
                    <select
                      value={aiDepth}
                      disabled={isBusy}
                      onChange={(e) => setAiDepth(Number(e.target.value))}
                      className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] disabled:opacity-50"
                    >
                      <option value={1}>Depth 1</option>
                      <option value={2}>Depth 2</option>
                      <option value={3}>Depth 3</option>
                    </select>
                  </label>
                )}

                <button
                  type="button"
                  onClick={() => setIsDark((v) => !v)}
                  aria-label={isDark ? t('themeLight') : t('themeDark')}
                  aria-pressed={isDark}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleFlipBoard}
                  disabled={isAnimating || isBoardFlipping}
                  aria-label={t('flipBtn')}
                  className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
                >
                  <ArrowUpDown
                    className={`h-3.5 w-3.5 transition-transform duration-500 ${flipped ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                  {t('flipBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={isBusy || history.length === 0}
                  aria-label={t('undoBtn')}
                  className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('undoBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label={t('resetBtn')}
                  className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--err)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--err)] hover:bg-[var(--err-soft)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('resetBtn')}
                </button>
              </div>
            </div>

            {bossDenia && (gameMode === 'ai-black' || gameMode === 'ai-white') && (
              <div
                role="region"
                aria-label="BOSS · ELO 9999 · Denia"
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#8b1e2d]/40 bg-[var(--bg-surface)] px-4 py-3.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold tracking-wide text-[#8b1e2d] dark:text-[#f87171]">
                      BOSS · ELO 9999 · Denia
                    </span>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <span className="font-medium text-[var(--ink-muted)]">
                      {t('deniaAdaptiveSub')}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--ink-main)]">
                    “{getDeniaDialog(isAiThinking ? 'thinking' : deniaDialogEvent, lang)}”
                  </p>
                </div>
                {isAiThinking && (
                  <span className="shrink-0 font-mono text-xs font-semibold text-[var(--accent)]">
                    {t('deniaThinkingTag')}
                  </span>
                )}
              </div>
            )}

            {gameMode === 'ai-vs-ai' && (
              <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                      {t('aiWhiteLabel')}
                    </span>
                    <select
                      value={aiWhiteDepth}
                      onChange={(e) => setAiWhiteDepth(Number(e.target.value))}
                      className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)]"
                    >
                      <option value={1}>Depth 1</option>
                      <option value={2}>Depth 2</option>
                      <option value={3}>Depth 3</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                      {t('aiBlackLabel')}
                    </span>
                    <select
                      value={aiBlackDepth}
                      onChange={(e) => setAiBlackDepth(Number(e.target.value))}
                      className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)]"
                    >
                      <option value={1}>Depth 1</option>
                      <option value={2}>Depth 2</option>
                      <option value={3}>Depth 3</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                      {t('speedLabel')}
                    </span>
                    <select
                      value={aiVsAiDelayMs}
                      onChange={(e) => setAiVsAiDelayMs(Number(e.target.value))}
                      className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--ink-main)]"
                    >
                      <option value={1200}>{t('speedSlow')}</option>
                      <option value={650}>{t('speedNormal')}</option>
                      <option value={250}>{t('speedFast')}</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isGameOver}
                    onClick={() => setAiVsAiRunning((r) => !r)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors disabled:opacity-50 ${
                      aiVsAiRunning
                        ? 'border border-[var(--err)] bg-[var(--bg-surface)] text-[var(--err)] hover:bg-[var(--err-soft)]'
                        : 'bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]'
                    }`}
                  >
                    {aiVsAiRunning ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('pauseDuel')}
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('startDuel')}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* 2-column workspace */}
            <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,532px)_minmax(0,1fr)]">
              {/* Left: Chess board stage */}
              <section aria-label="Papan catur dan batang evaluasi" className="space-y-2 lg:sticky lg:top-24">
                <AdminAutoPlayBar
                  isAdmin={isAdmin}
                  userUid={user?.uid}
                  enabled={autoPlayEnabled}
                  delayMs={autoPlayDelayMs}
                  depth={autoPlayDepth}
                  onToggle={(enabled) => {
                    if (!canUseAutoPlay) return;
                    if (!enabled) {
                      cancelPendingEngine();
                      setIsAiThinking(false);
                      setIsAnimating(false);
                      setActiveAnim(null);
                    }
                    setAutoPlayEnabled(enabled);
                  }}
                  onChangeDelay={setAutoPlayDelayMs}
                  onChangeDepth={setAutoPlayDepth}
                  onStepBestMove={handleStepBestMove}
                  stepDisabled={isGameOver || isBusy}
                  hintKey="autoPlaySimHint"
                />

                {/* Chess Clock / Stopwatch */}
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
                        resetClocks(next);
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
                      const isActive = clockPreset !== 'unlimited' && !isGameOver && turn === side;
                      const isLow = clockPreset !== 'unlimited' && !CLOCK_PRESETS[clockPreset].countUp && ms < 30_000;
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
                      turn={turn}
                      flipped={displayFlipped}
                      gameMode={gameMode}
                      selectedSquare={selectedSquare}
                      legalTargets={legalTargets}
                      lastMove={lastMove}
                      inCheck={inCheck}
                      isGameOver={isGameOver}
                      isBusy={isBusy || isFlipping}
                      isHumanTurn={isHumanTurn}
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

              {/* Right: Status + tabbed panels */}
              <section className="min-w-0 space-y-4" aria-label="Panel chatbot, kode, dan buku skor">
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm font-semibold ${
                    inCheckmate
                      ? 'border-[var(--err)] bg-[var(--err-soft)] text-[var(--err)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink-main)]'
                  }`}
                >
                  <span>{statusText}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {openingMatch && (
                      <span
                        title={openingMatch.description}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${getOpeningCategoryColor(openingMatch.category)}`}
                      >
                        <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {openingMatch.name}
                      </span>
                    )}
                    {isGameOver && (
                      <button
                        type="button"
                        onClick={() => setOutcomeOpen(true)}
                        className="text-xs font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
                      >
                        {t('outcomeViewBtn')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Segmented control matching Android tabs */}
                <div
                  role="tablist"
                  aria-label="Panel alat catur"
                  className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-1"
                >
                  {(
                    [
                      ['chat', t('tabChat')],
                      ['code', t('tabCode')],
                      ['scoresheet', t('tabScoresheet')],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={rightTab === id}
                      onClick={() => setRightTab(id)}
                      className={`min-h-[40px] whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors sm:text-sm ${
                        rightTab === id
                          ? 'bg-[var(--bg-surface)] text-[var(--ink-main)] shadow-sm'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink-main)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
                  {rightTab === 'chat' && (
                    <ChatbotPanel
                      coachId={coachId}
                      provider={apiProvider}
                      model={apiModel}
                      apiKey={apiKey}
                      customUrl={apiCustomUrl}
                      autoChatReply={autoChatReply}
                      rememberKey={rememberKey}
                      configExpanded={configExpanded}
                      isChatLoading={isChatLoading}
                      isBusy={isBusy}
                      messages={chatMessages}
                      onCoachChange={setCoachId}
                      onProviderChange={(p) => {
                        setApiProvider(p);
                        const meta = PROVIDERS.find((item) => item.id === p);
                        if (meta) setApiModel(meta.defaultModel);
                      }}
                      onModelChange={setApiModel}
                      onKeyChange={setApiKey}
                      onCustomUrlChange={setApiCustomUrl}
                      onAutoReplyChange={setAutoChatReply}
                      onRememberKeyChange={setRememberKey}
                      onToggleConfig={() => setConfigExpanded((v) => !v)}
                      onSendMessage={(msg) => void sendChatToApi(msg, false)}
                      onAbort={() => chatAbortRef.current?.abort()}
                      onClearChat={() => {
                        apiHistoryRef.current = [];
                        setChatMessages([]);
                      }}
                    />
                  )}

                  {rightTab === 'code' && (
                    <CodeConsolePanel
                      legalSanSamples={legalSanSamples}
                      consoleEntries={consoleEntries}
                      isBusy={isBusy}
                      onExecuteCode={handleCodeInput}
                      onHint={handleHint}
                      onAiMove={() => runLocalAiMove(false, true)}
                      onDemoCaroKann={handleDemoCaroKann}
                    />
                  )}

                  {rightTab === 'scoresheet' && (
                    <ScoresheetPanel
                      history={history}
                      pgn={pgn}
                      fen={fen}
                      moveQualities={moveQualities}
                      onCopyPgn={() => void copyText(pgn, 'Notasi PGN')}
                      onCopyFen={() => void copyText(fen, 'Posisi FEN')}
                    />
                  )}
                </div>
              </section>
            </div>
          </div>
          )}
        </div>
      </main>

      <PromotionModal
        color={pendingPromo?.color ?? null}
        onSelect={(piece: PieceSymbol) => {
          if (!pendingPromo) return;
          const fenBefore = gameRef.current.fen();
          const mv = gameRef.current.move({
            from: pendingPromo.from,
            to: pendingPromo.to,
            promotion: piece,
          });
          setPendingPromo(null);
          if (mv) executeAnimatedMove(mv, false, 'human', undefined, fenBefore);
        }}
        onCancel={() => {
          setPendingPromo(null);
          setSelectedSquare(null);
          setLegalTargets([]);
        }}
      />

      <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />

      <MatchOutcomeOverlay
        open={view === 'simulator' && isGameOver && outcomeOpen}
        kind={simOutcomeKind}
        detailText={statusText}
        isPractice
        vsDenia={bossDenia}
        primaryActionLabel={t('outcomePlayAgain')}
        onPrimaryAction={() => {
          setOutcomeOpen(false);
          handleReset();
        }}
        onClose={() => setOutcomeOpen(false)}
      />
    </div>
  );
}
