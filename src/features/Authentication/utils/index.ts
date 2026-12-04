import { clearAiAnalyticsSession } from '@api/aiAnalytics';
import { queryClient } from '@api/QueryProvider';
import { helpChatRepository } from '@api/repositories/helpChat';
import { LOGIN_PATH } from '@api/sessionLoginPath';
import { tokenStorage } from '@api/tokenStorage';
import { clearCachedMyAnnouncements } from '@api/utils/myAnnouncementsCache';
import { markIntentionalLogout } from '@constant/authFlow';
import { isAwaitingSync } from '@helper/visitSyncOutcome';
import { dispatchClearUser } from '@redux/dispatch/user.dispatch';

import { getUnsyncedForms } from '@/db';
import { secureDB } from '@/db/secureDataBase';
import { logoutGuard } from '@/features/Authentication/logoutGuard';

/** Clears auth tokens and Redux user without wiping offline IndexedDB data. */
export const clearAuthSession = () => {
  tokenStorage.clearTokens();
  dispatchClearUser({ isForceClear: true });
  queryClient.clear();
  clearCachedMyAnnouncements();
  localStorage.removeItem('_active_user_id');
};

/**
 * Ends the session and leaves the protected URL so AuthenticateRoute cannot
 * re-record it as a post-login redirect for the next user in this tab.
 *
 * Destroys offline data unconditionally. Call it only once the caller knows
 * nothing is left to sync, or the caregiver has chosen to discard it.
 */
export const finalizeLogout = async () => {
  try {
    if (navigator.onLine) {
      await Promise.allSettled([
        helpChatRepository.endSession(),
        clearAiAnalyticsSession()
      ]);
    }
  } catch (error) {
    console.error('[HelpChat] Failed to end session during logout', error);
  }

  clearAuthSession();
  sessionStorage.clear();
  // Written after clear so it survives; AuthenticateRoute skips redirect recording.
  markIntentionalLogout();
  await secureDB.clearDatabase();
  window.location.assign(LOGIN_PATH);
};

/**
 * Logging out used to clear IndexedDB outright, so a caregiver with shifts
 * still queued offline lost them with no warning. Pending work now raises a
 * dialog instead; with nothing pending this is the previous behaviour plus one
 * IndexedDB read.
 */
export const handleLogout = async () => {
  let pendingCount = 0;
  let rejectedCount = 0;
  try {
    const unsynced = await getUnsyncedForms();
    pendingCount = unsynced.filter(isAwaitingSync).length;
    // Rejected rows are not retried, but logout still deletes them.
    rejectedCount = unsynced.filter((item) => item.syncRejection).length;
  } catch (error) {
    // A guard that cannot read the queue must not strand the user on a
    // protected page; logging out is the safer failure.
    console.error('[Logout] Failed to check for unsynced shifts', error);
  }

  if (pendingCount > 0 || rejectedCount > 0) {
    logoutGuard.open(pendingCount, rejectedCount);
    return;
  }

  await finalizeLogout();
};
