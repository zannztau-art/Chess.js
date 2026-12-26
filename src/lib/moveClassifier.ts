import { Chess, type PieceSymbol } from 'chess.js';
import { getTopDeniaMoves } from './deniaEngine';
import { isBookMoveAtHistory } from './openingBook';

export type MoveQuality =
  | 'book'
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface MoveClassification {
  quality: MoveQuality;
  label: string;
  symbol: string;
  color: string;
  bgColor: string;
  cpLoss: number;
  isSacrifice?: boolean;
}

const PIECE_VAL: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const MOVE_QUALITY_META: Record<
  MoveQuality,
  { label: string; symbol: string; color: string; bgColor: string }
> = {
  book: { label: 'Book', symbol: '📖', color: '#ffffff', bgColor: '#a88865' },
  brilliant: { label: 'Brilliant', symbol: '!!', color: '#ffffff', bgColor: '#1baca6' },
  great: { label: 'Great', symbol: '!', color: '#ffffff', bgColor: '#5c8bb0' },
  best: { label: 'Best', symbol: '★', color: '#ffffff', bgColor: '#96bc4b' },
  excellent: { label: 'Excellent', symbol: '✓', color: '#ffffff', bgColor: '#96bc4b' },
  good: { label: 'Good', symbol: '●', color: '#ffffff', bgColor: '#95b776' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', color: '#1f1b16', bgColor: '#f7c631' },
  mistake: { label: 'Mistake', symbol: '?', color: '#ffffff', bgColor: '#e6912c' },
  blunder: { label: 'Blunder', symbol: '??', color: '#ffffff', bgColor: '#ca3431' },
};

function makeResult(quality: MoveQuality, cpLoss: number, isSacrifice = false): MoveClassification {
  const meta = MOVE_QUALITY_META[quality];
  return {
    quality,
    label: meta.label,
    symbol: meta.symbol,
    color: meta.color,
    bgColor: meta.bgColor,
    cpLoss: Math.max(0, Math.round(cpLoss)),
    isSacrifice,
  };
}

function getMaterialForSide(game: Chess, color: 'w' | 'b'): number {
  let sum = 0;
  for (const row of game.board()) {
    for (const sq of row) {
      if (sq && sq.color === color) sum += PIECE_VAL[sq.type];
    }
  }
  return sum;
}

/**
 * Pure threshold classifier (easy to unit test independently of search).
 */
export function classifyFromCpLoss(params: {
  cpLoss: number;
  isBook?: boolean;
  isSacrifice?: boolean;
  secondBestGapCp?: number;
  allowsForcedMate?: boolean;
}): MoveClassification {
  if (params.isBook) return makeResult('book', 0);
  if (params.allowsForcedMate || params.cpLoss > 250) {
    return makeResult('blunder', Math.max(params.cpLoss, 300));
  }
  if (params.isSacrifice && params.cpLoss <= 20) {
    return makeResult('brilliant', params.cpLoss, true);
  }
  if (
    typeof params.secondBestGapCp === 'number' &&
    params.secondBestGapCp >= 160 &&
    params.cpLoss <= 25
  ) {
    return makeResult('great', params.cpLoss);
  }
  if (params.cpLoss <= 10) return makeResult('best', params.cpLoss);
  if (params.cpLoss <= 30) return makeResult('excellent', params.cpLoss);
  if (params.cpLoss <= 60) return makeResult('good', params.cpLoss);
  if (params.cpLoss <= 120) return makeResult('inaccuracy', params.cpLoss);
  if (params.cpLoss <= 250) return makeResult('mistake', params.cpLoss);
  return makeResult('blunder', params.cpLoss);
}

/**
 * Classifies the played move using Depth 3 tactical search (run inside setTimeout for responsiveness).
 */
export function classifyPlayedMove(params: {
  fenBefore: string;
  playedSan: string;
  historyAfter: string[];
  depth?: number;
}): MoveClassification {
  // Fast zero-latency check for Opening Book moves
  if (isBookMoveAtHistory(params.historyAfter)) {
    return makeResult('book', 0);
  }

  const depth = params.depth ?? 3;
  const before = new Chess(params.fenBefore);
  const mover = before.turn();
  const topBefore = getTopDeniaMoves(params.fenBefore, {
    depth,
    maxMs: 550,
    maxNodes: 22000,
    topK: 4,
    style: 'ABYSS',
  });

  if (topBefore.moves.length === 0) return makeResult('good', 0);

  const bestMove = topBefore.moves[0];
  const secondBest = topBefore.moves[1];
  const playedInTop = topBefore.moves.find((m) => m.move.san === params.playedSan);

  const matBefore = getMaterialForSide(before, mover);
  const after = new Chess(params.fenBefore);
  let moved;
  try {
    moved = after.move(params.playedSan);
  } catch {
    return makeResult('good', 0);
  }

  // Checkmate delivered is always Best/Great
  if (after.isCheckmate()) {
    return makeResult(secondBest && bestMove.scoreCpFromMover - secondBest.scoreCpFromMover >= 180 ? 'great' : 'best', 0);
  }

  let playedScore = playedInTop?.scoreCpFromMover;
  if (playedScore === undefined) {
    // Score the actual played position at depth-1 so cpLoss stays honest
    const oppReplies = getTopDeniaMoves(after.fen(), {
      depth: Math.max(1, depth - 1),
      maxMs: 320,
      maxNodes: 14000,
      topK: 1,
      style: 'ABYSS',
    });
    playedScore = oppReplies.moves[0] ? -oppReplies.moves[0].scoreCpFromMover : bestMove.scoreCpFromMover;
  }

  const cpLoss = Math.max(0, bestMove.scoreCpFromMover - playedScore);
  const secondBestGapCp = secondBest
    ? bestMove.scoreCpFromMover - secondBest.scoreCpFromMover
    : 0;
  const allowsForcedMate = playedScore <= -29000 && bestMove.scoreCpFromMover > -25000;

  // Detect sacrifice: player puts a piece (N/B/R/Q) onto a square where opponent can capture it profitably
  let isSacrifice = false;
  if (moved && moved.piece !== 'p' && moved.piece !== 'k' && cpLoss <= 20) {
    const matAfter = getMaterialForSide(after, mover);
    const immediateCaptures = after
      .moves({ verbose: true })
      .filter((m) => m.to === moved.to && m.captured);
    if (immediateCaptures.length > 0 && matAfter >= matBefore - 1) {
      const attackerLowest = Math.min(...immediateCaptures.map((m) => PIECE_VAL[m.piece]));
      if (attackerLowest < PIECE_VAL[moved.piece] || (!moved.captured && immediateCaptures.length >= 1)) {
        isSacrifice = true;
      }
    }
  }

  return classifyFromCpLoss({
    cpLoss,
    isSacrifice,
    secondBestGapCp,
    allowsForcedMate,
  });
}
