import { type PropsWithChildren, Suspense, useEffect } from 'react';

import { clearIntentionalLogout } from '@constant/authFlow';
import { AppPageSkeleton } from '@lib/Common/Skeleton/patterns';
import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';

import { currentUser } from '../../redux/ducks/user';
import { getUnAuthenticatedRouteRedirect } from '../utils/unAuthenticatedRouteRedirect';

export const UnAuthenticateRoute: React.FC<PropsWithChildren> = ({
  children
}) => {
  const location = useLocation();
  const { token, id, role } = useSelector(currentUser);
  const isAuthenticated = !!token && !!id;

  useEffect(() => {
    if (!isAuthenticated) {
      // Hard logout redirect may leave this flag if AuthenticateRoute never ran.
      clearIntentionalLogout();
    }
  }, [isAuthenticated]);

  const redirectTo = getUnAuthenticatedRouteRedirect({
    isAuthenticated,
    pathname: location.pathname,
    roleSlug: role?.slug
  });

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Suspense fallback={<AppPageSkeleton />}>{children}</Suspense>;
};

export default UnAuthenticateRoute;
