import { useEffect } from 'react';
import type { Color, PieceSymbol } from 'chess.js';
import { PIECE_NAMES } from '../lib/chessLogic';
import { ChessPieceSvg } from './ChessPieceSvg';

interface PromotionModalProps {
  color: Color | null;
  onSelect: (piece: PieceSymbol) => void;
  onCancel: () => void;
}

const CHOICES: PieceSymbol[] = ['q', 'r', 'b', 'n'];

export function PromotionModal({ color, onSelect, onCancel }: PromotionModalProps) {
  useEffect(() => {
    if (!color) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [color, onCancel]);

  if (!color) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="w-full max-w-[340px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 text-center shadow-xl">
        <h2
          id="promo-modal-title"
          className="font-display mb-4 text-lg font-semibold text-[var(--ink-main)]"
        >
          Pilih Bidak Promosi
        </h2>
        <div className="mb-4 grid grid-cols-4 gap-2">
          {CHOICES.map((pType) => (
            <button
              key={pType}
              type="button"
              onClick={() => onSelect(pType)}
              aria-label={`Promosi ke ${PIECE_NAMES[pType]}`}
              className="flex min-h-[60px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-2 transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
            >
              <ChessPieceSvg type={pType} color={color} className="h-10 w-10" />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
        >
          Batal (Esc)
        </button>
      </div>
    </div>
  );
}
