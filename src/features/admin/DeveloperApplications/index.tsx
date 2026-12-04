import { useState } from 'react';

import { useDeveloperApplications } from '@api/developerApplications';
import { ROUTES } from '@constant/routesPath';
import { formatDateTime12Hour } from '@helper/dateUtils';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import CreateApplicationModal from './components/CreateApplicationModal';
import {
  ApplicationStatusBadge,
  CredentialStatusBadge
} from './components/StatusBadges';
import { DEVELOPER_APPLICATIONS_RBAC_MODULE } from './utils';

const DeveloperApplications = () => {
  const { t } = useTranslation('developerApplications');
  const navigate = useNavigate();
  const perm = usePermission(DEVELOPER_APPLICATIONS_RBAC_MODULE);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data, isLoading, isError } = useDeveloperApplications();
  const applications = data ?? [];

  const openDetail = (id: string) =>
    navigate(ROUTES.ADMIN_DEVELOPER_APPLICATION_DETAIL.navigatePath!(id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-20px bg-card p-4 shadow-sm">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-lg font-semibold text-foreground">
            {t('title')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        {perm.canCreate && (
          <Button
            title={t('createApplication')}
            variant="filled"
            onClick={() => setIsCreateOpen(true)}
            icon={<Icon name="plus" className="h-4 w-4" />}
            isIconFirst
            className="h-[48px] rounded-xl px-6!"
          />
        )}
      </div>

      <div className="relative min-h-[240px] overflow-hidden rounded-20px bg-card shadow-sm">
        {isLoading ? (
          <SectionLoader className="bg-card/90" />
        ) : isError ? (
          <p className="p-6 text-sm text-red-500">{t('loadError')}</p>
        ) : applications.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">{t('empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('columns.name')}</th>
                  <th className="px-5 py-3 font-medium">
                    {t('columns.status')}
                  </th>
                  <th className="px-5 py-3 font-medium">
                    {t('columns.sandboxCredential')}
                  </th>
                  <th className="px-5 py-3 font-medium">
                    {t('columns.created')}
                  </th>
                  <th className="px-5 py-3">
                    <span className="sr-only">{t('viewDetails')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => (
                  <tr
                    key={application.id}
                    onClick={() => openDetail(application.id)}
                    className="cursor-pointer border-b border-border last:border-b-0 hover:bg-muted/40"
                  >
                    <td className="px-5 py-4">
                      <div className="font-medium text-foreground">
                        {application.name}
                      </div>
                      {application.description && (
                        <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                          {application.description}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <ApplicationStatusBadge status={application.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col gap-1">
                        <CredentialStatusBadge
                          credential={application.sandboxCredential}
                        />
                        {application.sandboxCredential && (
                          <code className="text-xs text-muted-foreground">
                            {application.sandboxCredential.maskedKey}
                          </code>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {formatDateTime12Hour(application.createdAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        variant="outline"
                        title={t('viewDetails')}
                        onClick={(event) => {
                          event.stopPropagation();
                          openDetail(application.id);
                        }}
                        className="rounded-xl px-3! py-2!"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CreateApplicationModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(application) => openDetail(application.id)}
      />
    </div>
  );
};

export default DeveloperApplications;
