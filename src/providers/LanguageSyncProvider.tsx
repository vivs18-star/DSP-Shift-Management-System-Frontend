import { PropsWithChildren, useEffect } from 'react';

import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';

import {
  getGuestPreferredLanguage,
  normalizePreferredLanguage
} from '@/constants/preferredLanguage';
import i18n from '@/i18n';

export function LanguageSyncProvider({ children }: PropsWithChildren) {
  const authUser = useAppSelector(currentUser);
  const preferredLanguage = authUser.preferredLanguage;
  const isAuthenticated = Boolean(authUser.id);

  useEffect(() => {
    const language = normalizePreferredLanguage(preferredLanguage);

    if (i18n.language !== language) {
      void i18n.changeLanguage(language);
    }

    document.documentElement.lang = language;
  }, [preferredLanguage, isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      return;
    }

    const language = getGuestPreferredLanguage();

    if (i18n.language !== language) {
      void i18n.changeLanguage(language);
    }
    document.documentElement.lang = language;
  }, [isAuthenticated]);

  return children;
}
