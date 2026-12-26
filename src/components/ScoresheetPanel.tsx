import { useEffect, useRef } from 'react';
import { Copy } from 'lucide-react';
import { pairHistoryMoves } from '../lib/chessLogic';
import type { MoveClassification } from '../lib/moveClassifier';
import { useLanguage } from '../contexts/LanguageContext';

interface ScoresheetPanelProps {
  history: string[];
  pgn: string;
  fen: string;
  moveQualities?: Record<number, MoveClassification>;
  onCopyPgn: () => void;
  onCopyFen: () => void;
}

function QualityBadge({ info }: { info?: MoveClassification }) {
  if (!info) return null;
  return (
    <span
      title={`${info.label}${info.cpLoss > 0 ? ` (−${info.cpLoss} cp)` : ''}`}
      style={{
        backgroundColor: info.bgColor,
        color: info.color,
      }}
      className="ml-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 align-middle text-[10px] font-black leading-none shadow-sm"
    >
      {info.symbol}
    </span>
  );
}

export function ScoresheetPanel({
  history,
  pgn,
  fen,
  moveQualities,
  onCopyPgn,
  onCopyFen,
}: ScoresheetPanelProps) {
  const { t } = useLanguage();
  const rows = pairHistoryMoves(history);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history.length]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
          {t('scoresheetTitle')}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCopyPgn}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {t('scoresheetCopyPgn')}
          </button>
          <button
            type="button"
            onClick={onCopyFen}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {t('scoresheetCopyFen')}
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="max-h-[240px] min-h-[120px] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-2 font-mono text-sm tabular-nums"
      >
        {rows.length === 0 ? (
          <p className="p-3 font-sans text-sm text-[var(--ink-muted)]">
            {t('scoresheetEmpty')}
          </p>
        ) : (
          rows.map((row, i) => (
            <div
              key={row.num}
              className={`grid grid-cols-[44px_1fr_1fr] rounded px-2 py-1.5 ${
                i % 2 === 0 ? 'bg-[var(--bg-inset)]' : ''
              }`}
            >
              <span className="text-[var(--ink-muted)]">{row.num}.</span>
              <span className="font-semibold text-[var(--ink-main)]">
                {row.white}
                <QualityBadge info={moveQualities?.[i * 2]} />
              </span>
              <span className="font-semibold text-[var(--ink-main)]">
                {row.black}
                {row.black ? <QualityBadge info={moveQualities?.[i * 2 + 1]} /> : null}
              </span>
            </div>
          ))
        )}
      </div>

      <div className="space-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--ink-muted)]">
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold">PGN</span>
          <code className="break-all font-mono text-[var(--ink-main)]">{pgn || '*'}</code>
        </div>
        <div className="flex flex-col gap-0.5 pt-1">
          <span className="font-semibold">FEN</span>
          <code className="break-all font-mono text-[var(--ink-main)]">{fen}</code>
        </div>
      </div>
    </div>
  );
}
