import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import { ArrowLeft, ArrowUpDown, Download, Moon, Pause, Play, RotateCcw, Shield, Sun, Undo2, User } from 'lucide-react';
import {
  detectOpening,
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
import { downloadAndroidProjectZip, getAndroidProjectFiles } from './lib/androidProject';
import { ChessBoard, type ActiveAnimation } from './components/ChessBoard';
import { ChatbotPanel, type UiChatMessage } from './components/ChatbotPanel';
import { CodeConsolePanel, type ConsoleEntry } from './components/CodeConsolePanel';
import { ScoresheetPanel } from './components/ScoresheetPanel';
import { PromotionModal } from './components/PromotionModal';
import { AndroidProjectView } from './components/AndroidProjectView';
import { LobbyView } from './components/LobbyView';
import { LobbyHubView, type PvPStartTab } from './components/LobbyHubView';
import { AccountModal } from './components/AccountModal';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { LANGUAGES, type LanguageCode } from './lib/i18n';
import { COACH_STORAGE_KEY, DEFAULT_COACH_ID, getCoachById, isValidCoachId, type CoachId } from './lib/coaches';
import {
  DENIA_DEFAULT_DEPTH,
  detectPlayerBlunder,
  evaluateDeniaPosition,
  getBestDeniaMove,
  getDeniaDialog,
  type DeniaDialogEvent,
} from './lib/deniaEngine';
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

type AppView = 'hub' | 'simulator' | 'lobby' | 'android' | 'admin';
type RightTab = 'chat' | 'code' | 'scoresheet';

const VIEW_ORDER: Record<AppView, number> = {
  hub: 0,
  simulator: 1,
  lobby: 2,
  android: 3,
  admin: 4,
};

const SESSION_KEY = 'klub_catur_api_cfg';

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
  const [accountOpen, setAccountOpen] = useState(false);
  const gameRef = useRef<Chess>(new Chess());
  const nextIdRef = useRef(1);
  const aiTimerRef = useRef<number | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const apiHistoryRef = useRef<ApiTurnMessage[]>([]);

  const androidFiles = useMemo(() => getAndroidProjectFiles(), []);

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

  // Version counter triggers React re-renders cleanly after mutating gameRef
  const [boardVersion, setBoardVersion] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [isBoardFlipping, setIsBoardFlipping] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>('sandbox');
  const [bossDenia, setBossDenia] = useState(false);
  const [deniaDialogEvent, setDeniaDialogEvent] = useState<DeniaDialogEvent>('start');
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
  const [downloadingZip, setDownloadingZip] = useState(false);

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

  useEffect(() => {
    return () => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      chatAbortRef.current?.abort();
    };
  }, []);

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
  const isGameOver = game.isGameOver();
  const openingName = detectOpening(history);
  const rawEval = evaluateBoard(game);
  const evalLabel = formatEvalLabel(rawEval);
  const evalPercent = evalToPercentage(rawEval);
  const isHumanTurn = isHumanTurnForMode(gameMode, turn);
  const isBusy = isAnimating || isAiThinking || isChatLoading;
  const legalSanSamples = !isGameOver && isHumanTurn ? game.moves().slice(0, 8) : [];
  const pgn = game.pgn() || '*';
  const fen = game.fen();
  void boardVersion;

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
    if (!inCheckmate) return 'draw';
    const winnerSide = turn === 'w' ? 'b' : 'w';
    if (gameMode === 'ai-black') return winnerSide === 'w' ? 'win' : 'loss';
    if (gameMode === 'ai-white') return winnerSide === 'b' ? 'win' : 'loss';
    return winnerSide === 'w' ? 'white_win' : 'black_win';
  }, [inCheckmate, turn, gameMode]);

  const statusText = useMemo(() => {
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
  }, [isChatLoading, isAiThinking, bossDenia, gameMode, inCheckmate, inStalemate, inDraw, turn, inCheck, t]);

  // Ref mirroring latest state for async callbacks
  const stateRef = useRef({
    gameMode,
    bossDenia,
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

  const runLocalAiMove = useCallback((scheduleNextAi = false) => {
    const g = gameRef.current;
    if (g.isGameOver()) {
      setAiVsAiRunning(false);
      return;
    }
    const turnColor = g.turn();
    const depthToUse =
      stateRef.current.gameMode === 'ai-vs-ai'
        ? turnColor === 'w'
          ? stateRef.current.aiWhiteDepth
          : stateRef.current.aiBlackDepth
        : stateRef.current.aiDepth;

    const isDeniaTurn =
      stateRef.current.bossDenia &&
      (stateRef.current.gameMode === 'ai-black' || stateRef.current.gameMode === 'ai-white');

    setIsAiThinking(true);
    if (isDeniaTurn) setDeniaDialogEvent('thinking');
    window.setTimeout(() => {
      if (stateRef.current.gameMode === 'ai-vs-ai' && scheduleNextAi && !stateRef.current.aiVsAiRunning) {
        setIsAiThinking(false);
        return;
      }
      const deniaRes = isDeniaTurn
        ? getBestDeniaMove(g.fen(), { depth: DENIA_DEFAULT_DEPTH, maxMs: 1100, maxNodes: 45000 })
        : null;
      const result = isDeniaTurn
        ? deniaRes
          ? { move: deniaRes.move, score: deniaRes.scoreCp }
          : null
        : getBestAiMove(g.fen(), depthToUse);
      setIsAiThinking(false);
      if (!result) {
        setAiVsAiRunning(false);
        bump();
        return;
      }
      const mv = g.move(result.move);
      const side = mv.color === 'w' ? 'Putih' : 'Hitam';
      const capNote = mv.captured ? ` dan memakan ${PIECE_NAMES[mv.captured]}` : '';
      if (isDeniaTurn) {
        const depthReached = deniaRes?.depthReached ?? DENIA_DEFAULT_DEPTH;
        logConsole(`BOSS Denia (${side}, Depth ${depthReached}) memilih: ${mv.san}${capNote}.`, 'ai');
        if (g.isCheckmate()) {
          setDeniaDialogEvent('checkmate_denia');
        } else if (g.isDraw() || g.isStalemate()) {
          setDeniaDialogEvent('draw');
        } else if (preMoveEvalRef.current !== null) {
          const playerColor = stateRef.current.gameMode === 'ai-black' ? 'w' : 'b';
          const afterEval = evaluateDeniaPosition(g.fen());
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
        logConsole(`Mesin lokal (${side}, Depth ${depthToUse}) memilih kode: ${mv.san}${capNote}.`, 'ai');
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
        if (g.isGameOver()) {
          setAiVsAiRunning(false);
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
      }, 260);
    }, isDeniaTurn ? 85 : 60);
  }, [bump, logConsole]);

  const maybeTriggerAiTurn = useCallback(() => {
    const g = gameRef.current;
    if (g.isGameOver()) {
      setAiVsAiRunning(false);
      return;
    }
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
      aiTimerRef.current = window.setTimeout(() => runLocalAiMove(false), 200);
    }
  }, [runLocalAiMove]);

  useEffect(() => {
    if (gameMode !== 'ai-vs-ai') return;
    if (aiVsAiRunning && !isGameOver && !isAnimating && !isAiThinking) {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = window.setTimeout(() => runLocalAiMove(true), 120);
    } else if (!aiVsAiRunning && aiTimerRef.current) {
      window.clearTimeout(aiTimerRef.current);
    }
  }, [gameMode, aiVsAiRunning, isGameOver, isAnimating, isAiThinking, runLocalAiMove]);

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
    (mv: Move, silent = false, source: 'human' | 'local-ai' | 'chatbot' = 'human', onDone?: () => void) => {
      const token = nextIdRef.current++;
      setIsAnimating(true);
      setLastMove({ from: mv.from, to: mv.to });
      setSelectedSquare(null);
      setLegalTargets([]);
      setActiveAnim({ move: mv, token });

      if (!silent) {
        const side = mv.color === 'w' ? 'Putih' : 'Hitam';
        const op = detectOpening(gameRef.current.history());
        const capNote = mv.captured ? ` (memakan ${PIECE_NAMES[mv.captured]})` : '';
        logConsole(
          `${side} melangkah ${mv.san} (${mv.from} ke ${mv.to})${capNote}${op ? `, Pembukaan: ${op}` : ''}.`,
          'ok'
        );
      }
      bump();

      window.setTimeout(() => {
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
      }, 250);
    },
    [bump, logConsole, maybeTriggerAiTurn, sendChatToApi, t]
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
        const mv = resolveSmartMove(g, tok);
        if (!mv) {
          logConsole(explainInvalidCode(g, tok), 'err');
          bump();
          return;
        }
        executeAnimatedMove(mv, false, 'human', () => {
          window.setTimeout(step, 60);
        });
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
    const mv = g.move({ from, to });
    if (mv) executeAnimatedMove(mv, false, 'human');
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
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    chatAbortRef.current?.abort();
    setAiVsAiRunning(false);
    gameRef.current.reset();
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    setPendingPromo(null);
    setActiveAnim(null);
    setIsAnimating(false);
    setIsAiThinking(false);
    preMoveEvalRef.current = null;
    if (stateRef.current.bossDenia) setDeniaDialogEvent('start');
    bump();
    logConsole('Papan dikembalikan ke posisi awal.', 'info');
    if (stateRef.current.gameMode !== 'ai-vs-ai') {
      maybeTriggerAiTurn();
    }
  };

  const handleUndo = () => {
    const g = gameRef.current;
    if (isBusy || g.history().length === 0) return;
    g.undo();
    if (gameMode !== 'sandbox' && !isHumanTurnForMode(gameMode, g.turn()) && g.history().length > 0) {
      g.undo();
    }
    const hist = g.history({ verbose: true });
    const prev = hist[hist.length - 1];
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    setSelectedSquare(null);
    setLegalTargets([]);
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
      runLocalAiMove(false);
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
      const mv = resolveSmartMove(gameRef.current, tokens[0]);
      if (mv) {
        executeAnimatedMove(mv, false, 'human');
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

  const handleHeaderDownload = async () => {
    setDownloadingZip(true);
    try {
      await downloadAndroidProjectZip(androidFiles);
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-main)]">
      {/* Clean Top Bar (page switcher removed) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-[1220px] items-center justify-between gap-2 px-3 sm:gap-6 sm:px-6">
          <button
            type="button"
            onClick={() => navigateTo('hub')}
            className="font-display shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-[var(--ink-main)] sm:text-xl"
          >
            chess.js
          </button>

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

            {isAdmin && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                aria-label="Admin Panel"
                className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-2 text-xs font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] sm:min-h-[40px] sm:px-3"
              >
                <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="hidden md:inline">Admin</span>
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
                  ) : profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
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

            <button
              type="button"
              onClick={handleHeaderDownload}
              disabled={downloadingZip}
              aria-label={t('zipLong')}
              className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[40px] sm:px-4 sm:text-sm"
            >
              <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{downloadingZip ? t('zipLoading') : t('zipLong')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1220px] overflow-x-clip px-4 py-6 sm:px-6 sm:py-8">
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
              androidFileCount={androidFiles.length}
              onOpenSimulator={(presetMode, isDenia = false) => {
                if (presetMode) {
                  if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
                  setGameMode(presetMode);
                  setBossDenia(isDenia);
                  if (isDenia) setDeniaDialogEvent('start');
                  setAiVsAiRunning(false);
                  if (presetMode === 'ai-black' || presetMode === 'ai-white') {
                    window.setTimeout(() => {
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
              onOpenAndroid={() => navigateTo('android')}
              onOpenAccount={() => setAccountOpen(true)}
              onOpenAdmin={() => navigateTo('admin')}
            />
          ) : view === 'admin' ? (
            <AdminPanel onBack={() => navigateTo('hub')} />
          ) : appSettings.maintenanceMode && !isAdmin ? (
            <section className="mx-auto max-w-lg rounded-2xl border border-amber-500/40 bg-[var(--bg-surface)] p-8 text-center">
              <h1 className="font-display text-2xl font-bold text-[var(--ink-main)]">
                Mode Maintenance Aktif
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                {appSettings.announcementEnabled && appSettings.announcementText.trim()
                  ? appSettings.announcementText
                  : 'Aplikasi sedang dalam pemeliharaan sementara. Silakan kembali beberapa saat lagi.'}
              </p>
              <button
                type="button"
                onClick={() => navigateTo('hub')}
                className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Kembali ke Lobby
              </button>
            </section>
          ) : view === 'android' ? (
            <AndroidProjectView files={androidFiles} />
          ) : view === 'lobby' ? (
            <LobbyView
              initialRoomCode={initialRoomCode}
              initialTab={pvpStartTab}
              onOpenAccount={() => setAccountOpen(true)}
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
                  {t('simSubtitle', { count: androidFiles.length })}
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
                      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
                      const isDenia = val === 'denia-black' || val === 'denia-white';
                      const nextMode: GameMode =
                        val === 'denia-black'
                          ? 'ai-black'
                          : val === 'denia-white'
                            ? 'ai-white'
                            : (val as GameMode);
                      setBossDenia(isDenia);
                      if (isDenia) setDeniaDialogEvent('start');
                      setGameMode(nextMode);
                      setAiVsAiRunning(false);
                      if (nextMode === 'ai-black' || nextMode === 'ai-white') {
                        window.setTimeout(() => {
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
                aria-label={t('deniaTitle')}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#8b1e2d]/40 bg-[var(--bg-surface)] px-4 py-3.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold tracking-wide text-[#8b1e2d] dark:text-[#f87171]">
                      {t('deniaBadge')}
                    </span>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <span className="font-semibold text-[var(--ink-main)]">{t('deniaTitle')}</span>
                    <span className="text-[var(--ink-muted)]">· {t('deniaSub')}</span>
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
              <section aria-label="Papan catur dan batang evaluasi" className="lg:sticky lg:top-24">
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
                      onSquareClick={handleSquareClick}
                      onPieceDrop={attemptBoardMove}
                    />
                  )}
                </FlipBoardStage>
              </section>

              {/* Right: Status + tabbed panels matching Android bottom navigation */}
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
                  <div className="flex items-center gap-3">
                    {openingName && (
                      <span className="text-xs font-normal italic text-[var(--ink-muted)]">
                        {openingName}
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
                      onAiMove={() => runLocalAiMove(false)}
                      onDemoCaroKann={handleDemoCaroKann}
                    />
                  )}

                  {rightTab === 'scoresheet' && (
                    <ScoresheetPanel
                      history={history}
                      pgn={pgn}
                      fen={fen}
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

      <footer className="mt-10 border-t border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[var(--ink-muted)] sm:px-6">
          <span>{t('footerText')}</span>
          <button
            type="button"
            onClick={() => navigateTo('android')}
            className="font-semibold text-[var(--ink-main)] underline-offset-4 hover:underline"
          >
            {t('footerLink', { count: androidFiles.length })}
          </button>
        </div>
      </footer>

      <PromotionModal
        color={pendingPromo?.color ?? null}
        onSelect={(piece: PieceSymbol) => {
          if (!pendingPromo) return;
          const mv = gameRef.current.move({
            from: pendingPromo.from,
            to: pendingPromo.to,
            promotion: piece,
          });
          setPendingPromo(null);
          if (mv) executeAnimatedMove(mv, false, 'human');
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
