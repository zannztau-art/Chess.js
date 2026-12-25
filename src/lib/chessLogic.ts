import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';

export type GameMode = 'sandbox' | 'ai-black' | 'ai-white' | 'ai-vs-ai';

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Pion',
  n: 'Kuda',
  b: 'Gajah',
  r: 'Benteng',
  q: 'Menteri',
  k: 'Raja',
};

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export const PST: Record<PieceSymbol, number[][]> = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 25, 25, 10, 5, 5],
    [0, 0, 0, 22, 22, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  n: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 10, 10, 5, 0, -10],
    [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  r: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 5, 5, 0, 0, 0],
  ],
  q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20],
  ],
};

export interface OpeningDef {
  moves: string[];
  name: string;
}

export const OPENINGS: OpeningDef[] = [
  { moves: ['e4', 'c6', 'd4', 'd5'], name: 'Caro-Kann Defense (Main Line)' },
  { moves: ['e4', 'c6'], name: 'Caro-Kann Defense' },
  { moves: ['e4', 'c5', 'Nf3', 'd6', 'd4'], name: 'Sicilian Defense (Open)' },
  { moves: ['e4', 'c5'], name: 'Sicilian Defense' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], name: 'Ruy Lopez' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], name: 'Italian Game' },
  { moves: ['e4', 'e6'], name: 'French Defense' },
  { moves: ['d4', 'd5', 'c4'], name: "Queen's Gambit" },
  { moves: ['d4', 'Nf6', 'c4', 'g6'], name: "King's Indian Defense" },
  { moves: ['d4', 'd5', 'Bf4'], name: 'London System' },
  { moves: ['c4'], name: 'English Opening' },
];

export function detectOpening(history: string[]): string {
  for (const op of OPENINGS) {
    if (history.length >= op.moves.length && op.moves.every((m, idx) => history[idx] === m)) {
      return op.name;
    }
  }
  return '';
}

export function evaluateBoard(game: Chess): number {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? -99999 : 99999;
  }
  if (game.isDraw() || game.isStalemate() || game.isThreefoldRepetition()) {
    return 0;
  }
  const board = game.board();
  let total = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const val = PIECE_VALUES[piece.type];
      const pstVal = piece.color === 'w' ? PST[piece.type][r][c] : PST[piece.type][7 - r][c];
      total += (piece.color === 'w' ? 1 : -1) * (val + pstVal);
    }
  }
  return total;
}

