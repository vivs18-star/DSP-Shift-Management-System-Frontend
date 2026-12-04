import { normalizePreferredLanguage } from '@/constants/preferredLanguage';

import { clearUser, setUser, UserState } from '../ducks/user';
import { store } from '../store';

export const dispatchSetUser = (user: Partial<UserState>) => {
  const payload =
    user.preferredLanguage !== undefined
      ? {
          ...user,
          preferredLanguage: normalizePreferredLanguage(user.preferredLanguage)
        }
      : user;

  store.dispatch(setUser(payload));
};

export const dispatchClearUser = (data?: {
  isRedirect?: boolean;
  isForceClear?: boolean;
}) => {
  store.dispatch(
    clearUser({
      isRedirect: data?.isRedirect || false,
      isForceClear: data?.isForceClear || import.meta.env.DEV
    })
  );
};
