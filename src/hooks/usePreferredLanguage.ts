import { queryClient } from '@api/QueryProvider';
import { useUpdateMyLanguagePreference } from '@api/user';
import { resyncNotificationsForLanguageChange } from '@api/utils/syncNotifications';
import { ACTION_ITEM_KEY_NAME } from '@features/admin/ActionCenter/api/query-keys';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';

import {
  getGuestPreferredLanguage,
  normalizePreferredLanguage,
  setGuestPreferredLanguage,
  type PreferredLanguage
} from '@/constants/preferredLanguage';
import { showToast } from '@/helper';
import i18n from '@/i18n';

export const usePreferredLanguage = () => {
  const authUser = useAppSelector(currentUser);
  const isAuthenticated = Boolean(authUser.id);
  const preferredLanguage = isAuthenticated
    ? normalizePreferredLanguage(authUser.preferredLanguage)
    : getGuestPreferredLanguage();
  const {
    mutateAsync: updateLanguagePreference,
    isPending: isUpdatingLanguage
  } = useUpdateMyLanguagePreference();

  const setPreferredLanguage = async (language: PreferredLanguage) => {
    if (language === preferredLanguage || isUpdatingLanguage) {
      return;
    }

    if (!isAuthenticated) {
      setGuestPreferredLanguage(language);
      void i18n.changeLanguage(language);
      document.documentElement.lang = language;
      return;
    }

    const previousLanguage = preferredLanguage;

    dispatchSetUser({ preferredLanguage: language });

    try {
      await updateLanguagePreference({ preferredLanguage: language });
      void i18n.changeLanguage(language);
      document.documentElement.lang = language;
      void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      void queryClient.invalidateQueries({
        queryKey: [ACTION_ITEM_KEY_NAME.LIST]
      });
      await resyncNotificationsForLanguageChange();
      showToast(i18n.t('language.saved', { ns: 'profile' }), 'SUCCESS');
    } catch {
      dispatchSetUser({ preferredLanguage: previousLanguage });
      throw new Error('Failed to update language preference');
    }
  };

  return {
    preferredLanguage,
    setPreferredLanguage,
    isUpdatingLanguage
  };
};