export function formatEvalLabel(rawScore: number): string {
  if (Math.abs(rawScore) > 90000) {
    return rawScore > 0 ? '+M' : '-M';
  }
  const pawns = rawScore / 100;
  return pawns >= 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

export function evalToPercentage(rawScore: number): number {
  const pawns = rawScore / 100;
  return Math.max(5, Math.min(95, 50 + pawns * 6));
}

function orderedMoves(game: Chess): Move[] {
  const moves = game.moves({ verbose: true });
  moves.sort((a, b) => {
    const scoreA = (a.captured ? PIECE_VALUES[a.captured] : 0) + (a.promotion ? 800 : 0);
    const scoreB = (b.captured ? PIECE_VALUES[b.captured] : 0) + (b.promotion ? 800 : 0);
    return scoreB - scoreA;
  });
  return moves;
}

function minimax(game: Chess, depth: number, alpha: number, beta: number, isMaxWhite: boolean): number {
  if (depth === 0 || game.isGameOver()) return evaluateBoard(game);
  const moves = orderedMoves(game);
  if (isMaxWhite) {
    let maxEv = -Infinity;
    for (const m of moves) {
      game.move(m);
      const ev = minimax(game, depth - 1, alpha, beta, false);
      game.undo();
      if (ev > maxEv) maxEv = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEv;
  }
  let minEv = Infinity;
  for (const m of moves) {
    game.move(m);
    const ev = minimax(game, depth - 1, alpha, beta, true);
    game.undo();
    if (ev < minEv) minEv = ev;
    if (ev < beta) beta = ev;
    if (beta <= alpha) break;
  }
  return minEv;
}

export function getBestAiMove(fen: string, depth: number): { move: Move; score: number } | null {
  const sandbox = new Chess(fen);
  const moves = orderedMoves(sandbox);
  if (moves.length === 0) return null;
  const clampedDepth = Math.max(1, Math.min(3, depth));
  const isWhite = sandbox.turn() === 'w';
  let bestMove = moves[0];
  let bestScore = isWhite ? -Infinity : Infinity;
  for (const m of moves) {
    sandbox.move(m);
    const score = minimax(sandbox, clampedDepth - 1, -Infinity, Infinity, !isWhite);
    sandbox.undo();
    if (isWhite ? score > bestScore : score < bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }
  return { move: bestMove, score: bestScore };
}

export function resolveSmartMove(game: Chess, rawToken: string): Move | null {
  let token = rawToken.trim().replace(/[!?]+$/, '');
  if (!token) return null;
  token = token.replace(/^0-0-0$/i, 'O-O-O').replace(/^0-0$/i, 'O-O');

  try {
    const direct = game.move(token, { strict: false });
    if (direct) return direct;
  } catch {
    // Fallback to fuzzy legal move matching
  }

  const legal = game.moves({ verbose: true });
  const low = token.toLowerCase();
  const lowNoCheck = low.replace(/[+#]/g, '');

  const match = legal.find((m) => {
    const sanLow = m.san.replace(/[+#]/g, '').toLowerCase();
    const coord = (m.from + m.to).toLowerCase();
    const coordDash = `${m.from}-${m.to}`.toLowerCase();
    const coordPromo = `${m.from}${m.to}${m.promotion || ''}`.toLowerCase();
    const isDefaultQueenPromo = m.promotion === 'q' && coord === low;
    return (
      sanLow === lowNoCheck ||
      coord === low ||
      coordDash === low ||
      coordPromo === low ||
      isDefaultQueenPromo
    );
  });

  if (!match) return null;
  try {
    return game.move(match);
  } catch {
    return null;
  }
}

export function explainInvalidCode(game: Chess, token: string): string {
  const turnName = game.turn() === 'w' ? 'Putih' : 'Hitam';
  const sample = game.moves().slice(0, 6).join(', ');
  if (token.toLowerCase() === 'c6' && game.turn() === 'w' && game.history().length === 0) {
    return `Kode "c6" tidak legal untuk Putih di langkah pertama (c6 adalah balasan khas Hitam pada Pertahanan Caro-Kann setelah 1. e4). Pilihan valid Putih saat ini: ${sample}.`;
  }
  return `Kode "${token}" tidak valid untuk giliran ${turnName}. Contoh langkah legal: ${sample || 'tidak ada'}.`;
}

export function isHumanTurnForMode(mode: GameMode, turn: Color): boolean {
  if (mode === 'sandbox') return true;
  if (mode === 'ai-black') return turn === 'w';
  if (mode === 'ai-white') return turn === 'b';
  if (mode === 'ai-vs-ai') return false;
  return true;
}

export function sqToVisualCoords(sq: Square, flipped: boolean): { col: number; row: number } {
  const fileIdx = 'abcdefgh'.indexOf(sq[0]);
  const rankIdx = 8 - parseInt(sq[1], 10);
  return {
    col: flipped ? 7 - fileIdx : fileIdx,
    row: flipped ? 7 - rankIdx : rankIdx,
  };
}

export function pairHistoryMoves(history: string[]): Array<{ num: number; white: string; black: string }> {
  const rows: Array<{ num: number; white: string; black: string }> = [];
  for (let i = 0; i < history.length; i += 2) {
    rows.push({
      num: Math.floor(i / 2) + 1,
      white: history[i] || '',
      black: history[i + 1] || '',
    });
  }
  return rows;
}
