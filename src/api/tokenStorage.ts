import { secureDB } from '@/db/secureDataBase';

export interface AuthTokens {
  accessToken: string;
}
const TOKEN_KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken'
} as const;

export type StorageType = 'localStorage' | 'sessionStorage';

/**
 * Last ciphertext → plaintext pair decrypted per token kind (#1122).
 *
 * Every API request reads the access token, and each read used to decrypt it
 * again through IndexedDB + WebCrypto. On `/dsp/main` the first offline sync
 * keeps IndexedDB and WebCrypto busy (every visit and client row is
 * re-encrypted), so the token reads in front of `GET /visit/me/active` and
 * `GET /announcements/me` queued behind it: the header pill and Clock In sat
 * on "Loading shift" and the announcements on skeleton tiles. The stored
 * ciphertext is still read on every call, so a rotated or cleared token is
 * never served from this memo.
 */
type TokenKind = 'access' | 'refresh';
type TokenMemo = { cipher: string; plain: string } | null;

const decryptedMemo: Record<TokenKind, TokenMemo> = {
  access: null,
  refresh: null
};

const readMemo = (kind: TokenKind, cipher: string): string | null => {
  const memo = decryptedMemo[kind];
  return memo && memo.cipher === cipher ? memo.plain : null;
};

const writeMemo = (kind: TokenKind, cipher: string, plain: unknown): void => {
  decryptedMemo[kind] =
    typeof plain === 'string' && plain ? { cipher, plain } : null;
};

const forgetMemo = (): void => {
  decryptedMemo.access = null;
  decryptedMemo.refresh = null;
};

/** Test helper: forget the decrypted-token memo. */
export const resetTokenMemoForTests = forgetMemo;

export const tokenStorage = {
  getAccessToken: async (
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _storageType?: StorageType
  ): Promise<string | null> => {
    // Prefer sessionStorage (per-tab) to avoid cross-tab token contamination,
    // fall back to localStorage for new-tab / remember-me scenarios.
    let encryptedToken = sessionStorage.getItem(TOKEN_KEYS.ACCESS_TOKEN);
    if (!encryptedToken) {
      encryptedToken = localStorage.getItem(TOKEN_KEYS.ACCESS_TOKEN);
    }

    if (encryptedToken) {
      const memoized = readMemo('access', encryptedToken);
      if (memoized) return memoized;
      try {
        const decryptedToken = await secureDB.decrypt(encryptedToken);
        writeMemo('access', encryptedToken, decryptedToken);
        return decryptedToken as string;
      } catch (error) {
        console.error('Failed to decrypt token, clearing storage:', error);
        tokenStorage.clearTokens();
        return null;
      }
    }

    return null;
  },

  getRefreshToken: async (
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _storageType?: StorageType
  ): Promise<string | null> => {
    let encryptedToken = sessionStorage.getItem(TOKEN_KEYS.REFRESH_TOKEN);
    if (!encryptedToken) {
      encryptedToken = localStorage.getItem(TOKEN_KEYS.REFRESH_TOKEN);
    }
    if (encryptedToken) {
      const memoized = readMemo('refresh', encryptedToken);
      if (memoized) return memoized;
      try {
        const decryptedToken = await secureDB.decrypt(encryptedToken);
        writeMemo('refresh', encryptedToken, decryptedToken);
        return decryptedToken as string;
      } catch (error) {
        console.error(
          'Failed to decrypt refresh token, clearing storage:',
          error
        );
        tokenStorage.clearTokens();
        return null;
      }
    }
    return null;
  },

  setTokens: async (
    tokens: AuthTokens,
    storageType?: StorageType
  ): Promise<void> => {
    const encryptedToken = await secureDB.encrypt(tokens.accessToken);
    // Always write to sessionStorage so the current tab owns its token
    sessionStorage.setItem(TOKEN_KEYS.ACCESS_TOKEN, encryptedToken);
    if (storageType !== 'sessionStorage') {
      localStorage.setItem(TOKEN_KEYS.ACCESS_TOKEN, encryptedToken);
    }
    writeMemo('access', encryptedToken, tokens.accessToken);
  },

  setRefreshToken: async (
    refreshToken: string,
    storageType?: StorageType
  ): Promise<void> => {
    const encryptedToken = await secureDB.encrypt(refreshToken);
    sessionStorage.setItem(TOKEN_KEYS.REFRESH_TOKEN, encryptedToken);
    if (storageType !== 'sessionStorage') {
      localStorage.setItem(TOKEN_KEYS.REFRESH_TOKEN, encryptedToken);
    }
    writeMemo('refresh', encryptedToken, refreshToken);
  },

  clearTokens: (): void => {
    forgetMemo();
    sessionStorage.removeItem(TOKEN_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(TOKEN_KEYS.ACCESS_TOKEN);
    sessionStorage.removeItem(TOKEN_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(TOKEN_KEYS.REFRESH_TOKEN);
  }
};
