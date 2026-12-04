import { describe, expect, it } from 'vitest';

import { getIntlLocale, normalizePreferredLanguage } from './preferredLanguage';

describe('preferredLanguage helpers', () => {
  it('recognizes Russian preferences and locale', () => {
    expect(normalizePreferredLanguage('ru')).toBe('ru');
    expect(getIntlLocale('ru')).toBe('ru-RU');
  });

  it('falls back to English for unsupported preferences', () => {
    expect(normalizePreferredLanguage('de')).toBe('en');
  });
});
