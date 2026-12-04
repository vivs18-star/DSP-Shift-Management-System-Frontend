import { queryClient } from '@api/QueryProvider';
import {
  isGuestAppPath,
  LEGACY_ADMIN_LOGIN_PATH,
  LOGIN_PATH
} from '@api/sessionLoginPath';
import { tokenStorage } from '@api/tokenStorage';
import { clearCachedMyAnnouncements } from '@api/utils/myAnnouncementsCache';
import { setPostLoginRedirect } from '@constant/authFlow';
import { dispatchClearUser } from '@redux/dispatch/user.dispatch';

let redirecting = false;

/** True once forced logout has started — suppress auth-error toasts for in-flight queries. */
export function isSessionInvalidating(): boolean {
  return redirecting;
}

function clearLocalSession(): void {
  tokenStorage.clearTokens();
  queryClient.clear();
  clearCachedMyAnnouncements();
  localStorage.removeItem('_active_user_id');
  dispatchClearUser({ isForceClear: true });
}

/**
 * Clears tokens, React Query cache, and Redux user, then hard-redirects to login.
 * Used when refresh fails or the session is definitively invalid.
 * Guarded so concurrent 401s don't trigger multiple full-page reloads.
 *
 * Guest surfaces (shared medication link, set-password, public training) must not
 * be yanked to /login — clear the dead session and leave the user on the page.
 */
export function sessionInvalidatedRedirectToLogin(): void {
  if (redirecting) return;

  const returnPath = `${window.location.pathname}${window.location.search}`;
  const pathname = window.location.pathname;

  if (isGuestAppPath(pathname)) {
    clearLocalSession();
    return;
  }

  redirecting = true;

  if (
    returnPath &&
    returnPath !== LOGIN_PATH &&
    returnPath !== LEGACY_ADMIN_LOGIN_PATH
  ) {
    setPostLoginRedirect(returnPath);
  }

  clearLocalSession();
  window.location.href = LOGIN_PATH;
}
