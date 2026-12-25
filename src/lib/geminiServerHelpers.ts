export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface ValidatedGeminiChatRequest {
  model: string;
  systemPrompt: string;
  messages: ChatTurnInput[];
}

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
  'lyria-realtime-exp',
]);

const SAFE_GEMINI_MODEL_RE = /^gemini-[a-z0-9][a-z0-9.-]{1,63}$/i;

export function validateGeminiChatRequest(
  body: unknown
): { ok: true; value: ValidatedGeminiChatRequest } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Payload permintaan tidak valid.' };
  }

  const record = body as Record<string, unknown>;
  const rawModel = typeof record.model === 'string' ? record.model.trim() : '';
  const model = rawModel || DEFAULT_GEMINI_MODEL;

  if (!SAFE_GEMINI_MODEL_RE.test(model) || DEPRECATED_MODELS.has(model.toLowerCase())) {
    return {
      ok: false,
      error: `Model "${model}" tidak didukung. Gunakan model seperti ${DEFAULT_GEMINI_MODEL} atau gemini-helium.`,
    };
  }

  const rawSystem = typeof record.systemPrompt === 'string' ? record.systemPrompt : '';
  if (rawSystem.length > 16000) {
    return { ok: false, error: 'System prompt melebihi batas ukuran.' };
  }

  if (!Array.isArray(record.messages) || record.messages.length === 0) {
    return { ok: false, error: 'Daftar pesan tidak boleh kosong.' };
  }

  if (record.messages.length > 24) {
    return { ok: false, error: 'Riwayat percakapan terlalu panjang (maksimal 24 pesan).' };
  }

  const messages: ChatTurnInput[] = [];
  for (const item of record.messages) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Format pesan tidak valid.' };
    }
    const msg = item as Record<string, unknown>;
    const role = msg.role === 'assistant' ? 'assistant' : msg.role === 'user' ? 'user' : null;
    const content = typeof msg.content === 'string' ? msg.content.trim() : '';
    if (!role || !content) {
      return { ok: false, error: 'Setiap pesan harus memiliki role valid dan isi teks.' };
    }
    if (content.length > 8000) {
      return { ok: false, error: 'Salah satu pesan terlalu panjang (maksimal 8000 karakter).' };
    }
    messages.push({ role, content });
  }

  return {
    ok: true,
    value: {
      model,
      systemPrompt: rawSystem.trim(),
      messages,
    },
  };
}

export function buildInteractionInput(messages: ChatTurnInput[]) {
  if (messages.length === 1 && messages[0].role === 'user') {
    return messages[0].content;
  }
  return messages.map((m) =>
    m.role === 'assistant'
      ? { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content }] }
      : { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content }] }
  );
}

export function mapGeminiError(err: unknown): { status: number; message: string } {
  const errObj = err as { status?: number; message?: string; code?: number } | null;
  const rawStatus =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.code === 'number'
        ? errObj.code
        : 502;
  const rawMsg = err instanceof Error ? err.message : String(err ?? 'Terjadi kesalahan pada Gemini API.');

  if (
    rawStatus === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)
  ) {
    return {
      status: rawStatus === 403 ? 403 : 400,
      message:
        'API key Gemini di server tidak valid atau belum memiliki izin. Periksa pengaturan di panel Settings > Secrets.',
    };
  }

  if (rawStatus === 429 || /RESOURCE_EXHAUSTED/i.test(rawMsg)) {
    return {
      status: 429,
      message:
        'Kuota Gemini API sedang penuh (429). Coba lagi sebentar atau periksa API key di panel Settings > Secrets.',
    };
  }

  if (rawStatus === 404 || /NOT_FOUND|no longer available/i.test(rawMsg)) {
    return {
      status: 404,
      message: `Model Gemini tidak ditemukan atau sudah tidak tersedia. Gunakan ${DEFAULT_GEMINI_MODEL}, gemini-helium, atau gemini-4-hydrogen.`,
    };
  }

  if (rawStatus === 503 || /UNAVAILABLE|high demand/i.test(rawMsg)) {
    return {
      status: 503,
      message: `Model Gemini sedang padat sementara waktu. Coba lagi sebentar atau pilih ${DEFAULT_GEMINI_MODEL} / gemini-helium.`,
    };
  }

  if (rawStatus >= 400 && rawStatus < 500) {
    return { status: rawStatus, message: rawMsg };
  }

  return { status: 502, message: rawMsg || 'Gagal menghubungi server Gemini API.' };
}
