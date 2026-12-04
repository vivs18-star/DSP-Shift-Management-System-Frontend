import { useState } from 'react';

import {
  useDeveloperPortalAdminUsers,
  useDeveloperPortalSetUserRole,
  useDeveloperPortalSetUserStatus
} from '@api/developerPortal';
import {
  PORTAL_USER_STATUS,
  type DeveloperPortalSession,
  type PortalRole,
  type PortalUser,
  type PortalUserStatus
} from '@api/types/developerPortal.dto';
import Button from '@lib/Common/Button';

import {
  canManagePortalUsers,
  getAssignablePortalRoles,
  getPortalUserStatusActions,
  PORTAL_ROLE_LABELS,
  PORTAL_STATUS_LABELS
} from '../utils/permissions';

type Props = { session: DeveloperPortalSession };

const STATUS_FILTERS: Array<{ value: PortalUserStatus | ''; label: string }> = [
  { value: PORTAL_USER_STATUS.PENDING_APPROVAL, label: 'Pending approval' },
  { value: PORTAL_USER_STATUS.ENABLED, label: 'Enabled' },
  { value: PORTAL_USER_STATUS.DISABLED, label: 'Disabled' },
  { value: '', label: 'All' }
];

const ACTION_LABELS = {
  approve: 'Approve',
  enable: 'Enable',
  disable: 'Disable'
} as const;

const displayName = (user: PortalUser) =>
  [user.firstName, user.lastName].filter(Boolean).join(' ') || '—';

/**
 * Altis admin screen: lists portal users across orgs and approves, enables or
 * disables them (`/developer-portal/admin/users*`). Reachable only with the
 * `users:approve` permission; the API checks it again on every call.
 */
const PortalUsersAdmin = ({ session }: Props) => {
  const [status, setStatus] = useState<PortalUserStatus | ''>(
    PORTAL_USER_STATUS.PENDING_APPROVAL
  );
  const [orgId, setOrgId] = useState('');
  const allowed = canManagePortalUsers(session);

  const filters = {
    ...(status ? { status } : {}),
    ...(orgId.trim() ? { orgId: orgId.trim() } : {})
  };
  const { data: users, isLoading, isError } = useDeveloperPortalAdminUsers(
    filters,
    allowed
  );
  const { mutate: setUserStatus, isPending: isStatusPending } =
    useDeveloperPortalSetUserStatus();
  const { mutate: setUserRole, isPending: isRolePending } =
    useDeveloperPortalSetUserRole();

  if (!allowed) {
    return (
      <p className="text-sm text-muted-foreground">
        Only Altis administrators can manage portal users.
      </p>
    );
  }

  return (
    <section className="border border-border bg-card rounded-xl p-6 flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Portal users</h1>
        <p className="text-sm text-muted-foreground">
          Approve new developer accounts and enable or disable existing ones.
          Every change is audited.
        </p>
      </div>

      <div className="flex flex-wrap gap-4 items-end">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Status</span>
          <select
            aria-label="Status filter"
            className="inputRG"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as PortalUserStatus | '')
            }
          >
            {STATUS_FILTERS.map((option) => (
              <option key={option.label} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Organization ID</span>
          <input
            aria-label="Organization filter"
            className="inputRG"
            value={orgId}
            placeholder="All organizations"
            onChange={(event) => setOrgId(event.target.value)}
          />
        </label>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading users…</p>
      ) : isError ? (
        <p className="text-sm text-red-500">Could not load portal users.</p>
      ) : !users || users.length === 0 ? (
        <p className="text-sm text-muted-foreground">No users match.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Organization ID</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const actions = getPortalUserStatusActions(
                  user,
                  session.userId
                );
                const roles = getAssignablePortalRoles(session, user);
                return (
                  <tr
                    key={user.id}
                    className="border-b border-border"
                    data-testid={`portal-user-${user.id}`}
                  >
                    <td className="py-2 pr-4">{displayName(user)}</td>
                    <td className="py-2 pr-4">{user.email}</td>
                    <td className="py-2 pr-4 font-mono text-xs break-all">
                      {user.orgId ?? '—'}
                    </td>
                    <td className="py-2 pr-4">
                      {roles.length > 0 ? (
                        <select
                          aria-label={`Role for ${user.email}`}
                          className="inputRG"
                          value={user.role}
                          disabled={isRolePending}
                          onChange={(event) =>
                            setUserRole({
                              id: user.id,
                              role: event.target.value as PortalRole
                            })
                          }
                        >
                          {roles.map((role) => (
                            <option key={role} value={role}>
                              {PORTAL_ROLE_LABELS[role]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        (PORTAL_ROLE_LABELS[user.role] ?? user.role)
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {PORTAL_STATUS_LABELS[user.status] ?? user.status}
                    </td>
                    <td className="py-2">
                      <div className="flex gap-2">
                        {actions.map((action) => (
                          <Button
                            key={action.kind}
                            variant={
                              action.kind === 'disable' ? 'outline' : 'filled'
                            }
                            className="py-2!"
                            title={ACTION_LABELS[action.kind]}
                            isDisabled={isStatusPending}
                            onClick={() =>
                              setUserStatus({
                                id: user.id,
                                status: action.status
                              })
                            }
                          />
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default PortalUsersAdmin;
