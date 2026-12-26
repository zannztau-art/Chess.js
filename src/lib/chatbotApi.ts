import { getCoachById, type CoachId } from './coaches';
import { getTranslation, type LanguageCode } from './i18n';

export type ApiProvider = 'openai' | 'gemini' | 'claude' | 'custom';

export interface ProviderMeta {
  id: ApiProvider;
  label: string;
  defaultModel: string;
}

export const PROVIDERS: ProviderMeta[] = [
  { id: 'openai', label: 'OpenAI (GPT)', defaultModel: 'gpt-4.1-mini' },
  { id: 'gemini', label: 'Google Gemini', defaultModel: 'gemini-3.5-flash-lite' },
  { id: 'claude', label: 'Anthropic Claude', defaultModel: 'claude-haiku-4-5' },
  {
    id: 'custom',
    label: 'OpenAI-Compatible (Groq, DeepSeek, Ollama)',
    defaultModel: 'llama-3.3-70b-versatile',
  },
];

export interface ModelOption {
  id: string;
  label: string;
}

export const MODEL_OPTIONS_BY_PROVIDER: Record<ApiProvider, ModelOption[]> = {
  gemini: [
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
    { id: 'gemini-helium', label: 'Gemini Helium (Flash)' },
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  ],
  openai: [
    { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
    { id: 'gpt-4.1', label: 'GPT-4.1' },
    { id: 'gpt-5-mini', label: 'GPT-5 Mini' },
    { id: 'gpt-5', label: 'GPT-5' },
    { id: 'o4-mini', label: 'o4-mini' },
  ],
  claude: [
    { id: 'claude-haiku-4-5', label: 'Claude Haiku 4.5' },
    { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' },
    { id: 'claude-opus-4-5', label: 'Claude Opus 4.5' },
  ],
  custom: [
    { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (Groq)' },
    { id: 'deepseek-chat', label: 'DeepSeek Chat (V3)' },
    { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner (R1)' },
    { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B' },
    { id: 'llama3.2', label: 'Llama 3.2 (Ollama)' },
  ],
};

export const MODEL_PRESETS: string[] = Object.values(MODEL_OPTIONS_BY_PROVIDER)
  .flat()
  .map((option) => option.id);

export interface BotParsedResponse {
  action: 'none' | 'reset' | 'undo';
  moves: string[];
  reply: string;
}

export interface ApiTurnMessage {
  role: 'user' | 'assistant';
  content: string;
}

export function buildChessSystemPrompt(params: {
  turnName: string;
  statusDesc: string;
  fen: string;
  pgn: string;
  legalMoves: string[];
  coachId?: CoachId;
  lang?: LanguageCode;
  openingContext?: string | null;
}): string {
  const coach = getCoachById(params.coachId ?? 'magnus');
  const langCode: LanguageCode = params.lang ?? 'id';
  const langDict = getTranslation(langCode);

  return [
    'You are an interactive chess coach and sparring partner inside the chess.js app.',
    `ACTIVE COACH PERSONA: ${coach.name} (${coach.titleTag}).`,
    coach.personaPrompt,
    langDict.aiLangDirective,
    '',
    'CURRENT BOARD STATE:',
    `- Side to move: ${params.turnName}`,
    `- Status: ${params.statusDesc}`,
    `- FEN: ${params.fen}`,
    `- PGN history: ${params.pgn || '(no moves yet)'}`,
    ...(params.openingContext ? [`- Detected opening book entry: ${params.openingContext}`] : []),
    `- Legal moves (SAN): ${params.legalMoves.length ? params.legalMoves.join(', ') : '(none)'}`,
    '',
    'MANDATORY OUTPUT FORMAT (VALID JSON ONLY, NO TEXT OUTSIDE JSON):',
    '{"action":"none","moves":[],"reply":"Your answer to the user"}',
    '- "action": set "reset" if the user requests resetting the board or demoing an opening from the start, "undo" to revert the last move, otherwise "none".',
    '- "moves": array of SAN strings (e.g. ["c6"] or ["e4","c6","d4","d5"]) ONLY if the user asks you to move pieces, play, or demonstrate moves on the board. If they only ask a question, return [].',
    '- "reply": concise coaching explanation, strategic note, or conversational reply strictly in the target language specified above.',
  ].join('\n');
}

export function parseBotJson(rawText: string): BotParsedResponse {
  const cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;

  const tryDecode = (jsonStr: string): BotParsedResponse | null => {
    try {
      const parsed = JSON.parse(jsonStr);
      const rawAction = typeof parsed.action === 'string' ? parsed.action.toLowerCase() : 'none';
      const action: 'none' | 'reset' | 'undo' =
        rawAction === 'reset' || rawAction === 'undo' ? rawAction : 'none';
      return {
        action,
        moves: Array.isArray(parsed.moves)
          ? parsed.moves.map(String).map((m: string) => m.replace(/^\d+\.+\s*/, '').trim()).filter(Boolean)
          : [],
        reply: typeof parsed.reply === 'string' ? parsed.reply : rawText,
      };
    } catch {
      return null;
    }
  };

  const direct = tryDecode(candidate);
  if (direct) return direct;

  const braceMatch = candidate.match(/\{[\s\S]*\}/);
  if (braceMatch) {
    const nested = tryDecode(braceMatch[0]);
    if (nested) return nested;
  }

  return { action: 'none', moves: [], reply: rawText };
}

export async function callProviderApi(params: {
  provider: ApiProvider;
  model: string;
  apiKey: string;
  customUrl: string;
  systemPrompt: string;
  messages: ApiTurnMessage[];
  signal?: AbortSignal;
}): Promise<string> {
  const { provider, model, apiKey, customUrl, systemPrompt, messages, signal } = params;

  if (provider === 'openai' || provider === 'custom') {
    const url =
      provider === 'openai'
        ? 'https://api.openai.com/v1/chat/completions'
        : customUrl.trim();
    if (!url) throw new Error('URL endpoint OpenAI-Compatible belum diisi.');

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(url, {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
        temperature: 0.4,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `HTTP ${res.status} dari API`);
    }
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error('Respons API kosong atau format tidak dikenali.');
    return content;
  }

  if (provider === 'gemini') {
    const res = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model,
        systemPrompt,
        messages,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status} dari server Gemini API`);
    }
    const text = typeof data?.text === 'string' ? data.text.trim() : '';
    if (!text) throw new Error('Gemini tidak mengembalikan teks jawaban.');
    return text;
  }

  if (provider === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      signal,
      body: JSON.stringify({
        model,
        max_tokens: 800,
        system: systemPrompt,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `HTTP ${res.status} dari Claude API`);
    }
    const blocks: Array<{ type?: string; text?: string }> = data?.content || [];
    const text = blocks
      .filter((b) => b.type === 'text')
      .map((b) => b.text || '')
      .join('\n')
      .trim();
    if (!text) throw new Error('Claude tidak mengembalikan teks jawaban.');
    return text;
  }

  throw new Error('Penyedia API tidak dikenal.');
}
