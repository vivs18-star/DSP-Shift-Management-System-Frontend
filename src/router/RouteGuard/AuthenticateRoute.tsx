import React, {
  PropsWithChildren,
  Suspense,
  useEffect,
  useRef,
  useState
} from 'react';

import { useMyPermissions } from '@api/auth';
import { queryClient } from '@api/QueryProvider';
import { reconcileAuthSession } from '@api/restoreSessionFromStorage';
import { tokenStorage } from '@api/tokenStorage';
import {
  USER_ROLE,
  effectiveAdminPortalRoleSlug,
  isFamilyPortalRole
} from '@api/types/user.dto';
import { useHydrateSessionUser } from '@api/user';
import { needsSessionUserHydration } from '@api/utils/sessionUserProfile';
import { normalizeRoutePath } from '@config/routeAccess';
import {
  consumeIntentionalLogout,
  setPostLoginRedirect
} from '@constant/authFlow';
import { ROUTES } from '@constant/routesPath';
import {
  clearSessionActivity,
  isSessionIdle,
  touchSessionActivity
} from '@constant/sessionIdleGate';
import { useRoleBasedRouting } from '@hooks/useRoleBasedRouting';
import AuthRouteFallback from '@lib/Common/Skeleton/AuthRouteFallback';
import { currentUser } from '@redux/ducks/user';
import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';

const AuthenticateRoute: React.FC<PropsWithChildren> = ({ children }) => {
  const location = useLocation();
  const { isRouteAccessible, getSmartDefaultRoute } = useRoleBasedRouting();
  const user = useSelector(currentUser);
  const currentUserIdRef = useRef(user.id);
  currentUserIdRef.current = user.id;

  const [sessionReady, setSessionReady] = useState(false);
  const [restoredToken, setRestoredToken] = useState<string | null>(null);

  const hasSession = sessionReady && Boolean(restoredToken);

  useEffect(() => {
    let cancelled = false;

    const resolveSession = async () => {
      let accessToken = await reconcileAuthSession();

      if (accessToken && isSessionIdle() && navigator.onLine) {
        clearSessionActivity();
        tokenStorage.clearTokens();
        accessToken = null;
      }

      if (!cancelled) {
        setRestoredToken(accessToken);
        setSessionReady(true);
      }
    };

    void resolveSession();

    return () => {
      cancelled = true;
    };
  }, [user.token, user.id]);

  useEffect(() => {
    touchSessionActivity();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        touchSessionActivity();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === '_active_user_id' && event.newValue) {
        if (event.newValue !== currentUserIdRef.current) {
          tokenStorage.clearTokens();
          queryClient.clear();
          window.location.reload();
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const { isPending: isPermissionsPending } = useMyPermissions(hasSession);

  // A token can outlive the persisted profile (cleared storage, stale tab):
  // reload name and role so the header and role routing are not left blank —
  // without a role every route (`/clients` included) falls to Access Restricted.
  const shouldHydrateUser = hasSession && needsSessionUserHydration(user);
  const { isPending: isUserHydrationPending } =
    useHydrateSessionUser(shouldHydrateUser);

  if (!sessionReady) {
    return <AuthRouteFallback />;
  }

  if (!hasSession) {
    // Intentional logout already chose a login URL; do not treat the page the
    // previous user was on as a deep-link return destination for the next login.
    if (!consumeIntentionalLogout()) {
      setPostLoginRedirect(`${location.pathname}${location.search}`);
    }
    return (
      <Navigate
        to={ROUTES.LOGIN.path}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  if (
    user.mustChangePassword &&
    location.pathname !== ROUTES.CHANGE_PASSWORD_REQUIRED.path
  ) {
    return <Navigate to={ROUTES.CHANGE_PASSWORD_REQUIRED.path} replace />;
  }

  const userRole = user?.role?.slug?.toUpperCase();

  // Without a role every route looks forbidden; wait for the profile instead
  // of bouncing the user to /no-access with a blank header. A failed lookup or
  // a role-less profile falls through as before.
  if (shouldHydrateUser && isUserHydrationPending && !userRole) {
    return <AuthRouteFallback />;
  }

  const isAdminPortalRbac =
    userRole !== USER_ROLE.SUPERADMIN &&
    effectiveAdminPortalRoleSlug(userRole) === USER_ROLE.ADMIN;
  const isFamilyPortalRbac = isFamilyPortalRole(userRole);

  if (
    (isAdminPortalRbac || isFamilyPortalRbac) &&
    isPermissionsPending &&
    user.permissions == null
  ) {
    return <AuthRouteFallback />;
  }

  const accessible = isRouteAccessible(normalizeRoutePath(location.pathname));

  if (!accessible) {
    return <Navigate to={getSmartDefaultRoute()} replace />;
  }

  return <Suspense fallback={<AuthRouteFallback />}>{children}</Suspense>;
};

export default AuthenticateRoute;
