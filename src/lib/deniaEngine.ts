import { Chess, type Move, type PieceSymbol } from 'chess.js';
import type { LanguageCode } from './i18n';
import {
  detectViralTrapToRefute,
  pickBookMoveForBot,
  pickRandomDeniaOpening,
  type OpeningEntry,
} from './openingBook';

export const DENIA_ELO = 9999;
export const DENIA_DEFAULT_DEPTH = 4;

export type DeniaPlaystyle = 'BERSERKER' | 'FORTRESS' | 'ASSASSIN' | 'ABYSS';
export type DeniaSkillLevel = 'smart' | 'master' | 'gm' | 'max';

export const DENIA_SKILL_DEPTH: Record<DeniaSkillLevel, number> = {
  smart: 3,
  master: 4,
  gm: 5,
  max: 6,
};

export const DENIA_PLAYSTYLES: DeniaPlaystyle[] = ['BERSERKER', 'FORTRESS', 'ASSASSIN', 'ABYSS'];

export interface PlaystyleMeta {
  id: DeniaPlaystyle;
  label: string;
  tagline: Record<LanguageCode, string>;
  colorClass: string;
}

export const PLAYSTYLE_META: Record<DeniaPlaystyle, PlaystyleMeta> = {
  BERSERKER: {
    id: 'BERSERKER',
    label: 'BERSERKER',
    tagline: {
      id: 'Mode Agresif: serangan langsung, inisiatif, dan tekanan ke raja lawan.',
      en: 'Aggressive Mode: direct attack, relentless initiative, and king pressure.',
      es: 'Modo Agresivo: ataque directo e iniciativa sobre el rey rival.',
      ru: 'Агрессивный режим: прямая атака и давление на короля.',
      ja: '攻撃モード：王を追い詰める容赦ない主導権。',
      zh: '狂战模式：直攻王城，全力掌控主动权。',
    },
    colorClass: 'border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
  FORTRESS: {
    id: 'FORTRESS',
    label: 'FORTRESS',
    tagline: {
      id: 'Mode Posisional: harmonisasi perwira, kontrol ruang, dan keamanan raja.',
      en: 'Positional Mode: piece harmony, space control, and ironclad king safety.',
      es: 'Modo Posicional: armonía de piezas y seguridad férrea.',
      ru: 'Позиционный режим: гармония фигур и надёжная оборона.',
      ja: '要塞モード：駒の調和と盤石な玉の守り。',
      zh: '堡垒模式：子力协调、空间控制与稳固防线。',
    },
    colorClass: 'border-sky-500/40 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  ASSASSIN: {
    id: 'ASSASSIN',
    label: 'ASSASSIN',
    tagline: {
      id: 'Mode Taktikal: serangan balik tajam dan perangkap mematikan.',
      en: 'Tactical Mode: lethal counter-strikes and sudden tactical traps.',
      es: 'Modo Táctico: contraataques fulminantes y trampas precisas.',
      ru: 'Тактический режим: резкие контратаки и точные ловушки.',
      ja: '暗殺モード：鋭いカウンターと致命的な戦術。',
      zh: '刺客模式：锋利反击与致命战术陷阱。',
    },
    colorClass: 'border-purple-500/40 bg-purple-500/12 text-purple-700 dark:text-purple-300',
  },
  ABYSS: {
    id: 'ABYSS',
    label: 'ABYSS',
    tagline: {
      id: 'Mode Objektif: presisi mesin murni tanpa kompromi.',
      en: 'Objective Mode: uncompromising maximum engine precision.',
      es: 'Modo Objetivo: máxima precisión sin concesiones.',
      ru: 'Объективный режим: максимальная точность расчёта.',
      ja: '深淵モード：妥協なき完全最善手の演算。',
      zh: '深渊模式：冷酷客观、追求极致精确。',
    },
    colorClass: 'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300',
  },
};

export function pickRandomPlaystyle(exclude?: DeniaPlaystyle): DeniaPlaystyle {
  const pool = exclude ? DENIA_PLAYSTYLES.filter((p) => p !== exclude) : DENIA_PLAYSTYLES;
  return pool[Math.floor(Math.random() * pool.length)] ?? 'ABYSS';
}

export interface PlaystyleSwitchContext {
  currentStyle?: DeniaPlaystyle;
  isEndgame?: boolean;
  inCheck?: boolean;
  lastEvalWhiteCp?: number | null;
}

export function isEndgamePosition(fen: string): boolean {
  const placement = fen.split(' ')[0] ?? '';
  let nonPawnPieces = 0;
  let queens = 0;
  for (const ch of placement) {
    const lower = ch.toLowerCase();
    if (lower === 'q') {
      queens++;
      nonPawnPieces++;
    } else if (lower === 'r' || lower === 'b' || lower === 'n') {
      nonPawnPieces++;
    }
  }
  return nonPawnPieces <= 6 || (queens === 0 && nonPawnPieces <= 8);
}

export function shouldSwitchPlaystyle(
  plyCount: number,
  lastSwitchPly: number,
  evalWhiteCp: number,
  deniaColor: 'w' | 'b',
  context?: PlaystyleSwitchContext
): DeniaPlaystyle | null {
  const diff = plyCount - lastSwitchPly;
  const current = context?.currentStyle;
  const deniaEval = deniaColor === 'w' ? evalWhiteCp : -evalWhiteCp;

  if (deniaEval <= -180 && diff >= 4) return 'ASSASSIN';
  if (deniaEval >= 260 && diff >= 4) return 'ABYSS';

  // React to drastic eval swings (>= 150cp)
  if (context?.lastEvalWhiteCp !== null && context?.lastEvalWhiteCp !== undefined && diff >= 2) {
    const swing =
      deniaColor === 'w'
        ? evalWhiteCp - context.lastEvalWhiteCp
        : context.lastEvalWhiteCp - evalWhiteCp;
    if (Math.abs(swing) >= 150) {
      if (swing <= -150) {
        return current === 'FORTRESS' ? 'ASSASSIN' : 'FORTRESS';
      }
      return current === 'BERSERKER' ? 'ABYSS' : 'BERSERKER';
    }
  }

  // React to immediate king danger / check threat
  if (context?.inCheck && diff >= 2) {
    const defensive: DeniaPlaystyle = deniaEval < -80 ? 'FORTRESS' : 'ASSASSIN';
    if (defensive !== current) return defensive;
  }

  // Shift toward precision/defense in endgame
  if (context?.isEndgame && diff >= 4 && (current === 'BERSERKER' || current === 'ASSASSIN')) {
    return deniaEval >= 80 ? 'ABYSS' : 'FORTRESS';
  }

  // Periodic silent switch every 4-6 full moves (8-12 plies)
  if (diff >= 12) return pickRandomPlaystyle(current);
  if (diff >= 8 && Math.random() < 0.6) return pickRandomPlaystyle(current);

  return null;
}

export type DeniaDialogEvent =
  | 'start'
  | 'thinking'
  | 'blunder'
  | 'checkmate_denia'
  | 'checkmate_player'
  | 'draw'
  | 'refute_trap'
  | 'mode_switch';

const DENIA_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 325,
  b: 335,
  r: 500,
  q: 925,
  k: 20000,
};

