import { type PropsWithChildren } from 'react';

import { useDeveloperPortalLogout } from '@api/developerPortal';
import Logo from '@components/Header/Components/Logo';
import { DEVELOPER_PORTAL_PATHS } from '@constant/developerPortal';
import clsx from 'clsx';
import { NavLink, useNavigate } from 'react-router-dom';

import { canManagePortalUsers, PORTAL_ROLE_LABELS } from '../utils/permissions';

import type { DeveloperPortalSession } from '@api/types/developerPortal.dto';

type Props = PropsWithChildren<{
  session?: DeveloperPortalSession | null;
}>;

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'px-3 py-2 rounded text-sm',
    isActive
      ? 'bg-muted text-foreground font-medium'
      : 'text-muted-foreground hover:text-foreground'
  );

/**
 * Shell for signed-in Developer Portal screens. The org shown here is the
 * single session org from `/auth/me`; there is deliberately no org switcher.
 */
const DeveloperPortalLayout = ({ session, children }: Props) => {
  const navigate = useNavigate();
  const logout = useDeveloperPortalLogout();

  const orgLabel = session?.isInternal
    ? 'Altis (all organizations)'
    : (session?.organization?.name ?? session?.orgId ?? '');

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4">
          <Logo />
          <span className="text-lg font-semibold">Developer Portal</span>
          {session ? (
            <nav className="flex gap-1" aria-label="Developer portal">
              <NavLink end to={DEVELOPER_PORTAL_PATHS.OVERVIEW} className={navLinkClass}>
                Overview
              </NavLink>
              {canManagePortalUsers(session) ? (
                <NavLink to={DEVELOPER_PORTAL_PATHS.ADMIN_USERS} className={navLinkClass}>
                  Portal users
                </NavLink>
              ) : null}
            </nav>
          ) : null}
          {session ? (
            <div className="ml-auto flex items-center gap-3 text-sm">
              <div className="text-right" data-testid="developer-portal-org">
                <div className="font-medium">{orgLabel}</div>
                <div className="text-xs text-muted-foreground">
                  {session.email} · {PORTAL_ROLE_LABELS[session.role] ?? session.role}
                </div>
              </div>
              <button
                type="button"
                className="px-3 py-2 rounded border border-border hover:bg-muted/40"
                onClick={() => {
                  logout();
                  navigate(DEVELOPER_PORTAL_PATHS.LOGIN, { replace: true });
                }}
              >
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
};

export default DeveloperPortalLayout;
