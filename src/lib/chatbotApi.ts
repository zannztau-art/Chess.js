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

export const MODEL_PRESETS = [
  'gpt-5-mini',
  'gpt-4.1-mini',
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-2.5-pro',
  'claude-haiku-4-5',
  'claude-sonnet-4-5',
  'llama-3.3-70b-versatile',
  'deepseek-chat',
];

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
}): string {
  return [
    'Kamu adalah asisten pelatih dan lawan catur interaktif di aplikasi Klub Catur Klasik.',
    'Gunakan Bahasa Indonesia yang jelas, ramah, ringkas, dan JANGAN gunakan karakter em dash.',
    '',
    'KONDISI PAPAN SAAT INI:',
    `- Giliran melangkah: ${params.turnName}`,
    `- Status permainan: ${params.statusDesc}`,
    `- Posisi FEN: ${params.fen}`,
    `- Riwayat PGN: ${params.pgn || '(belum ada langkah)'}`,
    `- Daftar langkah LEGAL saat ini (SAN): ${params.legalMoves.length ? params.legalMoves.join(', ') : '(tidak ada)'}`,
    '',
    'ATURAN OUTPUT WAJIB (FORMAT JSON VALID SAJA, TANPA TEKS DI LUAR JSON):',
    '{"action":"none","moves":[],"reply":"Jawaban kamu untuk pengguna"}',
    '- "action": isi "reset" jika pengguna meminta mengulang/mereset papan atau mendemokan pembukaan dari awal, "undo" untuk membatalkan langkah terakhir, atau "none".',
    '- "moves": array string notasi SAN (misal ["c6"] atau ["e4","c6","d4","d5"]) HANYA jika pengguna meminta kamu menjalankan bidak, bermain, atau mendemokan langkah di papan. Jika pengguna hanya bertanya, isi [].',
    '- "reply": penjelasan singkat, komentar strategi, atau jawaban percakapan untuk pengguna.',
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
