import { useEffect, useMemo, useState } from 'react';

import {
  useGetDashboardManageRoles,
  useGetDashboardManageUsers,
  useGetManagedDashboardLayout
} from '@api/dashboard';
import Button from '@lib/Common/Button';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import DashboardStructurePreview from './DashboardStructurePreview';

import type {
  AdminDashboardManageScope,
  AdminDashboardManagedLayoutDTO
} from '@api/types/dashboard.dto';

export type DashboardManageSelection = {
  scope: AdminDashboardManageScope;
  scopeKey: string;
  label: string;
};

type BrowseTab = 'role' | 'user';

type ViewCurrentDashboardsScreenProps = {
  selection: DashboardManageSelection | null;
  onSelectionChange: (selection: DashboardManageSelection | null) => void;
  onReturn: () => void;
  onCustomize: (layout: AdminDashboardManagedLayoutDTO) => void;
};

const ViewCurrentDashboardsScreen = ({
  selection,
  onSelectionChange,
  onReturn,
  onCustomize
}: ViewCurrentDashboardsScreenProps) => {
  const { t } = useTranslation('dashboard');
  const [tab, setTab] = useState<BrowseTab>(
    selection?.scope === 'USER_OVERRIDE' ? 'user' : 'role'
  );
  const [userQuery, setUserQuery] = useState('');

  const { data: rolesData, isLoading: rolesLoading } =
    useGetDashboardManageRoles(true);
  const { data: usersData, isLoading: usersLoading } =
    useGetDashboardManageUsers(true);

  const { data: managedLayout, isLoading: layoutLoading } =
    useGetManagedDashboardLayout(
      selection?.scope ?? null,
      selection?.scopeKey ?? null,
      Boolean(selection)
    );

  const roles = rolesData?.roles ?? [];
  const users = usersData?.users ?? [];

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter((user) => {
      const haystack =
        `${user.firstName} ${user.lastName} ${user.email} ${user.roleName}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [userQuery, users]);

  useEffect(() => {
    if (selection || rolesLoading || roles.length === 0) return;
    onSelectionChange({
      scope: 'ORG_ROLE_DEFAULT',
      scopeKey: roles[0].slug,
      label: roles[0].name
    });
  }, [onSelectionChange, roles, rolesLoading, selection]);

  return (
    <div className="flex min-h-[70vh] flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            {t('viewCurrentDashboards.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('viewCurrentDashboards.subtitle')}
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onReturn}>
          {t('viewCurrentDashboards.returnToCurrentView')}
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="grid grid-cols-2 gap-1 border-b border-border p-2">
            <button
              type="button"
              className={clsx(
                'cursor-pointer rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                tab === 'role'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setTab('role')}
            >
              {t('viewCurrentDashboards.byRole')}
            </button>
            <button
              type="button"
              className={clsx(
                'cursor-pointer rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                tab === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setTab('user')}
            >
              {t('viewCurrentDashboards.byUser')}
            </button>
          </div>

          {tab === 'user' ? (
            <div className="border-b border-border p-3">
              <input
                type="search"
                value={userQuery}
                onChange={(event) => setUserQuery(event.target.value)}
                placeholder={t('viewCurrentDashboards.searchUsers')}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
          ) : null}

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {tab === 'role' ? (
              rolesLoading ? (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  {t('loading')}
                </p>
              ) : roles.length === 0 ? (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  {t('viewCurrentDashboards.noRoles')}
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {roles.map((role) => {
                    const active =
                      selection?.scope === 'ORG_ROLE_DEFAULT' &&
                      selection.scopeKey === role.slug;
                    return (
                      <li key={role.id}>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectionChange({
                              scope: 'ORG_ROLE_DEFAULT',
                              scopeKey: role.slug,
                              label: role.name
                            })
                          }
                          className={clsx(
                            'w-full cursor-pointer rounded-xl px-3 py-3 text-left transition-colors',
                            active
                              ? 'bg-primary/10 ring-1 ring-primary/40'
                              : 'hover:bg-muted'
                          )}
                        >
                          <p className="text-sm font-medium text-foreground">
                            {role.name}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {role.hasRoleDefault
                              ? t('viewCurrentDashboards.hasRoleDefault')
                              : t('viewCurrentDashboards.usingFallback')}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : usersLoading ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                {t('loading')}
              </p>
            ) : filteredUsers.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                {t('viewCurrentDashboards.noUsers')}
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {filteredUsers.map((user) => {
                  const active =
                    selection?.scope === 'USER_OVERRIDE' &&
                    selection.scopeKey === user.id;
                  return (
                    <li key={user.id}>
                      <button
                        type="button"
                        onClick={() =>
                          onSelectionChange({
                            scope: 'USER_OVERRIDE',
                            scopeKey: user.id,
                            label: `${user.firstName} ${user.lastName}`.trim()
                          })
                        }
                        className={clsx(
                          'w-full cursor-pointer rounded-xl px-3 py-3 text-left transition-colors',
                          active
                            ? 'bg-primary/10 ring-1 ring-primary/40'
                            : 'hover:bg-muted'
                        )}
                      >
                        <p className="text-sm font-medium text-foreground">
                          {user.firstName} {user.lastName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {user.roleName}
                          {' · '}
                          {user.hasUserOverride
                            ? t('viewCurrentDashboards.hasUserOverride')
                            : t('viewCurrentDashboards.usingFallback')}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card">
          {!selection ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-muted-foreground">
              {t('viewCurrentDashboards.pickSomething')}
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {selection.scope === 'USER_OVERRIDE'
                      ? t('viewCurrentDashboards.userLayout')
                      : t('viewCurrentDashboards.roleLayout')}
                  </p>
                  <h2 className="mt-1 truncate text-lg font-semibold text-foreground">
                    {selection.label}
                  </h2>
                </div>
                <Button
                  type="button"
                  variant="filled"
                  onClick={() => {
                    if (managedLayout) onCustomize(managedLayout);
                  }}
                  isDisabled={layoutLoading || !managedLayout}
                >
                  {t('viewCurrentDashboards.customizeTarget')}
                </Button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                {layoutLoading || !managedLayout ? (
                  <div className="rounded-xl border border-border bg-background p-6 text-sm text-muted-foreground">
                    {t('loading')}
                  </div>
                ) : (
                  <DashboardStructurePreview
                    widgets={managedLayout.widgets}
                    source={managedLayout.source}
                    label={managedLayout.label || selection.label}
                  />
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default ViewCurrentDashboardsScreen;
