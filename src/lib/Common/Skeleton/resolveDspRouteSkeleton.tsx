import type { ReactElement } from 'react';

import {
  AppPageSkeleton,
  DspActionCenterSkeleton,
  DspClientDetailPageSkeleton,
  DspClientsPageSkeleton,
  DspFormsPageSkeleton,
  DspMessagesPageSkeleton,
  DspQueuedShiftPageSkeleton,
  DspShiftFormPageSkeleton,
  DspShiftListPageSkeleton,
  DspVisitDetailsPageSkeleton,
  MyShiftHubSkeleton,
  ShiftCalendarSkeleton
} from '@lib/Common/Skeleton/patterns';

function normalizeDspPath(pathname: string): string {
  return pathname
    .replace(
      /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
      '/:id'
    )
    .replace(/\/[0-9a-f]{32}/gi, '/:id')
    .replace(/\/\d+(?=\/|$)/g, '/:id');
}

export function resolveDspRouteSkeleton(pathname: string): ReactElement | null {
  if (!pathname.startsWith('/dsp')) return null;

  const path = normalizeDspPath(pathname);

  switch (path) {
    case '/dsp/main':
    case '/dsp/dashboard':
      return <AppPageSkeleton />;
    case '/dsp/action-center':
      return <DspActionCenterSkeleton />;
    case '/dsp/chat':
    case '/dsp/messages':
      return <DspMessagesPageSkeleton />;
    case '/dsp/forms':
      return <DspFormsPageSkeleton />;
    case '/dsp/my-shifts':
      return <MyShiftHubSkeleton />;
    case '/dsp/shifts':
      return <DspShiftListPageSkeleton />;
    case '/dsp/schedule':
      return <ShiftCalendarSkeleton />;
    case '/dsp/my-clients':
      return <DspClientsPageSkeleton />;
    case '/dsp/my-clients/:id':
      return <DspClientDetailPageSkeleton />;
    case '/dsp/new-shift':
    case '/dsp/ongoing-shift/:id':
    case '/dsp/edit-shift/:id':
      return <DspShiftFormPageSkeleton />;
    case '/dsp/queued-shift/:id':
      return <DspQueuedShiftPageSkeleton />;
    case '/dsp/shift-details/:id':
      return <DspVisitDetailsPageSkeleton />;
    default:
      return <AppPageSkeleton />;
  }
}
