import { type ReactNode } from 'react';

import { useDeveloperPortalSession } from '@api/developerPortal';
import { developerPortalTokenStorage } from '@api/developerPortalTokenStorage';
import { DEVELOPER_PORTAL_PATHS } from '@constant/developerPortal';
import { Navigate } from 'react-router-dom';

import DeveloperPortalLayout from './DeveloperPortalLayout';

import type { DeveloperPortalSession } from '@api/types/developerPortal.dto';

type Props = {
  /** Extra check on top of "signed in" (e.g. Altis admin only). */
  isAllowed?: (session: DeveloperPortalSession) => boolean;
  children: (session: DeveloperPortalSession) => ReactNode;
};

/**
 * Guard for signed-in Developer Portal screens: no portal token → portal
 * login; session fetch fails (expired, disabled, org changed) → portal login;
 * signed in but not allowed → portal overview.
 */
const DeveloperPortalGuard = ({ isAllowed, children }: Props) => {
  const hasToken = developerPortalTokenStorage.hasToken();
  const { data: session, isLoading, isError } =
    useDeveloperPortalSession(hasToken);

  if (!hasToken || isError) {
    if (isError) developerPortalTokenStorage.clear();
    return <Navigate to={DEVELOPER_PORTAL_PATHS.LOGIN} replace />;
  }

  if (isLoading || !session) {
    return (
      <DeveloperPortalLayout>
        <p className="text-sm text-muted-foreground">Loading your session…</p>
      </DeveloperPortalLayout>
    );
  }

  if (isAllowed && !isAllowed(session)) {
    return <Navigate to={DEVELOPER_PORTAL_PATHS.OVERVIEW} replace />;
  }

  return (
    <DeveloperPortalLayout session={session}>
      {children(session)}
    </DeveloperPortalLayout>
  );
};

export default DeveloperPortalGuard;