const DENIA_PST: Record<PieceSymbol, number[][]> = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [55, 55, 55, 55, 55, 55, 55, 55],
    [12, 12, 22, 34, 34, 22, 12, 12],
    [6, 6, 12, 28, 28, 12, 6, 6],
    [0, 0, 4, 24, 24, 4, 0, 0],
    [6, -4, -8, 4, 4, -8, -4, 6],
    [6, 10, 10, -22, -22, 10, 10, 6],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  n: [
    [-55, -40, -30, -30, -30, -30, -40, -55],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-30, 5, 14, 18, 18, 14, 5, -30],
    [-30, 8, 18, 24, 24, 18, 8, -30],
    [-30, 5, 18, 24, 24, 18, 5, -30],
    [-30, 5, 12, 18, 18, 12, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-55, -40, -30, -30, -30, -30, -40, -55],
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 4, 0, 0, 0, 0, 4, -10],
    [-10, 4, 8, 12, 12, 8, 4, -10],
    [-10, 8, 8, 12, 12, 8, 8, -10],
    [-10, 2, 12, 12, 12, 12, 2, -10],
    [-10, 12, 12, 12, 12, 12, 12, -10],
    [-10, 8, 0, 0, 0, 0, 8, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  r: [
    [0, 0, 2, 4, 4, 2, 0, 0],
    [8, 14, 14, 14, 14, 14, 14, 8],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [0, 0, 2, 8, 8, 2, 0, 0],
  ],
  q: [
    [-20, -10, -10, -4, -4, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 6, 6, 6, 6, 0, -10],
    [-4, 0, 6, 8, 8, 6, 0, -4],
    [0, 0, 6, 8, 8, 6, 0, -4],
    [-10, 6, 6, 6, 6, 6, 0, -10],
    [-10, 0, 6, 0, 0, 0, 0, -10],
    [-20, -10, -10, -4, -4, -10, -10, -20],
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [18, 22, 0, 0, 0, 0, 22, 18],
    [22, 32, 12, 0, 0, 12, 32, 22],
  ],
};

