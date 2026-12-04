import { afterAll, describe, expect, it } from 'vitest';

import i18n from '@/i18n';
import enCommon from '@/locales/en/common.json';
import esCommon from '@/locales/es/common.json';
import ruCommon from '@/locales/ru/common.json';

const suggestionKeys = (bundle: {
  addressAutocomplete: Record<string, unknown>;
}) => Object.keys(bundle.addressAutocomplete).sort();

afterAll(async () => {
  await i18n.changeLanguage('en');
});

describe('address autocomplete translations', () => {
  it('ships the same suggestion keys in English and Spanish', () => {
    expect(suggestionKeys(esCommon)).toEqual(suggestionKeys(enCommon));
  });

  it.each(['en', 'es', 'ru'])(
    'resolves every suggestion string in %s',
    async (lng) => {
      await i18n.changeLanguage(lng);
      const t = i18n.getFixedT(lng, 'common', 'addressAutocomplete');

      const staticKeys = [
        'suggestionsLabel',
        'typingPlaceholder',
        'searching',
        'noMatches',
        'unavailable'
      ];

      for (const key of staticKeys) {
        const value = t(key);
        expect(typeof value).toBe('string');
        expect(value).not.toBe(key);
        expect(value.trim()).not.toBe('');
      }
    }
  );

  it.each(['en', 'es', 'ru'])(
    'interpolates singular and plural counts in %s',
    async (lng) => {
      await i18n.changeLanguage(lng);
      const t = i18n.getFixedT(lng, 'common', 'addressAutocomplete');

      for (const count of [1, 2, 5, 21]) {
        const minChars = t('minChars', { count });
        const results = t('results', { count });

        for (const value of [minChars, results]) {
          expect(typeof value).toBe('string');
          expect(value).toContain(String(count));
          expect(value).not.toContain('{{count}}');
        }
      }
    }
  );

  it('ships all English suggestion keys in Russian', () => {
    expect(suggestionKeys(ruCommon)).toEqual(
      expect.arrayContaining(suggestionKeys(enCommon))
    );
  });
});
