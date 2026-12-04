export const PREFERRED_LANGUAGES = ['en', 'es', 'ru'] as const;

export type PreferredLanguage = (typeof PREFERRED_LANGUAGES)[number];

export const DEFAULT_PREFERRED_LANGUAGE: PreferredLanguage = 'en';

export const normalizePreferredLanguage = (
  value?: string | null
): PreferredLanguage =>
  PREFERRED_LANGUAGES.includes(value as PreferredLanguage)
    ? (value as PreferredLanguage)
    : DEFAULT_PREFERRED_LANGUAGE;

export const LANGUAGE_INTL_LOCALES: Record<PreferredLanguage, string> = {
  en: 'en-US',
  es: 'es',
  ru: 'ru-RU'
};

export const getIntlLocale = (language: PreferredLanguage): string =>
  LANGUAGE_INTL_LOCALES[language];

export const GUEST_LANGUAGE_STORAGE_KEY = 'rivergrand-guest-language';

export const getGuestPreferredLanguage = (): PreferredLanguage =>
  normalizePreferredLanguage(
    typeof window !== 'undefined'
      ? localStorage.getItem(GUEST_LANGUAGE_STORAGE_KEY)
      : null
  );

export const setGuestPreferredLanguage = (language: PreferredLanguage) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(GUEST_LANGUAGE_STORAGE_KEY, language);
  }
};

export const LANGUAGE_NATIVE_LABELS: Record<PreferredLanguage, string> = {
  en: 'English',
  es: 'Español',
  ru: 'Русский'
};

export const getLanguageNativeLabel = (language: PreferredLanguage): string =>
  LANGUAGE_NATIVE_LABELS[language];

export const LANGUAGE_TRANSLATION_KEYS: Record<PreferredLanguage, string> = {
  en: 'language.english',
  es: 'language.spanish',
  ru: 'language.russian'
};

export const LANGUAGE_SHORT_TRANSLATION_KEYS: Record<
  PreferredLanguage,
  string
> = {
  en: 'language.englishShort',
  es: 'language.spanishShort',
  ru: 'language.russianShort'
};