const MATE_SCORE = 30000;

export const DENIA_DIALOGS: Record<DeniaDialogEvent, Record<LanguageCode, string>> = {
  start: {
    id: 'Tunjukkan kalkulasi terbaikmu. Jangan harap aku mengalah begitu saja.',
    en: 'Show me your cleanest calculation. Do not expect me to hold back.',
    es: 'Muéstrame tu mejor cálculo. No esperes que baje el ritmo.',
    ru: 'Покажи свой лучший расчёт. Не жди, что я буду поддаваться.',
    ja: '最善の読みを見せてみなさい。手加減するつもりはないわ。',
    zh: '展现你最精准的计算吧。别指望我会手下留情。',
  },
  thinking: {
    id: 'Membaca niatmu...',
    en: 'Reading your intentions...',
    es: 'Leyendo tus intenciones...',
    ru: 'Читаю твои намерения...',
    ja: 'あなたの意図を読んでいる……',
    zh: '正在洞察你的意图……',
  },
  blunder: {
    id: 'Celah kecil itu cukup fatal. Apakah kau benar-benar ingin menyerahkan posisi ini?',
    en: 'That slip opens everything. Are you sure you want to hand me this position?',
    es: 'Ese descuido lo cambia todo. ¿Seguro que quieres entregarme esta posición?',
    ru: 'Эта неточность слишком дорога. Ты точно готов отдать позицию?',
    ja: 'その綻びは致命的よ。本当にこの局面を渡していいの？',
    zh: '这个破绽足以致命。你确定要把局势拱手相让吗？',
  },
  refute_trap: {
    id: 'Jebakan viral itu tidak mempan di sini. Waktunya menghukum langkah serakahmu.',
    en: 'That viral trap does not work here. Time to punish the shortcut.',
    es: 'Esa trampa viral no funciona aquí. Hora de castigarla.',
    ru: 'Эта популярная ловушка здесь не сработает. Пора наказать её.',
    ja: 'その流行りの罠は通じないわ。しっかり罰を与えるわよ。',
    zh: '那种网红陷阱对我没用。准备好接受反击吧。',
  },
  mode_switch: {
    id: 'Tunjukkan kalkulasi terbaikmu. Jangan harap aku mengalah begitu saja.',
    en: 'Show me your cleanest calculation. Do not expect me to hold back.',
    es: 'Muéstrame tu mejor cálculo. No esperes que baje el ritmo.',
    ru: 'Покажи свой лучший расчёт. Не жди, что я буду поддаваться.',
    ja: '最善の読みを見せてみなさい。手加減するつもりはないわ。',
    zh: '展现你最精准的计算吧。别指望我会手下留情。',
  },
  checkmate_denia: {
    id: 'Skakmat. Permainan yang menarik, tetapi masih banyak ruang untuk meningkat.',
    en: 'Checkmate. An interesting attempt, though there is still plenty of room to sharpen.',
    es: 'Jaque mate. Buen intento, aunque aún queda margen para afinar tu cálculo.',
    ru: 'Мат. Неплохая попытка, но точности ещё есть куда расти.',
    ja: 'チェックメイト。悪くないけれど、まだ読みの精度は上げられるわ。',
    zh: '将杀。不错的尝试，但你的计算仍有很大的提升空间。',
  },
  checkmate_player: {
    id: 'Menarik... kau berhasil menembus pertahananku. Aku akui kekalahanku kali ini.',
    en: 'Impressive... you broke through my calculations. I concede this round.',
    es: 'Impresionante... superaste mi cálculo. Te concedo esta partida.',
    ru: 'Впечатляет... ты пробил мой расчёт. Признаю поражение в этой партии.',
    ja: '見事ね……私の読みを突破するなんて。今回はあなたの勝ちよ。',
    zh: '令人印象深刻……你突破了我的演算。这一局我认输。',
  },
  draw: {
    id: 'Seri. Keseimbangan terjaga sampai akhir.',
    en: 'A draw. Balance held until the very last move.',
    es: 'Tablas. El equilibrio se mantuvo hasta el final.',
    ru: 'Ничья. Равновесие сохранялось до самого конца.',
    ja: '引き分け。最後まで均衡を保ったわね。',
    zh: '和棋。直到最后一步都维持住了平衡。',
  },
};

