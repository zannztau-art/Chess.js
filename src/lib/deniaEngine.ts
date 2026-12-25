import { Chess, type Move, type PieceSymbol } from 'chess.js';
import type { LanguageCode } from './i18n';

export const DENIA_ELO = 9999;
export const DENIA_DEFAULT_DEPTH = 4;

export type DeniaDialogEvent =
  | 'start'
  | 'thinking'
  | 'blunder'
  | 'checkmate_denia'
  | 'checkmate_player'
  | 'draw';

const DENIA_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 325,
  b: 335,
  r: 500,
  q: 925,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0)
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
    id: 'Membaca garis terdalam... tunggu sebentar.',
    en: 'Scanning the deepest lines... hold on.',
    es: 'Analizando las líneas más profundas... espera un segundo.',
    ru: 'Просчитываю глубокие варианты... секунду.',
    ja: '最深のラインを演算中……少し待って。',
    zh: '正在推演最深变化……稍等。',
  },
  blunder: {
    id: 'Celah kecil itu cukup fatal. Apakah kau benar-benar ingin menyerahkan posisi ini?',
    en: 'That slip opens everything. Are you sure you want to hand me this position?',
    es: 'Ese descuido lo cambia todo. ¿Seguro que quieres entregarme esta posición?',
    ru: 'Эта неточность слишком дорога. Ты точно готов отдать позицию?',
    ja: 'その綻びは致命的よ。本当にこの局面を渡していいの？',
    zh: '这个破绽足以致命。你确定要把局势拱手相让吗？',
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

function evaluateBoardRawWhite(game: Chess): number {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? -MATE_SCORE : MATE_SCORE;
  }
  if (game.isDraw() || game.isStalemate()) return 0;

  const board = game.board();
  let score = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const base = DENIA_VALUES[piece.type];
      const pstRow = piece.color === 'w' ? r : 7 - r;
      const pstBonus = DENIA_PST[piece.type][pstRow][c];
      if (piece.color === 'w') {
        score += base + pstBonus;
        if (piece.type === 'b') whiteBishops++;
      } else {
        score -= base + pstBonus;
        if (piece.type === 'b') blackBishops++;
      }
    }
  }

  if (whiteBishops >= 2) score += 32;
  if (blackBishops >= 2) score -= 32;
  return score;
}

export function evaluateDeniaPosition(fen: string): number {
  const game = new Chess(fen);
  return evaluateBoardRawWhite(game);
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

function scoreMoveOrdering(move: Move): number {
  let score = 0;
  if (move.captured) {
    // MVV-LVA (Most Valuable Victim - Least Valuable Attacker)
    score += 10000 + DENIA_VALUES[move.captured] * 12 - DENIA_VALUES[move.piece];
  }
  if (move.promotion) {
    score += 9000 + DENIA_VALUES[move.promotion];
  }
  if (move.san.includes('#')) {
    score += 50000;
  } else if (move.san.includes('+')) {
    score += 800;
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    score += 350;
  }
  return score;
}

interface SearchContext {
  nodes: number;
  maxNodes: number;
  deadlineMs: number;
  aborted: boolean;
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
    return colorSign * evaluateBoardRawWhite(game);
  }

  const standPat = colorSign * evaluateBoardRawWhite(game);
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;
  if (qDepth <= 0) return standPat;

  const captures = game
    .moves({ verbose: true })
    .filter((m) => m.captured || m.promotion)
    .sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  for (const mv of captures) {
    game.move(mv);
    const score = -quiescence(game, -beta, -alpha, -colorSign, qDepth - 1, ctx);
    game.undo();
    if (ctx.aborted) return standPat;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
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
    return colorSign * evaluateBoardRawWhite(game);
  }

  if (game.isCheckmate()) {
    // Prefer faster checkmates
    return -(MATE_SCORE - ply);
  }
  if (game.isDraw() || game.isStalemate()) {
    return 0;
  }
  if (depth <= 0) {
    return quiescence(game, alpha, beta, colorSign, 2, ctx);
  }

  const moves = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  let bestScore = -Infinity;
  for (const mv of moves) {
    game.move(mv);
    const score = -negamax(game, depth - 1, ply + 1, -beta, -alpha, -colorSign, ctx);
    game.undo();
    if (ctx.aborted) return bestScore === -Infinity ? colorSign * evaluateBoardRawWhite(game) : bestScore;
    if (score > bestScore) bestScore = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return bestScore;
}

export interface DeniaMoveResult {
  move: Move;
  scoreCp: number;
  depthReached: number;
  nodes: number;
}

export function getBestDeniaMove(
  fen: string,
  options?: { depth?: number; maxMs?: number; maxNodes?: number }
): DeniaMoveResult | null {
  const targetDepth = Math.max(1, Math.min(4, options?.depth ?? DENIA_DEFAULT_DEPTH));
  const maxMs = options?.maxMs ?? 1100;
  const maxNodes = options?.maxNodes ?? 45000;

  const game = new Chess(fen);
  const rootMoves = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  if (rootMoves.length === 0) return null;
  if (rootMoves.length === 1) {
    return { move: rootMoves[0], scoreCp: evaluateBoardRawWhite(game), depthReached: 1, nodes: 1 };
  }

  const colorSign = game.turn() === 'w' ? 1 : -1;
  const ctx: SearchContext = {
    nodes: 0,
    maxNodes,
    deadlineMs: Date.now() + maxMs,
    aborted: false,
  };

  let bestMove = rootMoves[0];
  let bestScore = -Infinity;
  let depthReached = 0;

  // Iterative deepening ensures a strong legal move is always ready within budget
  for (let d = 1; d <= targetDepth; d++) {
    let iterBestMove = bestMove;
    let iterBestScore = -Infinity;
    let alpha = -Infinity;
    const beta = Infinity;

    for (const mv of rootMoves) {
      game.move(mv);
      const score = -negamax(game, d - 1, 1, -beta, -alpha, -colorSign, ctx);
      game.undo();
      if (ctx.aborted) break;
      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = mv;
      }
      if (score > alpha) alpha = score;
    }

    if (ctx.aborted) break;
    bestMove = iterBestMove;
    bestScore = iterBestScore;
    depthReached = d;

    // Move best move to front for next iteration pruning efficiency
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
  };
}
