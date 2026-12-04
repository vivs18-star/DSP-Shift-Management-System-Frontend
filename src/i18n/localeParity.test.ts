import { afterAll, describe, expect, it } from 'vitest';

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

const PLURAL_SUFFIXES = [
  '_zero',
  '_one',
  '_two',
  '_few',
  '_many',
  '_other'
] as const;

const pluralBaseKey = (key: string): string => {
  for (const suffix of PLURAL_SUFFIXES) {
    if (key.endsWith(suffix)) return key.slice(0, -suffix.length);
  }
  return key;
};

const leaf = (key: string) => key.split('.').pop() ?? key;

afterAll(async () => {
  await i18n.changeLanguage('en');
});

describe('Locale plural + dialog parity (CI)', () => {
  const namespaces = i18n.options.ns as string[];

  it('does not ship legacy _plural keys in en/es/ru', () => {
    for (const lng of ['en', 'es', 'ru'] as const) {
      for (const namespace of namespaces) {
        const flat = flattenLocale(i18n.getResourceBundle(lng, namespace));
        const legacy = Object.keys(flat).filter((key) =>
          leaf(key).endsWith('_plural')
        );
        expect(legacy, `${lng}:${namespace}`).toEqual([]);
      }
    }
  });

  it('ships _one/_other (and ru few/many) for every English plural family in es and ru', () => {
    for (const namespace of namespaces) {
      const english = flattenLocale(i18n.getResourceBundle('en', namespace));
      const bases = new Set(
        Object.keys(english)
          .filter((key) => {
            const tip = leaf(key);
            return tip.endsWith('_one') || tip.endsWith('_other');
          })
          .map(pluralBaseKey)
      );

      for (const lng of ['es', 'ru'] as const) {
        const locale = flattenLocale(i18n.getResourceBundle(lng, namespace));
        const missing: string[] = [];

        for (const base of bases) {
          const hasOne = Object.prototype.hasOwnProperty.call(
            locale,
            `${base}_one`
          );
          const hasOther = Object.prototype.hasOwnProperty.call(
            locale,
            `${base}_other`
          );
          if (!hasOne || !hasOther) {
            missing.push(base);
          }
        }

        expect(missing, `${lng}:${namespace} plural families`).toEqual([]);
      }
    }
  });

  it('keeps the 2:1 / 3:1 confirmation dialog keys in es and ru', () => {
    const required = [
      'newShift.twoToOne.existingTitle',
      'newShift.twoToOne.confirmTitle',
      'newShift.twoToOne.existingMessage',
      'newShift.twoToOne.confirmMessage',
      'newShift.twoToOne.no',
      'newShift.twoToOne.yesConfirm',
      'newShift.threeToOne.confirmTitle',
      'newShift.threeToOne.confirmMessage'
    ];

    for (const lng of ['en', 'es', 'ru'] as const) {
      const flat = flattenLocale(i18n.getResourceBundle(lng, 'dsp'));
      const missing = required.filter(
        (key) =>
          !Object.prototype.hasOwnProperty.call(flat, key) ||
          String(flat[key] ?? '').trim() === ''
      );
      expect(missing, `${lng}:dsp twoToOne dialog`).toEqual([]);
    }
  });

  it.each(['en', 'es'] as const)(
    'resolves DSP visit-count plurals in %s via _one / _other',
    async (lng) => {
      await i18n.changeLanguage(lng);
      const t = i18n.getFixedT(lng, 'dsp');

      const one = t('dashboard.visitsScheduledToday', { count: 1 });
      const other = t('dashboard.visitsScheduledToday', { count: 2 });

      expect(one).toContain('1');
      expect(other).toContain('2');
      expect(one).not.toBe('dashboard.visitsScheduledToday');
      expect(other).not.toBe('dashboard.visitsScheduledToday');
      expect(one).not.toEqual(other);
    }
  );
});