export function getDeniaDialog(event: DeniaDialogEvent, lang: LanguageCode): string {
  return DENIA_DIALOGS[event][lang] ?? DENIA_DIALOGS[event].id;
}

function getPlaystyleWeights(style: DeniaPlaystyle) {
  switch (style) {
    case 'BERSERKER':
      return { mobility: 4, attack: 1.45, bishopPair: 38, kingSafety: 0.75, center: 1.25 };
    case 'FORTRESS':
      return { mobility: 2, attack: 0.85, bishopPair: 42, kingSafety: 1.35, center: 1.0 };
    case 'ASSASSIN':
      return { mobility: 5, attack: 1.3, bishopPair: 36, kingSafety: 0.9, center: 1.15 };
    case 'ABYSS':
    default:
      return { mobility: 3, attack: 1.05, bishopPair: 35, kingSafety: 1.05, center: 1.1 };
  }
}

function evaluateBoardRawWhite(game: Chess, style: DeniaPlaystyle = 'ABYSS'): number {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? -MATE_SCORE : MATE_SCORE;
  }
  if (game.isDraw() || game.isStalemate()) return 0;

  const w = getPlaystyleWeights(style);
  const board = game.board();
  let baseScore = 0;
  let styleDelta = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  let whiteRooksOnOpen = 0;
  let blackRooksOnOpen = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const base = DENIA_VALUES[piece.type];
      const pstRow = piece.color === 'w' ? r : 7 - r;
      const rawPst = DENIA_PST[piece.type][pstRow][c];
      let pieceStyleAdj = 0;

      // Subtle center & king-safety modulation per playstyle
      if (r >= 2 && r <= 5 && c >= 2 && c <= 5 && piece.type !== 'k') {
        pieceStyleAdj += rawPst * (w.center - 1);
      }
      if (piece.type === 'k') {
        pieceStyleAdj += rawPst * (w.kingSafety - 1);
      }

      if (piece.type === 'q' || piece.type === 'n') {
        const advance = piece.color === 'w' ? 7 - r : r;
        pieceStyleAdj += advance * (w.attack - 1) * 4;
      }

      if (piece.type === 'r' && (r === 1 || r === 6)) {
        if (piece.color === 'w' && r === 1) whiteRooksOnOpen++;
        if (piece.color === 'b' && r === 6) blackRooksOnOpen++;
      }

      if (piece.color === 'w') {
        baseScore += base + rawPst;
        styleDelta += pieceStyleAdj;
        if (piece.type === 'b') whiteBishops++;
      } else {
        baseScore -= base + rawPst;
        styleDelta -= pieceStyleAdj;
        if (piece.type === 'b') blackBishops++;
      }
    }
  }

  // Neutral structural bonuses (always included in base)
  if (whiteBishops >= 2) {
    baseScore += 35;
    styleDelta += w.bishopPair - 35;
  }
  if (blackBishops >= 2) {
    baseScore -= 35;
    styleDelta -= w.bishopPair - 35;
  }
  baseScore += (whiteRooksOnOpen - blackRooksOnOpen) * 14;
  styleDelta += (whiteRooksOnOpen - blackRooksOnOpen) * Math.round(14 * (w.attack - 1));

  if (game.isCheck()) {
    const sign = game.turn() === 'w' ? -1 : 1;
    baseScore += sign * 18;
    styleDelta += sign * Math.round(18 * (w.attack - 1));
  }

  // Hard cap playstyle modulation at +-90cp so material always dominates
  const cappedStyleDelta = Math.max(-90, Math.min(90, Math.round(styleDelta)));
  return Math.round(baseScore + cappedStyleDelta);
}

