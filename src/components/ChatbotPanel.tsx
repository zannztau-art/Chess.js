import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, Send, Square, Trash2 } from 'lucide-react';
import { MODEL_OPTIONS_BY_PROVIDER, PROVIDERS, type ApiProvider } from '../lib/chatbotApi';

const CUSTOM_MODEL_VALUE = '__custom__';

export interface UiChatMessage {
  id: number;
  role: 'user' | 'assistant' | 'error';
  label: string;
  text: string;
  executedMoves?: string[];
}

interface ChatbotPanelProps {
  provider: ApiProvider;
  model: string;
  apiKey: string;
  customUrl: string;
  autoChatReply: boolean;
  rememberKey: boolean;
  configExpanded: boolean;
  isChatLoading: boolean;
  isBusy: boolean;
  messages: UiChatMessage[];
  onProviderChange: (p: ApiProvider) => void;
  onModelChange: (m: string) => void;
  onKeyChange: (k: string) => void;
  onCustomUrlChange: (u: string) => void;
  onAutoReplyChange: (checked: boolean) => void;
  onRememberKeyChange: (checked: boolean) => void;
  onToggleConfig: () => void;
  onSendMessage: (msg: string) => void;
  onAbort: () => void;
  onClearChat: () => void;
}

const SHORTCUTS = [
  {
    label: 'Suruh AI Jalan',
    prompt: 'Jalan 1 langkah terbaik untuk giliran sekarang dan jelaskan alasan singkatnya.',
  },
  {
    label: 'Analisa Posisi',
    prompt: 'Analisa posisi papan saat ini: siapa lebih unggul dan apa ancaman utamanya?',
  },
  {
    label: 'Demo Caro-Kann',
    prompt: 'Reset papan lalu mainkan pembukaan Caro-Kann 1. e4 c6 2. d4 d5 dan jelaskan ide utamanya.',
  },
];

