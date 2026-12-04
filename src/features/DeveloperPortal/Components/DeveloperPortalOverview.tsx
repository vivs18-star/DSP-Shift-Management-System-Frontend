import {
  canApproveProduction,
  canGrantScopes,
  canManagePortalUsers,
  canViewRawSecrets,
  PORTAL_ROLE_LABELS
} from '../utils/permissions';

import type { DeveloperPortalSession } from '@api/types/developerPortal.dto';

type Props = { session: DeveloperPortalSession };

const CapabilityRow = ({
  label,
  allowed,
  testId
}: {
  label: string;
  allowed: boolean;
  testId: string;
}) => (
  <li className="flex justify-between gap-4 py-2 text-sm" data-testid={testId}>
    <span>{label}</span>
    <span className={allowed ? 'text-emerald-600' : 'text-muted-foreground'}>
      {allowed ? 'Allowed' : 'Altis administrators only'}
    </span>
  </li>
);

/**
 * "Me" / org-context screen fed by `GET /developer-portal/auth/me`. Shows the
 * single organization the session is bound to (no switcher) and what the
 * role can do; restricted capabilities are labelled, never offered.
 */
const DeveloperPortalOverview = ({ session }: Props) => {
  const orgName = session.isInternal
    ? 'Altis (internal, all organizations)'
    : (session.organization?.name ?? 'Unknown organization');

  return (
    <div className="flex flex-col gap-6">
      <section className="border border-border bg-card rounded-xl p-6">
        <h1 className="text-xl font-semibold">Your session</h1>
        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="font-medium">{session.email}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Role</dt>
            <dd className="font-medium">
              {PORTAL_ROLE_LABELS[session.role] ?? session.role}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Organization</dt>
            <dd className="font-medium" data-testid="session-org-name">
              {orgName}
            </dd>
          </div>
          {session.orgId ? (
            <div>
              <dt className="text-muted-foreground">Organization ID</dt>
              <dd className="font-mono text-xs break-all">{session.orgId}</dd>
            </div>
          ) : null}
        </dl>
        {!session.isInternal ? (
          <p className="mt-4 text-xs text-muted-foreground">
            Your session is bound to this organization. To work in another
            organization, use an account that belongs to it.
          </p>
        ) : null}
      </section>

      <section className="border border-border bg-card rounded-xl p-6">
        <h2 className="text-lg font-semibold">What you can do</h2>
        <ul className="mt-2 divide-y divide-border">
          <CapabilityRow
            testId="capability-production"
            label="Approve Production access"
            allowed={canApproveProduction(session)}
          />
          <CapabilityRow
            testId="capability-scopes"
            label="Grant API scopes"
            allowed={canGrantScopes(session)}
          />
          <CapabilityRow
            testId="capability-secrets"
            label="View raw client secrets"
            allowed={canViewRawSecrets(session)}
          />
          <CapabilityRow
            testId="capability-users"
            label="Approve, enable and disable portal users"
            allowed={canManagePortalUsers(session)}
          />
        </ul>
      </section>
    </div>
  );
};

export default DeveloperPortalOverview;