/** Evaluates position strictly relative to game.turn() (+ favors side to move). */
function evaluateForTurn(game: Chess, style: DeniaPlaystyle = 'ABYSS'): number {
  return (game.turn() === 'w' ? 1 : -1) * evaluateBoardRawWhite(game, style);
}

export function evaluateDeniaPosition(fen: string, style: DeniaPlaystyle = 'ABYSS'): number {
  const game = new Chess(fen);
  return evaluateBoardRawWhite(game, style);
}

export function detectPlayerBlunder(
  evalBeforeWhiteCp: number,
  evalAfterWhiteCp: number,
  playerColor: 'w' | 'b',
  thresholdCp = 220
): boolean {
  const deltaFromPlayerPerspective =
    playerColor === 'w'
      ? evalAfterWhiteCp - evalBeforeWhiteCp
      : evalBeforeWhiteCp - evalAfterWhiteCp;
  return deltaFromPlayerPerspective <= -thresholdCp;
}

type TTFlag = 'exact' | 'lower' | 'upper';

interface TTEntry {
  depth: number;
  score: number;
  flag: TTFlag;
  bestMoveSan?: string;
}

interface SearchContext {
  nodes: number;
  maxNodes: number;
  deadlineMs: number;
  aborted: boolean;
  style: DeniaPlaystyle;
  tt: Map<string, TTEntry>;
  killers: Map<number, string[]>;
}

function getTTKey(fen: string): string {
  // Position + side + castling + en passant (ignore halfmove/fullmove clocks)
  const parts = fen.split(' ');
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

function recordKiller(ctx: SearchContext, ply: number, san: string): void {
  const list = ctx.killers.get(ply) ?? [];
  if (list[0] === san) return;
  ctx.killers.set(ply, [san, ...(list[0] ? [list[0]] : [])]);
}

function scoreMoveOrdering(
  move: Move,
  ttBestSan?: string,
  killerList?: string[]
): number {
  let score = 0;
  // Strict order: PV/Hash -> Mate -> MVV-LVA capture -> Check -> Promotion -> Killer -> Castling
  if (ttBestSan && move.san === ttBestSan) score += 100000;
  if (move.san.includes('#')) {
    score += 90000;
  } else if (move.captured) {
    score += 25000 + DENIA_VALUES[move.captured] * 12 - DENIA_VALUES[move.piece];
  }
  if (move.san.includes('+')) {
    score += 20000;
  }
  if (move.promotion) {
    score += 18000 + DENIA_VALUES[move.promotion];
  }
  if (killerList) {
    if (killerList[0] === move.san) score += 12000;
    else if (killerList[1] === move.san) score += 11000;
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    score += 450;
  }
  return score;
}

function quiescence(
  game: Chess,
  alpha: number,
  beta: number,
  colorSign: number,
  qDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if (ctx.nodes >= ctx.maxNodes || Date.now() >= ctx.deadlineMs) {
    ctx.aborted = true;
    return evaluateForTurn(game, ctx.style);
  }

  const inCheckNow = game.isCheck();
  let best = inCheckNow ? -(MATE_SCORE - 20) : evaluateForTurn(game, ctx.style);
  if (!inCheckNow) {
    if (best >= beta) return best;
    if (best > alpha) alpha = best;
  }
  if (qDepth <= 0 && !inCheckNow) return best;

  const legalMoves = game.moves({ verbose: true });
  if (legalMoves.length === 0) {
    return inCheckNow ? -(MATE_SCORE - 20) : 0;
  }
  if (qDepth <= 0) return best;

  const allTactics = legalMoves
    .filter((m) => inCheckNow || m.captured || m.promotion || m.san.includes('+'))
    .sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  // Always examine every capture/promotion to prevent hanging pieces; cap quiet checks tightly
  let quietChecksUsed = 0;
  for (let i = 0; i < allTactics.length; i++) {
    const mv = allTactics[i];
    if (!inCheckNow && !mv.captured && !mv.promotion) {
      if (qDepth < 2 || quietChecksUsed >= 4) continue;
      quietChecksUsed++;
    }
    game.move(mv);
    const score = -quiescence(game, -beta, -alpha, -colorSign, qDepth - 1, ctx);
    game.undo();
    if (ctx.aborted) return best;
    if (score > best) best = score;
    if (best >= beta) return best;
    if (best > alpha) alpha = best;
  }
  return best;
}

function negamax(
  game: Chess,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  colorSign: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if (ctx.nodes >= ctx.maxNodes || Date.now() >= ctx.deadlineMs) {
    ctx.aborted = true;
    return evaluateForTurn(game, ctx.style);
  }

  if (game.isDraw()) {
    return 0;
  }

  const ttKey = getTTKey(game.fen());
  const ttEntry = ctx.tt.get(ttKey);
  if (ttEntry && ttEntry.depth >= depth) {
    if (ttEntry.flag === 'exact') return ttEntry.score;
    if (ttEntry.flag === 'lower' && ttEntry.score >= beta) return ttEntry.score;
    if (ttEntry.flag === 'upper' && ttEntry.score <= alpha) return ttEntry.score;
  }

  if (depth <= 0) {
    return quiescence(game, alpha, beta, colorSign, 3, ctx);
  }

  const alphaOrig = alpha;
  const killers = ctx.killers.get(ply);
  const moves = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveOrdering(b, ttEntry?.bestMoveSan, killers) - scoreMoveOrdering(a, ttEntry?.bestMoveSan, killers));

  if (moves.length === 0) {
    return game.isCheck() ? -(MATE_SCORE - ply) : 0;
  }

  let bestScore = -Infinity;
  let bestSan = moves[0].san;

  for (const mv of moves) {
    game.move(mv);
    const score = -negamax(game, depth - 1, ply + 1, -beta, -alpha, -colorSign, ctx);
    game.undo();
    if (ctx.aborted) {
      return bestScore === -Infinity ? evaluateForTurn(game, ctx.style) : bestScore;
    }
    if (score > bestScore) {
      bestScore = score;
      bestSan = mv.san;
    }
    if (score > alpha) alpha = score;
    if (alpha >= beta) {
      if (!mv.captured && !mv.promotion) {
        recordKiller(ctx, ply, mv.san);
      }
      break;
    }
  }

  const flag: TTFlag =
    bestScore <= alphaOrig ? 'upper' : bestScore >= beta ? 'lower' : 'exact';
  if (ctx.tt.size > 40000) ctx.tt.clear();
  ctx.tt.set(ttKey, { depth, score: bestScore, flag, bestMoveSan: bestSan });

  return bestScore;
}