export function ChatbotPanel({
  provider,
  model,
  apiKey,
  customUrl,
  autoChatReply,
  rememberKey,
  configExpanded,
  isChatLoading,
  isBusy,
  messages,
  onProviderChange,
  onModelChange,
  onKeyChange,
  onCustomUrlChange,
  onAutoReplyChange,
  onRememberKeyChange,
  onToggleConfig,
  onSendMessage,
  onAbort,
  onClearChat,
}: ChatbotPanelProps) {
  const [input, setInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [customModelMode, setCustomModelMode] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const modelOptions = MODEL_OPTIONS_BY_PROVIDER[provider];
  const isPresetModel = modelOptions.some((opt) => opt.id === model);
  const showCustomModelInput = customModelMode || (model.length > 0 && !isPresetModel);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');
    onSendMessage(trimmed);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-[var(--ink-main)]">
          Chatbot Catur via API
        </h2>
        <button
          type="button"
          onClick={onClearChat}
          disabled={isBusy}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)] disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Bersihkan
        </button>
      </div>

      {/* Collapsible BYOK settings */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-inset)]">
        <button
          type="button"
          onClick={onToggleConfig}
          aria-expanded={configExpanded}
          className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-semibold text-[var(--ink-main)]"
        >
          <span>{provider === 'gemini' ? 'Pengaturan Koneksi API' : 'Pengaturan Koneksi API (BYOK)'}</span>
          {configExpanded ? (
            <ChevronUp className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
          )}
        </button>

        {configExpanded && (
          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] p-3.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">Penyedia API</span>
              <select
                value={provider}
                onChange={(e) => {
                  setCustomModelMode(false);
                  onProviderChange(e.target.value as ApiProvider);
                }}
                className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">Model AI</span>
              <select
                value={showCustomModelInput ? CUSTOM_MODEL_VALUE : model}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === CUSTOM_MODEL_VALUE) {
                    setCustomModelMode(true);
                  } else {
                    setCustomModelMode(false);
                    onModelChange(val);
                  }
                }}
                className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
              >
                {modelOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
                <option value={CUSTOM_MODEL_VALUE}>Model kustom (ketik manual)...</option>
              </select>
            </label>

            {showCustomModelInput && (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-semibold text-[var(--ink-muted)]">Nama Model Kustom</span>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => onModelChange(e.target.value)}
                  placeholder={`Contoh: ${modelOptions[0]?.id ?? 'gemini-3.5-flash-lite'}`}
                  className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                />
              </label>
            )}

            {provider === 'custom' && (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-semibold text-[var(--ink-muted)]">
                  URL Endpoint Chat Completions
                </span>
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => onCustomUrlChange(e.target.value)}
                  placeholder="https://api.groq.com/openai/v1/chat/completions"
                  className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                />
              </label>
            )}

            {provider !== 'gemini' ? (
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label htmlFor="byok-api-key" className="text-xs font-semibold text-[var(--ink-muted)]">
                  API Key ({provider === 'openai' ? 'OpenAI' : provider === 'claude' ? 'Claude' : 'Opsional untuk Custom'})
                </label>
                <div className="flex gap-2">
                  <input
                    id="byok-api-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => onKeyChange(e.target.value)}
                    placeholder={
                      provider === 'openai'
                        ? 'Tempel API Key OpenAI (sk-...)'
                        : provider === 'claude'
                          ? 'Tempel API Key Anthropic (sk-ant-...)'
                          : 'Tempel API Key jika endpoint membutuhkannya'
                    }
                    autoComplete="off"
                    className="min-h-[44px] flex-1 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-pressed={showKey}
                    aria-label={showKey ? 'Sembunyikan API Key' : 'Lihat API Key'}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink-main)] hover:bg-[var(--bg-page)]"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5 sm:col-span-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink-main)]">
                    Koneksi API Gemini aktif lewat server
                  </div>
                  <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                    Siap dipakai langsung. Untuk memasukkan API Key pribadi, pilih OpenAI, Claude, atau Custom.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomModelMode(false);
                    onProviderChange('openai');
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2.5 text-xs font-semibold text-[var(--ink-main)] hover:bg-[var(--bg-page)]"
                >
                  Pakai API Key Sendiri
                </button>
              </div>
            )}

            <div className="space-y-1.5 sm:col-span-2">
              <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-xs text-[var(--ink-main)]">
                <input
                  type="checkbox"
                  checked={autoChatReply}
                  onChange={(e) => onAutoReplyChange(e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                />
                <span>Auto-balas langkah saya di papan via Chatbot API</span>
              </label>
              {provider !== 'gemini' && (
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-xs text-[var(--ink-main)]">
                  <input
                    type="checkbox"
                    checked={rememberKey}
                    onChange={(e) => onRememberKeyChange(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                  <span>Simpan kunci sementara selama tab ini terbuka (sessionStorage)</span>
                </label>
              )}
            </div>

            <p className="text-xs leading-relaxed text-[var(--ink-muted)] sm:col-span-2">
              {provider === 'gemini'
                ? 'Permintaan Google Gemini diproses otomatis melalui server aplikasi.'
                : 'Permintaan dikirim langsung dari browser ke API pilihan Anda tanpa server perantara.'}
            </p>
          </div>
        )}
      </div>

      {/* Chat log */}
      <div
        ref={logRef}
        aria-live="polite"
        className="flex min-h-[112px] max-h-[260px] flex-col gap-2 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3"
      >
        {messages.length === 0 ? (
          <p className="my-auto py-3 text-center text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
            {provider === 'gemini'
              ? 'Kirim pesan seperti \u201cJalan dengan e4\u201d, \u201cBalas dengan c6 dan jelaskan Caro-Kann\u201d, atau \u201cAnalisa posisi sekarang\u201d.'
              : 'Masukkan API Key di atas, lalu kirim pesan seperti \u201cJalan dengan e4\u201d, \u201cBalas dengan c6 dan jelaskan Caro-Kann\u201d, atau \u201cAnalisa posisi sekarang\u201d.'}
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-[94%] rounded-lg border px-3 py-2.5 text-sm ${
                msg.role === 'user'
                  ? 'self-end border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--ink-main)]'
                  : msg.role === 'error'
                    ? 'w-full max-w-full self-stretch border-[var(--err)] bg-[var(--err-soft)] text-[var(--err)]'
                    : 'self-start border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink-main)]'
              }`}
            >
              <div className="mb-1 text-[11px] font-bold text-[var(--ink-muted)]">{msg.label}</div>
              <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>
              {msg.executedMoves && msg.executedMoves.length > 0 && (
                <div className="mt-1.5 font-mono text-xs font-semibold text-[var(--ok)]">
                  Dijalankan di papan: {msg.executedMoves.join(' ')}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Contoh: Jalankan c6 lalu jelaskan rencananya..."
          aria-label="Pesan ke Chatbot API"
          autoComplete="off"
          className="min-h-[44px] flex-1 min-w-0 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
        />
        {isChatLoading ? (
          <button
            type="button"
            onClick={onAbort}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--err)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--err)] hover:bg-[var(--err-soft)]"
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            Batalkan
          </button>
        ) : (
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Kirim ke API
          </button>
        )}
      </form>

      <div className="flex flex-wrap gap-2">
        {SHORTCUTS.map((sc) => (
          <button
            key={sc.label}
            type="button"
            disabled={isBusy}
            onClick={() => onSendMessage(sc.prompt)}
            className="min-h-[40px] whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-inset)] px-3 text-xs font-semibold text-[var(--ink-main)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-page)] disabled:opacity-50"
          >
            {sc.label}
          </button>
        ))}
      </div>
    </div>
  );
}
