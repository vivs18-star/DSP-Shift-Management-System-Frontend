import { tokenStorage } from '@api/tokenStorage';
import { getUserPatchFromToken } from '@api/utils/sessionUserFromToken';
import {
  sessionRoleFromAccessToken,
  sessionUserIdFromAccessToken
} from '@api/utils/sessionUserProfile';
import { clearAuthSession } from '@features/Authentication/utils';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { store } from '@redux/store';

import { socketTokenBus } from '@/socket/socketTokenBus';

/**
 * A persisted profile can lose its role (cleared storage, stale tab, tokens
 * restored without the user blob). The access token still carries the role
 * slug, so put it back before the route guard checks access; otherwise a DSP
 * is sent to /no-access instead of /dsp/main. `GET /user/me` later replaces
 * it with the full profile.
 */
function restoreRoleFromAccessToken(accessToken: string): void {
  const { user } = store.getState();
  if (user.role?.slug) return;
  const role = sessionRoleFromAccessToken(accessToken);
  if (!role) return;
  const tokenUserId = sessionUserIdFromAccessToken(accessToken);
  // Never graft another account's role onto the persisted user.
  if (user.id && tokenUserId && user.id !== tokenUserId) return;
  dispatchSetUser({
    role,
    ...(!user.id && tokenUserId ? { id: tokenUserId } : {})
  });
}

/**
 * Aligns Redux auth state with encrypted token storage.
 * Handles stale tabs where IndexedDB AES keys rotated but Redux still holds a token,
 * or legacy redux-persist blobs that rehydrated a token storage can no longer decrypt.
 */
export async function reconcileAuthSession(): Promise<string | null> {
  const user = store.getState().user;

  let accessToken: string | null = null;
  try {
    accessToken = await tokenStorage.getAccessToken();
  } catch {
    tokenStorage.clearTokens();
    accessToken = null;
  }

  if (accessToken) {
    restoreRoleFromAccessToken(accessToken);
    // A restored session whose persisted user lost its id/role would be sent to
    // /no-access on every role-gated page; rebuild them from the token's claims.
    // Read the user again so the role restored above (with its label) is kept.
    const identityPatch = getUserPatchFromToken(
      accessToken,
      store.getState().user
    );
    if (identityPatch) {
      dispatchSetUser(identityPatch);
    }

    if (!user.token) {
      let refreshToken: string | null = null;
      try {
        refreshToken = await tokenStorage.getRefreshToken();
      } catch {
        tokenStorage.clearTokens();
        accessToken = null;
      }
      if (accessToken) {
        dispatchSetUser({
          token: accessToken,
          refreshToken: refreshToken ?? undefined
        });
        socketTokenBus.emit(accessToken);
      }
    }
    return accessToken;
  }

  // Encrypted storage unreadable — re-wrap in-memory Redux token with the current AES key
  if (user.token) {
    try {
      await tokenStorage.setTokens(
        { accessToken: user.token },
        'sessionStorage'
      );
      if (user.refreshToken) {
        await tokenStorage.setRefreshToken(user.refreshToken, 'sessionStorage');
      }
      const verified = await tokenStorage.getAccessToken();
      if (verified) {
        restoreRoleFromAccessToken(verified);
        socketTokenBus.emit(verified);
        return verified;
      }
    } catch {
      // fall through to session clear
    }
  }

  if (user.id || user.token) {
    clearAuthSession();
  }

  return null;
}

export async function restoreSessionFromStorage(): Promise<string | null> {
  return reconcileAuthSession();
}