export interface DeniaMoveResult {
  move: Move;
  scoreCp: number;
  depthReached: number;
  nodes: number;
  playstyle: DeniaPlaystyle;
  fromBook?: boolean;
  refutedTrap?: OpeningEntry | null;
}

export interface RankedRootMove {
  move: Move;
  scoreCpFromMover: number;
  scoreCpWhite: number;
}

/**
 * Returns top root moves scored from the side-to-move's perspective (used by Move Classifier).
 */
export function getTopDeniaMoves(
  fen: string,
  options?: { depth?: number; maxMs?: number; maxNodes?: number; style?: DeniaPlaystyle; topK?: number }
): { moves: RankedRootMove[]; depthReached: number; nodes: number } {
  const targetDepth = Math.max(1, Math.min(4, options?.depth ?? 3));
  const maxMs = options?.maxMs ?? 700;
  const maxNodes = options?.maxNodes ?? 26000;
  const style = options?.style ?? 'ABYSS';
  const topK = options?.topK ?? 3;

  const game = new Chess(fen);
  const rootMoves = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  if (rootMoves.length === 0) return { moves: [], depthReached: 0, nodes: 0 };

  const colorSign = game.turn() === 'w' ? 1 : -1;
  const ctx: SearchContext = {
    nodes: 0,
    maxNodes,
    deadlineMs: Date.now() + maxMs,
    aborted: false,
    style,
    tt: new Map(),
    killers: new Map(),
  };

  let scored: RankedRootMove[] = rootMoves.map((move) => ({
    move,
    scoreCpFromMover: 0,
    scoreCpWhite: 0,
  }));
  let depthReached = 0;

  for (let d = 1; d <= targetDepth; d++) {
    const iterScored: RankedRootMove[] = [];
    for (const entry of scored) {
      game.move(entry.move);
      const score = -negamax(game, d - 1, 1, -Infinity, Infinity, -colorSign, ctx);
      game.undo();
      if (ctx.aborted) break;
      iterScored.push({
        move: entry.move,
        scoreCpFromMover: score,
        scoreCpWhite: colorSign * score,
      });
    }
    if (ctx.aborted || iterScored.length !== scored.length) break;
    iterScored.sort((a, b) => b.scoreCpFromMover - a.scoreCpFromMover);
    scored = iterScored;
    depthReached = d;
    if (Math.abs(scored[0].scoreCpFromMover) >= MATE_SCORE - 10) break;
  }

  return {
    moves: scored.slice(0, topK),
    depthReached: Math.max(1, depthReached),
    nodes: ctx.nodes,
  };
}

