import { useEffect } from 'react';

import { getDefaultRouteByRole } from '@config/defaultRoutes';
import {
  getDefaultRouteForUser,
  isRouteAccessibleForUser
} from '@config/routeAccess';
import { ROUTES } from '@constant/routesPath';
import { currentUser } from '@redux/ducks/user';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

export const useRoleBasedRouting = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector(currentUser);

  const userRole = user?.role?.slug?.toUpperCase();
  const isAuthenticated = !!user.token && !!user.id;

  // Redirect to role-appropriate default route if user is on a generic route
  useEffect(() => {
    if (isAuthenticated) {
      const currentPath = location.pathname;
      const defaultRoute = getDefaultRouteByRole(userRole as string);

      // If user is on root path or login path, redirect to their default route
      if (currentPath === '/' || currentPath === ROUTES.LOGIN.path) {
        navigate(defaultRoute, { replace: true });
      }
    }
  }, [isAuthenticated, userRole, location.pathname, navigate, user]);

  return {
    userRole,
    isAuthenticated,
    isRouteAccessible: (path: string) =>
      isRouteAccessibleForUser(path, userRole, user.permissions),
    getDefaultRoute: () => getDefaultRouteByRole(userRole as string),
    getSmartDefaultRoute: () =>
      getDefaultRouteForUser(userRole, user.permissions)
  };
};
