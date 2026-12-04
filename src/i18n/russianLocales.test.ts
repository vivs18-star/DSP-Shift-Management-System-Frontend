import { describe, expect, it } from 'vitest';

import i18n from '@/i18n';

const flattenLocale = (
  value: unknown,
  prefix = '',
  output: Record<string, unknown> = {}
): Record<string, unknown> => {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(
      value as Record<string, unknown>
    )) {
      flattenLocale(child, prefix ? `${prefix}.${key}` : key, output);
    }
    return output;
  }

  output[prefix] = value;
  return output;
};

const placeholders = (value: unknown): string[] =>
  typeof value === 'string'
    ? [...value.matchAll(/\{\{\s*([^},\s]+)[^}]*\}\}/g)]
        .map((match) => match[1])
        .sort()
    : [];

const pluralSuffixes = ['_zero', '_one', '_two', '_few', '_many', '_other'];

const pluralBaseKey = (key: string): string => {
  for (const suffix of pluralSuffixes) {
    if (key.endsWith(suffix)) return key.slice(0, -suffix.length);
  }
  return key;
};

const matchingRussianKeys = (
  russian: Record<string, unknown>,
  englishKey: string
): string[] => {
  const baseKey = pluralBaseKey(englishKey);
  const directKey = Object.prototype.hasOwnProperty.call(russian, englishKey)
    ? [englishKey]
    : [];
  const bareKey = Object.prototype.hasOwnProperty.call(russian, baseKey)
    ? [baseKey]
    : [];
  const pluralKeys = pluralSuffixes
    .map((suffix) => `${baseKey}${suffix}`)
    .filter((key) => Object.prototype.hasOwnProperty.call(russian, key));

  return [...new Set([...directKey, ...bareKey, ...pluralKeys])];
};

describe('Russian locale catalogs', () => {
  const namespaces = i18n.options.ns as string[];

  it.each(namespaces)('%s contains every English key', (namespace) => {
    const english = flattenLocale(i18n.getResourceBundle('en', namespace));
    const russian = flattenLocale(i18n.getResourceBundle('ru', namespace));

    for (const [key, englishValue] of Object.entries(english)) {
      const russianKeys = matchingRussianKeys(russian, key);
      expect(russianKeys.length, `${namespace}:${key}`).toBeGreaterThan(0);

      const baseKey = pluralBaseKey(key);

      for (const russianKey of russianKeys) {
        if (baseKey !== key) {
          // Plural forms may legitimately differ in placeholders (e.g. English
          // "_one": "Every day" vs Russian "_one", which also covers 21, 31…,
          // needing {{count}}). Require Russian placeholders to come from the
          // union of the English plural forms instead of matching exactly.
          const allowed = new Set(
            [baseKey, ...pluralSuffixes.map((suffix) => `${baseKey}${suffix}`)]
              .filter((englishKey) =>
                Object.prototype.hasOwnProperty.call(english, englishKey)
              )
              .flatMap((englishKey) => placeholders(english[englishKey]))
          );
          expect(
            placeholders(russian[russianKey]).filter(
              (name) => !allowed.has(name)
            ),
            `${namespace}:${russianKey}`
          ).toEqual([]);
        } else {
          expect(
            placeholders(russian[russianKey]),
            `${namespace}:${russianKey}`
          ).toEqual(placeholders(englishValue));
        }
        if (
          typeof russian[russianKey] === 'string' &&
          typeof englishValue === 'string' &&
          englishValue.trim() !== ''
        ) {
          expect(
            russian[russianKey].trim(),
            `${namespace}:${russianKey}`
          ).not.toBe('');
        }
      }
    }
  });

  it('resolves Russian common copy without changing shared language state', () => {
    const t = i18n.getFixedT('ru', 'common');

    expect(t('language.selectLanguage')).toBe('Выберите язык');
    expect(t('buttons.save')).toBe('Сохранить');
  });
});
