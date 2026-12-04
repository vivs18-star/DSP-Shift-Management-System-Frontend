import { describe, expect, it } from 'vitest';

import { speechLanguageFromPreferred } from './cloudSpeechLanguage';

describe('speechLanguageFromPreferred', () => {
  it.each([
    ['en', 'en-US'],
    ['es', 'es-US'],
    ['ru', 'ru-RU']
  ] as const)('maps %s to %s', (language, expected) => {
    expect(speechLanguageFromPreferred(language)).toBe(expected);
  });
});
