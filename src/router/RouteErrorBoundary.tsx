import { ErrorBoundary } from '@lib/Common/ErrorBoundary';
import { useLocation } from 'react-router-dom';

import type { ReactNode } from 'react';

/**
 * Page-level error boundary that lives inside the app shell (sidebar/header),
 * so a crashing page never blanks the whole app. Cleared when the pathname
 * changes (navigating to another page) and when the query string changes on
 * the same page: otherwise a page that threw for one URL, such as
 * `/dsp/current-shift?qaCurrentShiftCrash=page`, kept showing "Something went
 * wrong" after moving to `/dsp/current-shift` without the parameter (#1114).
 */
const RouteErrorBoundary = ({ children }: { children: ReactNode }) => {
  const { pathname, search } = useLocation();
  return (
    <ErrorBoundary path={pathname} resetKey={search}>
      {children}
    </ErrorBoundary>
  );
};

export default RouteErrorBoundary;
