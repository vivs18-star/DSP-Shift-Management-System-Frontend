import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { useGeteXPRESTemplates, useRestoreeXPRESTemplate } from './api/hooks';

import type { eXPRESTemplate } from './api/types';

const ArchivedMappedDocuments = () => {
  const { t } = useTranslation('integrations');
  const navigate = useNavigate();
  const billingPermission = usePermission('BILLING');
  const { data: archivedTemplates = [], isLoading } =
    useGeteXPRESTemplates(true);
  const restoreTemplateMutation = useRestoreeXPRESTemplate();

  const restoreArchived = async (template: eXPRESTemplate) => {
    await restoreTemplateMutation.mutateAsync(template.id);
    toast.success(t('export.restored'));
  };

  return (
    <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <Button
              variant="outline"
              className="px-3! py-2! text-xs"
              parentClassName="inline-flex"
              isIconFirst
              icon={
                <Icon name="arrowLeft" className="icon-wrapper h-3.5 w-3.5" />
              }
              onClick={() => navigate(ROUTES.ADMIN_INTEGRATIONS.path)}
            >
              {t('export.backToIntegrations')}
            </Button>
            <h1 className="mt-4 text-xl font-semibold text-foreground sm:text-2xl">
              {t('export.archivedTitle')}
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              {t('export.archivedInfo')}
            </p>
          </div>
        </div>
      </section>

      <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">
            {t('export.loadingArchived')}
          </p>
        ) : archivedTemplates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('export.noArchived')}
          </p>
        ) : (
          <ul className="space-y-2">
            {archivedTemplates.map((template) => (
              <li
                key={template.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {template.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t('export.savedFields', {
                      count: template.columnLayout?.length ?? 0
                    })}
                  </p>
                </div>
                {billingPermission.canEdit && (
                  <Button
                    variant="outline"
                    className="px-3! py-1.5! text-xs"
                    isDisabled={restoreTemplateMutation.isPending}
                    isLoading={restoreTemplateMutation.isPending}
                    onClick={() => void restoreArchived(template)}
                  >
                    {t('export.restore')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default ArchivedMappedDocuments;
