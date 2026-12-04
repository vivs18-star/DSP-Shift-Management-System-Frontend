import { Suspense } from 'react';

import Layout from '@components/Layout';
import { ROUTES } from '@constant/routesPath';
import { OfflineSyncProvider } from '@hooks/useOfflineFormSync';
import { ErrorElement } from '@lib/Common/ErrorBoundary';
import AuthRouteFallback from '@lib/Common/Skeleton/AuthRouteFallback';
import { AppPageSkeleton } from '@lib/Common/Skeleton/patterns';
import {
  type RouteObject,
  RouterProvider,
  createBrowserRouter
} from 'react-router-dom';

import { AppUpdateLayout } from '@/providers/AppUpdateProvider';

import RouteErrorBoundary from './RouteErrorBoundary';
import AuthenticateRoute from './RouteGuard/AuthenticateRoute';
import UnAuthenticateRoute from './RouteGuard/UnAuthenticateRoute';

const authRoutes = Object.keys(ROUTES)
  .filter(
    (key) => ROUTES[key as keyof typeof ROUTES].routeType === 'authenticate'
  )
  .map((key) => {
    const route = ROUTES[key as keyof typeof ROUTES];
    const element = (
      <Suspense fallback={<AuthRouteFallback />}>
        {ROUTES.DEFAULT.path !== route.path ? (
          <RouteErrorBoundary>{route.element}</RouteErrorBoundary>
        ) : (
          route.element
        )}
      </Suspense>
    );

    return {
      path: route.path,
      element: element,
      errorElement: route.errorElement || <ErrorElement />
    };
  });

const unAuthRoutes = Object.keys(ROUTES)
  .filter(
    (key) => ROUTES[key as keyof typeof ROUTES].routeType === 'un-authenticate'
  )
  .map((key) => {
    const route = ROUTES[key as keyof typeof ROUTES];
    return {
      path: route.path,
      element: (
        <UnAuthenticateRoute>
          <Suspense fallback={<AppPageSkeleton />}>{route.element}</Suspense>
        </UnAuthenticateRoute>
      ),
      errorElement: route.errorElement || <ErrorElement />
    };
  });

const publicRoutes = Object.keys(ROUTES)
  .filter((key) => ROUTES[key as keyof typeof ROUTES].routeType === 'public')
  .map((key) => {
    const route = ROUTES[key as keyof typeof ROUTES];
    const path = key === 'DSP_TRAINING' ? `${route.path}/*` : route.path;
    return {
      path,
      element: (
        <Suspense fallback={<AppPageSkeleton />}>{route.element}</Suspense>
      ),
      errorElement: route.errorElement || <ErrorElement />
    };
  });

export const RoutesArray: RouteObject[] = [
  {
    // Defer deploy reloads (banner / navigation / idle) across all route types.
    element: <AppUpdateLayout />,
    // A crash in the shell itself (layout, providers) shows the error screen
    // with a Reload button instead of a blank viewport (#1123).
    errorElement: <ErrorElement />,
    children: [
      // Guest/public first so shared links never compete with the auth layout branch.
      ...publicRoutes,
      ...unAuthRoutes,
      {
        element: (
          <AuthenticateRoute>
            <OfflineSyncProvider>
              <Layout />
            </OfflineSyncProvider>
          </AuthenticateRoute>
        ),
        errorElement: <ErrorElement />,
        children: authRoutes
      }
    ]
  }
];

const AllRoute = createBrowserRouter(RoutesArray);

const Route = () => <RouterProvider router={AllRoute} />;

export default Route;
