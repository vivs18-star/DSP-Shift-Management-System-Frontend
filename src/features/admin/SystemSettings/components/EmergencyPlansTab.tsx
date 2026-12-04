import { useEffect, useMemo, useState, type ChangeEvent } from 'react';

import { useDeleteEmergencyPlan, useEmergencyPlans } from '@api/emergencyPlan';
import { useGetPatientList } from '@api/patient';
import { GRID_VIEW_PAGE_SIZE } from '@constant/index';
import { combineName } from '@helper/index';
import { useDebounce } from '@hooks/useDebounce';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import { toast } from '@lib/Common/Toast/toast';
import Tooltip from '@lib/Common/Tooltip';
import { useTranslation } from 'react-i18next';

import AddEmergencyPlanModal from './AddEmergencyPlanModal';
import ViewEmergencyPlanModal from './ViewEmergencyPlanModal';

import type { EmergencyPlanDTO } from '@api/types/emergencyPlan.dto';
import type { IPatient } from '@api/types/patient.dto';

function unwrapPatients(value: unknown): IPatient[] {
  if (Array.isArray(value)) return value as IPatient[];
  if (value && typeof value === 'object') {
    const obj = value as { data?: unknown; rows?: unknown };
    if (Array.isArray(obj.data)) return obj.data as IPatient[];
    if (Array.isArray(obj.rows)) return obj.rows as IPatient[];
  }
  return [];
}

const formatClientName = (
  firstName?: string | null,
  lastName?: string | null,
  fallbackId?: string
) => {
  const name = combineName({ names: [firstName, lastName] }).trim();
  if (name && name !== '-') return name;
  return fallbackId ? fallbackId.slice(0, 8) : '';
};

const resolvePlanClientNames = (
  plan: EmergencyPlanDTO,
  patientNameById: Map<string, string>
): string[] => {
  if (plan.scope === 'GLOBAL') return [];

  const fromApi = (plan.clients ?? [])
    .map((client) =>
      formatClientName(client.firstName, client.lastName, client.id)
    )
    .filter(Boolean);
  if (fromApi.length > 0) return fromApi;

  return (plan.clientIds ?? [])
    .map((id) => patientNameById.get(id) ?? id.slice(0, 8))
    .filter(Boolean);
};

