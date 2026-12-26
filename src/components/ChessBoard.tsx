import { useEffect, useRef, useState } from 'react';
import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import { PIECE_NAMES, sqToVisualCoords, type GameMode } from '../lib/chessLogic';
import { ChessPieceSvg } from './ChessPieceSvg';
import type { MoveClassification } from '../lib/moveClassifier';

export interface ActiveAnimation {
  move: Move;
  token: number;
  skipSlide?: boolean;
}

interface BoardCell {
  square: Square;
  type: PieceSymbol;
  color: Color;
}

interface ChessBoardProps {
  board: (BoardCell | null)[][];
  turn: Color;
  flipped: boolean;
  gameMode: GameMode;
  selectedSquare: Square | null;
  legalTargets: Move[];
  lastMove: { from: Square; to: Square } | null;
  inCheck: boolean;
  isGameOver: boolean;
  isBusy: boolean;
  isHumanTurn: boolean;
  evalLabel: string;
  evalPercent: number;
  activeAnimation: ActiveAnimation | null;
  lastMoveBadge?: MoveClassification | null;
  onSquareClick: (sq: Square) => void;
  onPieceDrop: (from: Square, to: Square) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function GlidePiece({
  fromSq,
  toSq,
  type,
  color,
  flipped,
  durationMs = 210,
}: {
  fromSq: Square;
  toSq: Square;
  type: PieceSymbol;
  color: Color;
  flipped: boolean;
  durationMs?: number;
}) {
  const start = sqToVisualCoords(fromSq, flipped);
  const end = sqToVisualCoords(toSq, flipped);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMoved(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const dx = (end.col - start.col) * 100;
  const dy = (end.row - start.row) * 100;
  const isKnight = type === 'n';

  return (
    <div
      className="pointer-events-none absolute flex h-[12.5%] w-[12.5%] items-center justify-center will-change-transform"
      style={{
        left: `${start.col * 12.5}%`,
        top: `${start.row * 12.5}%`,
        transform: moved ? `translate3d(${dx}%, ${dy}%, 0)` : 'translate3d(0%, 0%, 0)',
        transitionProperty: 'transform',
        transitionDuration: `${durationMs}ms`,
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div className={`h-[84%] w-[84%] ${isKnight ? 'anim-knight-arc' : ''}`}>
        <ChessPieceSvg type={type} color={color} />
      </div>
    </div>
  );
}

function PromotionBurst({
  toSq,
  color,
  promotedType,
  flipped,
}: {
  toSq: Square;
  color: Color;
  promotedType: PieceSymbol;
  flipped: boolean;
}) {
  const pos = sqToVisualCoords(toSq, flipped);
  return (
    <div
      className="pointer-events-none absolute flex h-[12.5%] w-[12.5%] items-center justify-center"
      style={{ left: `${pos.col * 12.5}%`, top: `${pos.row * 12.5}%` }}
    >
      <span className="anim-promo-glow absolute inset-[-18%] rounded-full" />
      <span className="anim-promo-ring-gold absolute h-[74%] w-[74%] rounded-full border-[3px] border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.7)]" />
      <span className="anim-promo-ring-cyan absolute h-[62%] w-[62%] rounded-full border-[2.5px] border-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.65)]" />
      <div className="anim-promo-morph-out absolute flex h-[84%] w-[84%] items-center justify-center">
        <ChessPieceSvg type="p" color={color} />
      </div>
      <div className="anim-promo-morph-in absolute flex h-[84%] w-[84%] items-center justify-center">
        <ChessPieceSvg type={promotedType} color={color} />
      </div>
    </div>
  );
}

export function ChessBoard({
  board,
  turn,
  flipped,
  gameMode,
  selectedSquare,
  legalTargets,
  lastMove,
  inCheck,
  isGameOver,
  isBusy,
  isHumanTurn,
  evalLabel,
  evalPercent,
  activeAnimation,
  lastMoveBadge = null,
  onSquareClick,
  onPieceDrop,
}: ChessBoardProps) {
  const topIsBlack = !flipped;
  const topTurn: Color = topIsBlack ? 'b' : 'w';
  const topLabel = topIsBlack
    ? gameMode === 'ai-black'
      ? 'Hitam (Mesin)'
      : 'Hitam'
    : gameMode === 'ai-white'
      ? 'Putih (Mesin)'
      : 'Putih';
  const bottomLabel = topIsBlack
    ? gameMode === 'ai-white'
      ? 'Putih (Mesin)'
      : 'Putih'
    : gameMode === 'ai-black'
      ? 'Hitam (Mesin)'
      : 'Hitam';

  const lastDropRef = useRef<{ from: Square; to: Square; at: number } | null>(null);
  const [promoBurstReady, setPromoBurstReady] = useState(false);

  const isDragSkipped = Boolean(
    activeAnimation?.skipSlide ||
      (activeAnimation &&
        lastDropRef.current &&
        lastDropRef.current.from === activeAnimation.move.from &&
        lastDropRef.current.to === activeAnimation.move.to &&
        Date.now() - lastDropRef.current.at < 700)
  );

  const isPromotionAnim = Boolean(activeAnimation?.move.promotion);

  useEffect(() => {
    if (!activeAnimation || !activeAnimation.move.promotion) {
      setPromoBurstReady(false);
      return;
    }
    if (isDragSkipped) {
      setPromoBurstReady(true);
      return;
    }
    setPromoBurstReady(false);
    const timer = window.setTimeout(() => setPromoBurstReady(true), 150);
    return () => window.clearTimeout(timer);
  }, [activeAnimation, isDragSkipped]);

  const hiddenSquares = new Set<string>();
  let rookFrom: Square | null = null;
  let rookTo: Square | null = null;
  if (activeAnimation) {
    const mv = activeAnimation.move;
    if (!isDragSkipped || isPromotionAnim) {
      hiddenSquares.add(mv.to);
    }
    if (mv.flags.includes('k')) {
      const rank = mv.color === 'w' ? '1' : '8';
      rookFrom = `h${rank}` as Square;
      rookTo = `f${rank}` as Square;
      hiddenSquares.add(rookTo);
    } else if (mv.flags.includes('q')) {
      const rank = mv.color === 'w' ? '1' : '8';
      rookFrom = `a${rank}` as Square;
      rookTo = `d${rank}` as Square;
      hiddenSquares.add(rookTo);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[44px_minmax(0,1fr)] sm:items-stretch">
      {/* Evaluation bar */}
      <div
        className="flex flex-row items-center gap-2 sm:flex-col sm:gap-1.5"
        aria-label="Evaluasi posisi"
      >
        <div
          className="w-14 shrink-0 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-1 py-1 text-center font-mono text-xs font-bold tabular-nums text-[var(--ink-main)] sm:w-full sm:text-[11px]"
          aria-live="polite"
        >
          {evalLabel}
        </div>
        <div
          className="flex h-3.5 flex-1 flex-row overflow-hidden rounded border border-[var(--border-strong)] bg-[var(--eval-black)] sm:h-auto sm:w-4 sm:flex-col sm:justify-end"
          aria-hidden="true"
        >
          <div
            className="hidden w-full bg-[var(--eval-white)] transition-[height] duration-300 sm:block"
            style={{ height: `${evalPercent}%` }}
          />
          <div
            className="block h-full bg-[var(--eval-white)] transition-[width] duration-300 sm:hidden"
            style={{ width: `${evalPercent}%` }}
          />
        </div>
      </div>

      {/* Board frame & player strips */}
      <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-3">
        <div className="flex items-center justify-between px-0.5 pb-2 text-sm font-semibold text-[var(--ink-main)]">
          <span>{topLabel}</span>
          <span
            className={`text-xs font-semibold ${
              turn === topTurn && !isGameOver ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            {turn === topTurn && !isGameOver ? 'Giliran Jalan' : 'Menunggu'}
          </span>
        </div>

        <div className="relative aspect-square w-full overflow-hidden rounded-md border-[3px] border-[var(--border-strong)]">
          <div
            className="grid h-full w-full select-none grid-cols-8 grid-rows-8 touch-manipulation"
            role="grid"
            aria-label="Papan catur 8 kali 8"
          >
            {Array.from({ length: 64 }, (_, i) => {
              const visualRow = Math.floor(i / 8);
              const visualCol = i % 8;
              const row = flipped ? 7 - visualRow : visualRow;
              const col = flipped ? 7 - visualCol : visualCol;
              const sqName = `${FILES[col]}${8 - row}` as Square;
              const isLight = (row + col) % 2 === 0;
              const piece = board[row]?.[col] ?? null;

              const isLast = lastMove && (lastMove.from === sqName || lastMove.to === sqName);
              const isSelected = selectedSquare === sqName;
              const isCheck = inCheck && piece && piece.type === 'k' && piece.color === turn;
              const isTarget = legalTargets.some((m) => m.to === sqName);
              const canDrag = Boolean(piece && piece.color === turn && !isBusy && isHumanTurn && !isGameOver);

              const ariaLabel = `Petak ${sqName}, ${
                piece ? `${PIECE_NAMES[piece.type]} ${piece.color === 'w' ? 'Putih' : 'Hitam'}` : 'kosong'
              }`;

              return (
                <button
                  key={sqName}
                  type="button"
                  data-square={sqName}
                  aria-label={ariaLabel}
                  onClick={() => onSquareClick(sqName)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromSq = e.dataTransfer.getData('text/plain') as Square;
                    if (fromSq && fromSq !== sqName) {
                      lastDropRef.current = { from: fromSq, to: sqName, at: Date.now() };
                      onPieceDrop(fromSq, sqName);
                    }
                  }}
                  className={`relative flex h-full w-full min-h-0 min-w-0 items-center justify-center overflow-hidden p-0 focus-visible:z-20 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                    isLight
                      ? 'bg-[var(--sq-light)] text-[var(--sq-light-coord)]'
                      : 'bg-[var(--sq-dark)] text-[var(--sq-dark-coord)]'
                  }`}
                >
                  {isLast && (
                    <span
                      className="pointer-events-none absolute inset-0 z-[1] bg-[var(--sq-last)]"
                      aria-hidden="true"
                    />
                  )}
                  {isSelected && (
                    <span
                      className="pointer-events-none absolute inset-0 z-[1] bg-[var(--sq-select)]"
                      aria-hidden="true"
                    />
                  )}
                  {isCheck && (
                    <span
                      className="pointer-events-none absolute inset-0 z-[2] shadow-[inset_0_0_0_4px_var(--err)]"
                      aria-hidden="true"
                    />
                  )}
                  {visualRow === 7 && (
                    <span
                      className="pointer-events-none absolute right-1 bottom-0.5 z-[2] text-[10px] font-bold leading-none"
                      aria-hidden="true"
                    >
                      {FILES[col]}
                    </span>
                  )}
                  {visualCol === 0 && (
                    <span
                      className="pointer-events-none absolute top-0.5 left-1 z-[2] text-[10px] font-bold leading-none"
                      aria-hidden="true"
                    >
                      {8 - row}
                    </span>
                  )}
                  {isTarget &&
                    (piece ? (
                      <span
                        className="pointer-events-none absolute inset-[7%] z-[3] rounded-full border-[3px] border-[#1a1714]/45"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className="pointer-events-none z-[3] h-[26%] w-[26%] rounded-full bg-[#1a1714]/35"
                        aria-hidden="true"
                      />
                    ))}
                  {piece && (
                    <span
                      draggable={canDrag}
                      onDragStart={(e) => {
                        if (!canDrag) return;
                        onSquareClick(sqName);
                        e.dataTransfer.setData('text/plain', sqName);
                      }}
                      className={`z-[4] flex h-[84%] w-[84%] items-center justify-center ${
                        hiddenSquares.has(sqName) ? 'invisible' : ''
                      } ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
                    >
                      <ChessPieceSvg type={piece.type} color={piece.color} />
                    </span>
                  )}
                  {lastMoveBadge && lastMove?.to === sqName && (
                    <span
                      title={`${lastMoveBadge.label} (${lastMoveBadge.symbol})`}
                      style={{
                        backgroundColor: lastMoveBadge.bgColor,
                        color: lastMoveBadge.color,
                      }}
                      className="pointer-events-none absolute top-0.5 right-0.5 z-[6] flex h-5 w-5 items-center justify-center rounded-full border border-white/80 text-[10px] font-black leading-none shadow-sm sm:h-[22px] sm:w-[22px] sm:text-[11px]"
                    >
                      {lastMoveBadge.symbol}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Animation overlay */}
          {activeAnimation && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
              {activeAnimation.move.captured && (() => {
                const mv = activeAnimation.move;
                const capturedType = mv.captured!;
                const capSq = (
                  mv.flags.includes('e') ? `${mv.to[0]}${mv.from[1]}` : mv.to
                ) as Square;
                const pos = sqToVisualCoords(capSq, flipped);
                const oppColor: Color = mv.color === 'w' ? 'b' : 'w';
                return (
                  <div
                    key={`cap-${activeAnimation.token}`}
                    className="absolute flex h-[12.5%] w-[12.5%] items-center justify-center"
                    style={{ left: `${pos.col * 12.5}%`, top: `${pos.row * 12.5}%` }}
                  >
                    <span className="anim-capture-ring absolute h-[68%] w-[68%] rounded-full border-[3px] border-[var(--accent)]" />
                    <div className="anim-capture-piece h-[84%] w-[84%]">
                      <ChessPieceSvg type={capturedType} color={oppColor} />
                    </div>
                  </div>
                );
              })()}

              {!isDragSkipped && (!isPromotionAnim || !promoBurstReady) && (
                <GlidePiece
                  key={`mv-${activeAnimation.token}`}
                  fromSq={activeAnimation.move.from}
                  toSq={activeAnimation.move.to}
                  type={activeAnimation.move.piece}
                  color={activeAnimation.move.color}
                  flipped={flipped}
                  durationMs={isPromotionAnim ? 160 : 210}
                />
              )}

              {isPromotionAnim && promoBurstReady && activeAnimation.move.promotion && (
                <PromotionBurst
                  key={`pr-${activeAnimation.token}`}
                  toSq={activeAnimation.move.to}
                  color={activeAnimation.move.color}
                  promotedType={activeAnimation.move.promotion}
                  flipped={flipped}
                />
              )}

              {rookFrom && rookTo && !isDragSkipped && (
                <GlidePiece
                  key={`rk-${activeAnimation.token}`}
                  fromSq={rookFrom}
                  toSq={rookTo}
                  type="r"
                  color={activeAnimation.move.color}
                  flipped={flipped}
                  durationMs={210}
                />
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-0.5 pt-2 text-sm font-semibold text-[var(--ink-main)]">
          <span>{bottomLabel}</span>
          <span
            className={`text-xs font-semibold ${
              turn !== topTurn && !isGameOver ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            {turn !== topTurn && !isGameOver ? 'Giliran Jalan' : 'Menunggu'}
          </span>
        </div>
      </div>
    </div>
  );
}
