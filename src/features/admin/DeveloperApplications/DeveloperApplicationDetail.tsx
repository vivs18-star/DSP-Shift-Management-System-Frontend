import { useState, type ReactNode } from 'react';

import {
  useDeveloperApplicationDetail,
  useIssueSandboxCredential,
  useRevokeSandboxCredential,
  useRotateSandboxCredential
} from '@api/developerApplications';
import { ROUTES } from '@constant/routesPath';
import { formatDateTime12Hour } from '@helper/dateUtils';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import SecretRevealModal from './components/SecretRevealModal';
import {
  ApplicationStatusBadge,
  CredentialStatusBadge
} from './components/StatusBadges';
import {
  DEVELOPER_APPLICATIONS_RBAC_MODULE,
  getSandboxCredentialActions
} from './utils';

type PendingConfirm = 'rotate' | 'revoke' | null;

const DetailRow = ({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="flex flex-col gap-1">
    <dt className="text-xs font-medium uppercase text-muted-foreground">
      {label}
    </dt>
    <dd className="text-sm text-foreground">{children}</dd>
  </div>
);

const DeveloperApplicationDetail = () => {
  const { t } = useTranslation(['developerApplications', 'common']);
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const perm = usePermission(DEVELOPER_APPLICATIONS_RBAC_MODULE);

  const { data: application, isLoading, isError } =
    useDeveloperApplicationDetail(id);

  const issueMutation = useIssueSandboxCredential();
  const rotateMutation = useRotateSandboxCredential();
  const revokeMutation = useRevokeSandboxCredential();

  /** One-time secret: component state only, never cached or persisted. */
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  const goBack = () => navigate(ROUTES.ADMIN_DEVELOPER_APPLICATIONS.path);

  const handleIssue = async () => {
    if (!id) return;
    try {
      const response = await issueMutation.mutateAsync(id);
      setRevealedKey(response.data.apiKey);
    } catch {
      // Error toast comes from the mutation wrapper.
    } finally {
      issueMutation.reset();
    }
  };

  const handleRotate = async () => {
    if (!id) return;
    try {
      const response = await rotateMutation.mutateAsync(id);
      setPendingConfirm(null);
      setRevealedKey(response.data.apiKey);
    } catch {
      setPendingConfirm(null);
    } finally {
      rotateMutation.reset();
    }
  };

  const handleRevoke = async () => {
    if (!id) return;
    try {
      await revokeMutation.mutateAsync(id);
    } catch {
      // Error toast comes from the mutation wrapper.
    } finally {
      setPendingConfirm(null);
    }
  };

  const backButton = (
    <Button
      variant="outline"
      title={t('backToList')}
      onClick={goBack}
      icon={<Icon name="backarrow" className="icon-wrapper h-4 w-4" />}
      isIconFirst
      className="rounded-xl"
    />
  );

  if (isLoading) {
    return (
      <div className="relative min-h-[320px]">
        <SectionLoader />
      </div>
    );
  }

  if (isError || !application) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-20px bg-card p-6 shadow-sm">
        <p className="text-sm text-muted-foreground">{t('notFound')}</p>
        {backButton}
      </div>
    );
  }

  const actions = getSandboxCredentialActions(application, perm);
  const active = application.sandboxCredential;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {backButton}
      </div>

      <section className="flex flex-col gap-4 rounded-20px bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold text-foreground">
            {application.name}
          </h2>
          <ApplicationStatusBadge status={application.status} />
        </div>
        <dl className="grid gap-4 sm:grid-cols-3">
          <DetailRow label={t('detail.description')}>
            {application.description || (
              <span className="text-muted-foreground">
                {t('detail.noDescription')}
              </span>
            )}
          </DetailRow>
          <DetailRow label={t('detail.product')}>
            {application.product}
          </DetailRow>
          <DetailRow label={t('detail.created')}>
            {formatDateTime12Hour(application.createdAt)}
          </DetailRow>
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-20px bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="text-base font-semibold text-foreground">
              {t('detail.sandboxTitle')}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t('detail.sandboxHint')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions.canIssue && (
              <Button
                variant="filled"
                title={t('detail.issue')}
                onClick={() => void handleIssue()}
                isLoading={issueMutation.isPending}
                icon={<Icon name="keyRound" className="h-4 w-4" />}
                isIconFirst
                className="rounded-xl"
              />
            )}
            {actions.canRotate && (
              <Button
                variant="outline"
                title={t('detail.rotate')}
                onClick={() => setPendingConfirm('rotate')}
                className="rounded-xl"
              />
            )}
            {actions.canRevoke && (
              <Button
                variant="danger"
                title={t('detail.revoke')}
                onClick={() => setPendingConfirm('revoke')}
                className="rounded-xl"
              />
            )}
          </div>
        </div>

        {application.status !== 'ACTIVE' && (
          <p className="text-sm text-muted-foreground">
            {t('detail.applicationDisabled')}
          </p>
        )}

        {active ? (
          <dl className="grid gap-4 sm:grid-cols-4">
            <DetailRow label={t('detail.keyPrefix')}>
              <code className="font-mono text-sm">{active.maskedKey}</code>
            </DetailRow>
            <DetailRow label={t('columns.status')}>
              <CredentialStatusBadge credential={active} />
            </DetailRow>
            <DetailRow label={t('detail.issuedAt')}>
              {formatDateTime12Hour(active.createdAt)}
            </DetailRow>
            <DetailRow label={t('detail.lastUsed')}>
              {active.lastUsedAt
                ? formatDateTime12Hour(active.lastUsedAt)
                : t('detail.neverUsed')}
            </DetailRow>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('detail.noActiveCredential')}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-20px bg-card p-5 shadow-sm">
        <h3 className="text-base font-semibold text-foreground">
          {t('detail.historyTitle')}
        </h3>
        {application.credentials.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('detail.historyEmpty')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">
                    {t('detail.keyPrefix')}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t('columns.status')}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t('detail.issuedAt')}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t('detail.lastUsed')}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t('detail.revokedAt')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {application.credentials.map((credential) => (
                  <tr
                    key={credential.id}
                    className="border-b border-border last:border-b-0"
                  >
                    <td className="px-3 py-3">
                      <code className="font-mono text-xs">
                        {credential.maskedKey}
                      </code>
                    </td>
                    <td className="px-3 py-3">
                      <CredentialStatusBadge credential={credential} />
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {formatDateTime12Hour(credential.createdAt)}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {credential.lastUsedAt
                        ? formatDateTime12Hour(credential.lastUsedAt)
                        : t('detail.neverUsed')}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {credential.revokedAt
                        ? formatDateTime12Hour(credential.revokedAt)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmationModal
        isOpen={pendingConfirm === 'rotate'}
        onClose={() => setPendingConfirm(null)}
        onConfirm={() => void handleRotate()}
        title={t('rotateConfirm.title')}
        description={t('rotateConfirm.description')}
        confirmButtonText={t('rotateConfirm.confirm')}
        cancelButtonText={t('common:buttons.cancel')}
        confirmButtonVariant="danger"
        iconName="keyRound"
        isLoading={rotateMutation.isPending}
      />

      <ConfirmationModal
        isOpen={pendingConfirm === 'revoke'}
        onClose={() => setPendingConfirm(null)}
        onConfirm={() => void handleRevoke()}
        title={t('revokeConfirm.title')}
        description={t('revokeConfirm.description')}
        confirmButtonText={t('revokeConfirm.confirm')}
        cancelButtonText={t('common:buttons.cancel')}
        confirmButtonVariant="danger"
        iconName="alerttriangle"
        isLoading={revokeMutation.isPending}
      />

      <SecretRevealModal
        apiKey={revealedKey}
        onClose={() => setRevealedKey(null)}
      />
    </div>
  );
};

export default DeveloperApplicationDetail;
