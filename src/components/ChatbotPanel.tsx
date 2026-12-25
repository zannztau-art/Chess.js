import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, Send, Square, Trash2 } from 'lucide-react';
import { MODEL_OPTIONS_BY_PROVIDER, PROVIDERS, type ApiProvider } from '../lib/chatbotApi';
import { COACHES, getCoachById, type CoachId } from '../lib/coaches';
import { useLanguage } from '../contexts/LanguageContext';

const CUSTOM_MODEL_VALUE = '__custom__';

export interface UiChatMessage {
  id: number;
  role: 'user' | 'assistant' | 'error';
  label: string;
  text: string;
  executedMoves?: string[];
}

interface ChatbotPanelProps {
  coachId: CoachId;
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
  onCoachChange: (coachId: CoachId) => void;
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

export function ChatbotPanel({
  coachId,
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
  onCoachChange,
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
  const { lang, t } = useLanguage();
  const [input, setInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [customModelMode, setCustomModelMode] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const activeCoach = getCoachById(coachId);
  const modelOptions = MODEL_OPTIONS_BY_PROVIDER[provider];
  const isPresetModel = modelOptions.some((opt) => opt.id === model);
  const showCustomModelInput = customModelMode || (model.length > 0 && !isPresetModel);

  const shortcuts = [
    { label: t('shortcutBestMove'), prompt: t('shortcutBestMovePrompt') },
    { label: t('shortcutAnalyze'), prompt: t('shortcutAnalyzePrompt') },
    { label: t('shortcutCaro'), prompt: t('shortcutCaroPrompt') },
  ];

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
          {t('chatTitle')}
        </h2>
        <button
          type="button"
          onClick={onClearChat}
          disabled={isBusy}
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-main)] transition-colors hover:bg-[var(--bg-inset)] disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          {t('chatClear')}
        </button>
      </div>

      {/* Coach selector */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-page)] p-3.5">
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">
              {t('chatCoachLabel')}
            </span>
            <span className="text-[11px] font-semibold text-[var(--accent)]">
              {activeCoach.titleTag}
            </span>
          </div>
          <select
            value={coachId}
            onChange={(e) => onCoachChange(e.target.value as CoachId)}
            aria-label={t('chatCoachLabel')}
            className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
          >
            {COACHES.map((coach) => (
              <option key={coach.id} value={coach.id}>
                {coach.name} · {coach.titleTag}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
          {activeCoach.tagline[lang]}
        </p>
      </div>

      {/* Collapsible BYOK settings */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-inset)]">
        <button
          type="button"
          onClick={onToggleConfig}
          aria-expanded={configExpanded}
          className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-semibold text-[var(--ink-main)]"
        >
          <span>{provider === 'gemini' ? t('chatConfigTitle') : t('chatConfigByok')}</span>
          {configExpanded ? (
            <ChevronUp className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
          )}
        </button>

        {configExpanded && (
          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] p-3.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                {t('chatProviderLabel')}
              </span>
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
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                {t('chatModelLabel')}
              </span>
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
                <option value={CUSTOM_MODEL_VALUE}>{t('chatCustomModelOption')}</option>
              </select>
            </label>

            {showCustomModelInput && (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('chatCustomModelLabel')}
                </span>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => onModelChange(e.target.value)}
                  placeholder={`e.g. ${modelOptions[0]?.id ?? 'gemini-3.5-flash-lite'}`}
                  className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                />
              </label>
            )}

            {provider === 'custom' && (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('chatCustomEndpointLabel')}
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
                  {t('chatApiKeyLabel')} ({provider === 'openai' ? 'OpenAI' : provider === 'claude' ? 'Claude' : t('chatOptionalKey')})
                </label>
                <div className="flex gap-2">
                  <input
                    id="byok-api-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => onKeyChange(e.target.value)}
                    placeholder={
                      provider === 'openai'
                        ? t('chatKeyPlaceholderOpenAi')
                        : provider === 'claude'
                          ? t('chatKeyPlaceholderClaude')
                          : t('chatKeyPlaceholderCustom')
                    }
                    autoComplete="off"
                    className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-pressed={showKey}
                    aria-label={showKey ? t('chatHideKey') : t('chatShowKey')}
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
                    {t('chatGeminiActiveTitle')}
                  </div>
                  <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                    {t('chatGeminiActiveDesc')}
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
                  {t('chatUseOwnKey')}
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
                <span>{t('chatAutoReply')}</span>
              </label>
              {provider !== 'gemini' && (
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-xs text-[var(--ink-main)]">
                  <input
                    type="checkbox"
                    checked={rememberKey}
                    onChange={(e) => onRememberKeyChange(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                  <span>{t('chatRememberKey')}</span>
                </label>
              )}
            </div>

            <p className="text-xs leading-relaxed text-[var(--ink-muted)] sm:col-span-2">
              {provider === 'gemini' ? t('chatGeminiNote') : t('chatByokNote')}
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
            {provider === 'gemini' ? t('chatEmptyGemini') : t('chatEmptyByok')}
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
                  {t('chatExecutedMoves')} {msg.executedMoves.join(' ')}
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
          placeholder={t('chatPlaceholder')}
          aria-label={t('chatInputAria')}
          autoComplete="off"
          className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--ink-main)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
        />
        {isChatLoading ? (
          <button
            type="button"
            onClick={onAbort}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--err)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--err)] hover:bg-[var(--err-soft)]"
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            {t('chatCancel')}
          </button>
        ) : (
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {t('chatSend')}
          </button>
        )}
      </form>

      <div className="flex flex-wrap gap-2">
        {shortcuts.map((sc) => (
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
