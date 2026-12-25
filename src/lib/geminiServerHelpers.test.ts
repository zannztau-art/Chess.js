import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInteractionInput,
  DEFAULT_GEMINI_MODEL,
  mapGeminiError,
  validateGeminiChatRequest,
} from './geminiServerHelpers';

test('validateGeminiChatRequest applies default model and accepts valid multi-turn input', () => {
  const res = validateGeminiChatRequest({
    systemPrompt: 'Kamu adalah pelatih catur.',
    messages: [
      { role: 'user', content: 'Jalan e4' },
      { role: 'assistant', content: 'Baik, saya balas c6.' },
      { role: 'user', content: 'Jelaskan idenya' },
    ],
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.model, DEFAULT_GEMINI_MODEL);
    assert.equal(res.value.messages.length, 3);
  }
});

test('validateGeminiChatRequest rejects deprecated models and empty messages', () => {
  const deprecated = validateGeminiChatRequest({
    model: 'gemini-1.5-flash',
    messages: [{ role: 'user', content: 'Halo' }],
  });
  assert.equal(deprecated.ok, false);

  const empty = validateGeminiChatRequest({
    model: 'gemini-3.5-flash-lite',
    messages: [],
  });
  assert.equal(empty.ok, false);

  const badModel = validateGeminiChatRequest({
    model: 'openai/gpt-4',
    messages: [{ role: 'user', content: 'Halo' }],
  });
  assert.equal(badModel.ok, false);
});

test('buildInteractionInput formats single-turn and multi-turn payloads properly', () => {
  assert.equal(buildInteractionInput([{ role: 'user', content: 'Halo' }]), 'Halo');

  const multi = buildInteractionInput([
    { role: 'user', content: 'e4' },
    { role: 'assistant', content: 'c6' },
  ]);
  assert.ok(Array.isArray(multi));
  assert.deepEqual(multi, [
    { type: 'user_input', content: [{ type: 'text', text: 'e4' }] },
    { type: 'model_output', content: [{ type: 'text', text: 'c6' }] },
  ]);
});

test('mapGeminiError returns clear statuses and guidance for key, quota, and 404 errors', () => {
  const invalidKey = mapGeminiError({ status: 403, message: 'PERMISSION_DENIED' });
  assert.equal(invalidKey.status, 403);
  assert.match(invalidKey.message, /Settings > Secrets/);

  const quota = mapGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' });
  assert.equal(quota.status, 429);
  assert.match(quota.message, /Settings > Secrets/);

  const notFound = mapGeminiError({ status: 404, message: 'Model not found' });
  assert.equal(notFound.status, 404);
  assert.match(notFound.message, /gemini-3\.5-flash-lite/);
});