const ClientsCell = ({
  scope,
  names
}: {
  scope: EmergencyPlanDTO['scope'];
  names: string[];
}) => {
  const { t } = useTranslation('systemSettings');

  if (scope === 'GLOBAL') {
    return (
      <span className="text-muted-foreground">
        {t('emergencyPlans.scopeGlobal')}
      </span>
    );
  }

  if (!names.length) {
    return (
      <span className="text-muted-foreground">
        {t('emergencyPlans.scopeClients')}
      </span>
    );
  }

  const [first, ...rest] = names;
  if (!rest.length) {
    return (
      <span className="min-w-0 truncate text-foreground" title={first}>
        {first}
      </span>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span
        className="min-w-0 truncate text-foreground"
        title={names.join(', ')}
      >
        {first}
      </span>
      <Tooltip
        content={
          <span className="block max-w-72 whitespace-normal text-left text-sm">
            {names.join(', ')}
          </span>
        }
        placement="bottom"
      >
        <span className="inline-flex shrink-0 cursor-pointer rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
          +{rest.length}
        </span>
      </Tooltip>
    </div>
  );
};

const EmergencyPlansTab = ({ description }: { description: string }) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: plans = [], isLoading } = useEmergencyPlans();
  const { data: patientsRaw } = useGetPatientList({
    page: 1,
    limit: 500,
    columns: ['id', 'firstName', 'lastName']
  });
  const patientNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const patient of unwrapPatients(patientsRaw)) {
      if (!patient.id) continue;
      map.set(
        patient.id,
        formatClientName(patient.firstName, patient.lastName, patient.id)
      );
    }
    return map;
  }, [patientsRaw]);
  const { mutateAsync: deletePlan, isPending: isDeleting } =
    useDeleteEmergencyPlan();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [viewPlan, setViewPlan] = useState<EmergencyPlanDTO | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(GRID_VIEW_PAGE_SIZE);
  const debouncedSearch = useDebounce(searchQuery, 300);

  const filtered = useMemo(() => {
    const sorted = [...plans].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return sorted;

    return sorted.filter((plan) => {
      const clientNames = resolvePlanClientNames(plan, patientNameById)
        .join(' ')
        .toLowerCase();
      const haystack = [
        plan.name,
        plan.scope,
        plan.sourceType,
        plan.template?.name ?? '',
        plan.file?.originalFilename ?? '',
        clientNames,
        plan.scope === 'GLOBAL' ? 'global' : 'clients'
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [plans, debouncedSearch, patientNameById]);

  const total = filtered.length;
  const pageRows = useMemo(() => {
    const start = (pageIndex - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, pageIndex, pageSize]);

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(total / pageSize) || 1);
    if (pageIndex > maxPage) setPageIndex(maxPage);
  }, [total, pageSize, pageIndex]);

  useEffect(() => {
    setPageIndex(1);
  }, [debouncedSearch]);

  const sourceLabel = (plan: EmergencyPlanDTO) =>
    plan.sourceType === 'FORM'
      ? t('emergencyPlans.sourceForm')
      : t('emergencyPlans.sourceDocument');

  const sourceDetail = (plan: EmergencyPlanDTO) => {
    if (plan.sourceType === 'FORM') return plan.template?.name ?? '—';
    return plan.file?.originalFilename ?? '—';
  };

  const handleDelete = async (plan: EmergencyPlanDTO) => {
    try {
      await deletePlan(plan.id);
      toast.success(t('emergencyPlans.deleted', { name: plan.name }));
    } catch {
      toast.error(t('emergencyPlans.deleteFailed'));
    }
  };

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {description ? (
          <p className="text-sm leading-5 text-muted-foreground">
            {description}
          </p>
        ) : (
          <span />
        )}
        {perm.canCreate ? (
          <Button
            type="button"
            variant="filled"
            title={t('emergencyPlans.add')}
            onClick={() => setIsAddOpen(true)}
            className="rounded-10px! shrink-0 whitespace-nowrap"
          />
        ) : null}
      </div>

      <InputField
        type="search"
        placeholder={t('emergencyPlans.searchPlaceholder')}
        value={searchQuery}
        onChange={handleSearchChange}
        parentClassName="md:w-80"
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t('common:loading')}</p>
      ) : total === 0 ? (
        <div className="rounded-10px border border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
          {debouncedSearch.trim()
            ? t('emergencyPlans.noSearchResults')
            : t('emergencyPlans.empty')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-14px border border-border">
          <div className="grid min-w-[880px] grid-cols-[minmax(180px,1.4fr)_minmax(160px,1.2fr)_110px_minmax(140px,1fr)_150px] gap-3 bg-muted px-4 py-3 text-xs font-semibold text-muted-foreground">
            <span>{t('emergencyPlans.columns.name')}</span>
            <span>{t('emergencyPlans.columns.clients')}</span>
            <span>{t('emergencyPlans.columns.type')}</span>
            <span>{t('emergencyPlans.columns.source')}</span>
            <span className="text-right">
              {t('emergencyPlans.columns.actions')}
            </span>
          </div>
          {pageRows.map((plan) => (
            <div
              key={plan.id}
              className="grid min-w-[880px] grid-cols-[minmax(180px,1.4fr)_minmax(160px,1.2fr)_110px_minmax(140px,1fr)_150px] items-center gap-3 border-t border-border px-4 py-3 text-sm"
            >
              <span
                className="truncate font-medium text-foreground"
                title={plan.name}
              >
                {plan.name}
              </span>
              <ClientsCell
                scope={plan.scope}
                names={resolvePlanClientNames(plan, patientNameById)}
              />
              <span className="text-muted-foreground">{sourceLabel(plan)}</span>
              <span
                className="truncate text-muted-foreground"
                title={sourceDetail(plan)}
              >
                {sourceDetail(plan)}
              </span>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  title={t('emergencyPlans.viewPlan')}
                  onClick={() => setViewPlan(plan)}
                  className="rounded-md! px-2.5! py-1.5! text-xs!"
                />
                {perm.canDelete ? (
                  <Button
                    type="button"
                    variant="none"
                    className="rounded-md! border border-border p-2! hover:bg-red-50"
                    isDisabled={isDeleting}
                    onClick={() => void handleDelete(plan)}
                    icon={
                      <Icon
                        name="delete"
                        className="icon-wrapper h-4 w-4 text-red"
                      />
                    }
                    aria-label={t('emergencyPlans.delete', {
                      name: plan.name
                    })}
                  />
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <ServerListPagination
        enabled
        isLoading={isLoading}
        totalCount={total}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={setPageIndex}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPageIndex(1);
        }}
      />

      <AddEmergencyPlanModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
      />
      <ViewEmergencyPlanModal
        plan={viewPlan}
        isOpen={Boolean(viewPlan)}
        onClose={() => setViewPlan(null)}
      />
    </div>
  );
};

export default EmergencyPlansTab;
