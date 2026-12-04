import { secureDB } from '@/db/secureDataBase';

/**
 * Developer Portal tokens are kept apart from the DSP/Admin tokens
 * (`tokenStorage`): the two sessions cannot be swapped, and signing out of one
 * must not end the other. Portal tokens have no refresh token (P1), so the
 * expiry is stored alongside and an expired token is dropped on read.
 */
const STORAGE_KEY = 'devPortalAccessToken';

type StoredPortalToken = {
  token: string;
  expiresAt: number;
};

export const developerPortalTokenStorage = {
  getAccessToken: async (): Promise<string | null> => {
    const encrypted = localStorage.getItem(STORAGE_KEY);
    if (!encrypted) return null;

    try {
      const stored = await secureDB.decrypt<StoredPortalToken>(encrypted);
      if (
        !stored ||
        typeof stored.token !== 'string' ||
        !stored.token ||
        typeof stored.expiresAt !== 'number' ||
        stored.expiresAt <= Date.now()
      ) {
        developerPortalTokenStorage.clear();
        return null;
      }
      return stored.token;
    } catch (error) {
      console.error('Failed to decrypt developer portal token:', error);
      developerPortalTokenStorage.clear();
      return null;
    }
  },

  setAccessToken: async (
    token: string,
    expiresInSeconds: number
  ): Promise<void> => {
    const ttl =
      Number.isFinite(expiresInSeconds) && expiresInSeconds > 0
        ? expiresInSeconds
        : 8 * 60 * 60;
    const payload: StoredPortalToken = {
      token,
      expiresAt: Date.now() + ttl * 1000
    };
    const encrypted = await secureDB.encrypt(payload);
    localStorage.setItem(STORAGE_KEY, encrypted);
  },

  /** Cheap synchronous check used by route guards before calling the API. */
  hasToken: (): boolean => !!localStorage.getItem(STORAGE_KEY),

  clear: (): void => {
    localStorage.removeItem(STORAGE_KEY);
  }
};