export function getBestDeniaMove(
  fen: string,
  options?: {
    depth?: number;
    skillLevel?: DeniaSkillLevel;
    maxMs?: number;
    maxNodes?: number;
    style?: DeniaPlaystyle;
    history?: string[];
    preferredOpeningId?: string | null;
    useOpeningBook?: boolean;
  }
): DeniaMoveResult | null {
  const requestedDepth =
    options?.depth ?? (options?.skillLevel ? DENIA_SKILL_DEPTH[options.skillLevel] : DENIA_DEFAULT_DEPTH);
  const targetDepth = Math.max(1, Math.min(6, requestedDepth));
  const maxMs =
    options?.maxMs ?? (targetDepth >= 6 ? 2600 : targetDepth === 5 ? 1900 : 1350);
  const maxNodes =
    options?.maxNodes ?? (targetDepth >= 6 ? 180000 : targetDepth === 5 ? 115000 : 75000);
  const style = options?.style ?? 'ABYSS';

  const game = new Chess(fen);
  const rootMoves = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  if (rootMoves.length === 0) return null;
  if (rootMoves.length === 1) {
    return {
      move: rootMoves[0],
      scoreCp: evaluateBoardRawWhite(game, style),
      depthReached: 1,
      nodes: 1,
      playstyle: style,
    };
  }

  // Immediate mate-in-1 detection
  const immediateMate = rootMoves.find((m) => m.san.includes('#'));
  if (immediateMate) {
    const sign = game.turn() === 'w' ? 1 : -1;
    return {
      move: immediateMate,
      scoreCp: sign * (MATE_SCORE - 1),
      depthReached: 1,
      nodes: 1,
      playstyle: style,
      fromBook: false,
      refutedTrap: null,
    };
  }

  // Opening Book Anti-Memorization + Viral Trap Refutation
  let refutedTrap: OpeningEntry | null = null;
  if (options?.useOpeningBook && options.history) {
    refutedTrap = detectViralTrapToRefute(options.history);
    if (!refutedTrap && options.history.length <= 10) {
      const legalSans = rootMoves.map((m) => m.san);
      const bookPick = pickBookMoveForBot(
        options.history,
        legalSans,
        'denia',
        options.preferredOpeningId ?? pickRandomDeniaOpening(game.turn()).id
      );
      if (bookPick) {
        const matched = rootMoves.find((m) => m.san === bookPick.move);
        if (matched) {
          return {
            move: matched,
            scoreCp: evaluateBoardRawWhite(game, style),
            depthReached: 1,
            nodes: 1,
            playstyle: style,
            fromBook: true,
            refutedTrap: null,
          };
        }
      }
    }
  }

  const colorSign = game.turn() === 'w' ? 1 : -1;
  const sideToMove = game.turn();
  const inCheckNow = game.isCheck();

  // Compute opening anti-repetition / back-and-forth penalties safely from move history
  const openingPenaltyBySan = new Map<string, number>();
  if (options?.history && options.history.length >= 2 && options.history.length <= 16 && !inCheckNow) {
    try {
      const replay = new Chess();
      const ownMoves: Move[] = [];
      for (const san of options.history) {
        const applied = replay.move(san);
        if (!applied) break;
        if (applied.color === sideToMove) ownMoves.push(applied);
      }
      if (ownMoves.length > 0 && replay.fen().split(' ')[0] === fen.split(' ')[0]) {
        const prevOwn = ownMoves[ownMoves.length - 1];
        const pieceMoveCount = new Map<string, number>();
        const visitedSquaresByPiece = new Map<string, Set<string>>();
        let hasCastled = false;

        for (const om of ownMoves) {
          if (om.flags.includes('k') || om.flags.includes('q')) {
            hasCastled = true;
            continue;
          }
          if (om.piece === 'p') continue;
          const key = om.piece;
          pieceMoveCount.set(key, (pieceMoveCount.get(key) ?? 0) + 1);
          const set = visitedSquaresByPiece.get(key) ?? new Set<string>();
          set.add(om.from);
          set.add(om.to);
          visitedSquaresByPiece.set(key, set);
        }

        for (const mv of rootMoves) {
          if (
            mv.captured ||
            mv.promotion ||
            mv.san.includes('+') ||
            mv.san.includes('#') ||
            mv.flags.includes('k') ||
            mv.flags.includes('q') ||
            mv.piece === 'p'
          ) {
            continue;
          }
          let penalty = 0;
          // Immediate back-and-forth reversal (e.g. Qb3 -> Qd1, Nc3 -> Nb1)
          if (mv.piece === prevOwn.piece && mv.from === prevOwn.to && mv.to === prevOwn.from) {
            penalty += 65;
          } else if (visitedSquaresByPiece.get(mv.piece)?.has(mv.to)) {
            penalty += 40;
          }
          // Discourage moving the same non-pawn piece repeatedly before castling/development
          if (!hasCastled) {
            const count = pieceMoveCount.get(mv.piece) ?? 0;
            if (mv.piece === 'q' && count >= 1) penalty += 35;
            else if (count >= 2) penalty += 25;
          }
          if (penalty > 0) openingPenaltyBySan.set(mv.san, penalty);
        }
      }
    } catch {
      // Ignore invalid partial history strings
    }
  }

  const ctx: SearchContext = {
    nodes: 0,
    maxNodes,
    deadlineMs: Date.now() + maxMs,
    aborted: false,
    style,
    tt: new Map(),
    killers: new Map(),
  };

  let bestMove = rootMoves[0];
  let bestScore = -Infinity;
  let depthReached = 0;

  for (let d = 1; d <= targetDepth; d++) {
    const iterResults: Array<{ mv: Move; score: number; rankScore: number; isExact: boolean }> = [];
    let alpha = -Infinity;
    const beta = Infinity;

    for (const mv of rootMoves) {
      game.move(mv);
      const score = -negamax(game, d - 1, 1, -beta, -alpha, -colorSign, ctx);
      game.undo();
      if (ctx.aborted) break;
      const isMate = Math.abs(score) >= MATE_SCORE - 100;
      const penalty = isMate ? 0 : (openingPenaltyBySan.get(mv.san) ?? 0);
      const rankScore = score - penalty;
      const isExact = rankScore > alpha;
      iterResults.push({ mv, score, rankScore, isExact });
      if (rankScore > alpha) alpha = rankScore;
    }

    if (ctx.aborted || iterResults.length === 0) break;
    // Prefer exact evaluations strictly; fail-low entries are upper bounds and must never outrank/tie exact ones
    iterResults.sort((a, b) => {
      if (a.isExact !== b.isExact) return a.isExact ? -1 : 1;
      return b.rankScore - a.rankScore;
    });

    const bestEntry = iterResults[0];
    // Zero randomness except near-equal exact non-mate top moves (<= 5 cp)
    const isMateScore = Math.abs(bestEntry.score) >= MATE_SCORE - 100;
    const tied = isMateScore
      ? [bestEntry]
      : iterResults.filter(
          (r) =>
            r.isExact &&
            bestEntry.rankScore - r.rankScore <= 5 &&
            Math.abs(r.score) < MATE_SCORE - 100
        );
    const chosen =
      !refutedTrap && tied.length > 1
        ? tied[Math.floor(Math.random() * tied.length)]
        : bestEntry;

    bestMove = chosen.mv;
    bestScore = chosen.score;
    depthReached = d;

    // Reorder root moves for next depth iteration pruning efficiency
    const idx = rootMoves.findIndex((m) => m.san === bestMove.san);
    if (idx > 0) {
      const [promoted] = rootMoves.splice(idx, 1);
      rootMoves.unshift(promoted);
    }

    if (Math.abs(bestScore) >= MATE_SCORE - 10) break;
  }

  return {
    move: bestMove,
    scoreCp: colorSign * bestScore,
    depthReached: Math.max(1, depthReached),
    nodes: ctx.nodes,
    playstyle: style,
    fromBook: false,
    refutedTrap,
  };
}
