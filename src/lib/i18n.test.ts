import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LANGUAGE,
  formatText,
  isValidLanguage,
  LANGUAGES,
  TRANSLATIONS,
  type LanguageCode,
} from './i18n';

test('all 6 required languages exist and share identical non-empty keys', () => {
  const expectedCodes: LanguageCode[] = ['id', 'en', 'es', 'ru', 'ja', 'zh'];
  assert.deepEqual(
    LANGUAGES.map((l) => l.code),
    expectedCodes
  );
  assert.equal(DEFAULT_LANGUAGE, 'id');

  const baseKeys = Object.keys(TRANSLATIONS.id).sort();
  for (const code of expectedCodes) {
    assert.equal(isValidLanguage(code), true);
    const dict = TRANSLATIONS[code];
    assert.deepEqual(Object.keys(dict).sort(), baseKeys, `Key mismatch in language: ${code}`);
    for (const key of baseKeys) {
      const value = dict[key as keyof typeof dict];
      assert.equal(typeof value, 'string', `Expected string for ${code}.${key}`);
      assert.ok(value.trim().length > 0, `Empty translation for ${code}.${key}`);
    }
  }
});

test('formatText substitutes placeholders safely', () => {
  assert.equal(formatText('Hello, {name}. ({count})', { name: 'Denia', count: 6 }), 'Hello, Denia. (6)');
  assert.equal(formatText('No change {missing}'), 'No change {missing}');
});

test('isValidLanguage rejects unsupported values', () => {
  assert.equal(isValidLanguage('fr'), false);
  assert.equal(isValidLanguage(''), false);
  assert.equal(isValidLanguage(null), false);
});
