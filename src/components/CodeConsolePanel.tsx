import { useState } from 'react';
import { Lightbulb, Play, Sparkles } from 'lucide-react';

export interface ConsoleEntry {
  id: number;
  text: string;
  tone: 'ok' | 'err' | 'ai' | 'info';
}

interface CodeConsolePanelProps {
  legalSanSamples: string[];
  consoleEntries: ConsoleEntry[];
  isBusy: boolean;
  onExecuteCode: (code: string) => void;
  onHint: () => void;
  onAiMove: () => void;
  onDemoCaroKann: () => void;
}

export function CodeConsolePanel({
  legalSanSamples,
  consoleEntries,
  isBusy,
  onExecuteCode,
  onHint,
  onAiMove,
  onDemoCaroKann,
}: CodeConsolePanelProps) {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    if (!val) return;
    setInput('');
    onExecuteCode(val);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
          Input Kode Cepat &amp; Mesin Lokal
        </h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Ketik notasi SAN atau koordinat seperti e4, c6, Nf3, 0-0, atau rangkaian 1. e4 c6 2. d4 d5.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ketik kode: c6, e4, Nf3, O-O, atau saran"
          aria-label="Masukkan kode notasi catur"
          autoComplete="off"
          className="min-h-[44px] flex-1 min-w-0 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
        />
        <button
          type="submit"
          disabled={isBusy}
          className="min-h-[44px] whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          Jalankan Kode
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={onHint}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
        >
          <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
          Saran Mesin Lokal
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onAiMove}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          Jalankan 1 Langkah Mesin
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onDemoCaroKann}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-inset)] disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Simulasi 1. e4 c6 2. d4 d5
        </button>
      </div>

      {legalSanSamples.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">
            Contoh kode langkah legal giliran ini:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {legalSanSamples.map((san) => (
              <button
                key={san}
                type="button"
                disabled={isBusy}
                onClick={() => onExecuteCode(san)}
                className="min-h-[40px] min-w-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 font-mono text-xs font-semibold text-[var(--ink-main)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-page)] disabled:opacity-50"
              >
                {san}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        aria-live="polite"
        className="max-h-[168px] min-h-[84px] space-y-1.5 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] p-3 text-xs leading-relaxed"
      >
        {consoleEntries.map((entry, idx) => (
          <div
            key={entry.id}
            className={`${idx > 0 ? 'border-t border-dashed border-[var(--border)] pt-1.5' : ''} ${
              entry.tone === 'ok'
                ? 'text-[var(--ok)]'
                : entry.tone === 'err'
                  ? 'text-[var(--err)]'
                  : entry.tone === 'ai'
                    ? 'font-medium text-[var(--ink-main)]'
                    : 'text-[var(--ink-muted)]'
            }`}
          >
            {entry.text}
          </div>
        ))}
      </div>
    </div>
  );
}
