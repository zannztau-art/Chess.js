import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { BOARD_TEMPLATES, type BoardTemplateId } from '../lib/templates';

interface TemplateSwitcherProps {
  value: BoardTemplateId;
  onChange: (next: BoardTemplateId) => void;
}

export function TemplateSwitcher({ value, onChange }: TemplateSwitcherProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const active = BOARD_TEMPLATES.find((tpl) => tpl.id === value) ?? BOARD_TEMPLATES[0];

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('templateLabel')}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-page)] px-2 text-[11px] font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] sm:min-h-[40px] sm:px-2.5 sm:text-xs"
      >
        <span
          className="grid h-4 w-4 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-[3px] border border-[var(--border-strong)]"
          aria-hidden="true"
        >
          <span style={{ backgroundColor: active.lightSwatch }} />
          <span style={{ backgroundColor: active.darkSwatch }} />
          <span style={{ backgroundColor: active.darkSwatch }} />
          <span style={{ backgroundColor: active.lightSwatch }} />
        </span>
        <Palette className="h-3.5 w-3.5 sm:hidden" aria-hidden="true" />
        <span className="hidden md:inline">{t(active.labelKey)}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t('templateLabel')}
          className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-1.5 shadow-lg"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
            {t('templateLabel')}
          </div>
          {BOARD_TEMPLATES.map((tpl) => {
            const selected = tpl.id === value;
            return (
              <button
                key={tpl.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  onChange(tpl.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                  selected
                    ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink-main)]'
                    : 'text-[var(--ink-main)] hover:bg-[var(--bg-inset)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="grid h-6 w-6 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded border border-[var(--border-strong)]"
                    aria-hidden="true"
                  >
                    <span style={{ backgroundColor: tpl.lightSwatch }} />
                    <span style={{ backgroundColor: tpl.darkSwatch }} />
                    <span style={{ backgroundColor: tpl.darkSwatch }} />
                    <span style={{ backgroundColor: tpl.lightSwatch }} />
                  </span>
                  <span>{t(tpl.labelKey)}</span>
                </span>
                {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
