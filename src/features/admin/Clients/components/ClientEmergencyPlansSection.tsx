import { useEffect, useMemo, useState, type ChangeEvent } from 'react';

import {
  useDeleteEmergencyPlan,
  useEmergencyPlans,
  useRefreshEmergencyPlans
} from '@api/emergencyPlan';
import { filterCurrentEmergencyPlans } from '@api/utils/emergencyPlanStatus';
import StaleDataIndicator from '@components/StaleDataIndicator';
import { GRID_VIEW_PAGE_SIZE } from '@constant/index';
import AddEmergencyPlanModal from '@features/admin/SystemSettings/components/AddEmergencyPlanModal';
import ViewEmergencyPlanModal from '@features/admin/SystemSettings/components/ViewEmergencyPlanModal';
import { combineName } from '@helper/index';
import { useDebounce } from '@hooks/useDebounce';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import { toast } from '@lib/Common/Toast/toast';
import Tooltip from '@lib/Common/Tooltip';
import { useTranslation } from 'react-i18next';

import AssignExistingEmergencyPlanModal from './AssignExistingEmergencyPlanModal';

import type { EmergencyPlanDTO } from '@api/types/emergencyPlan.dto';

type ClientEmergencyPlansSectionProps = {
  clientId: string;
};

const formatClientName = (
  firstName?: string | null,
  lastName?: string | null,
  fallbackId?: string
) => {
  const name = combineName({ names: [firstName, lastName] }).trim();
  if (name && name !== '-') return name;
  return fallbackId ? fallbackId.slice(0, 8) : '';
};

const resolvePlanClientNames = (plan: EmergencyPlanDTO): string[] => {
  if (plan.scope === 'GLOBAL') return [];
  return (plan.clients ?? [])
    .map((client) =>
      formatClientName(client.firstName, client.lastName, client.id)
    )
    .filter(Boolean);
};

const AssignmentCell = ({ plan }: { plan: EmergencyPlanDTO }) => {
  const { t } = useTranslation('systemSettings');

  if (plan.scope === 'GLOBAL') {
    return (
      <span className="truncate text-muted-foreground">
        {t('emergencyPlans.scopeGlobal')}
      </span>
    );
  }

  const names = resolvePlanClientNames(plan);
  if (!names.length) {
    return (
      <span className="truncate text-muted-foreground">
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

const ClientEmergencyPlansSection = ({
  clientId
}: ClientEmergencyPlansSectionProps) => {
  const { t } = useTranslation(['clients', 'systemSettings', 'common']);
  const {
    data: allPlans,
    isLoading,
    isFetching,
    isError,
    dataUpdatedAt
  } = useEmergencyPlans(clientId, true);
  const refreshPlans = useRefreshEmergencyPlans();
  // Only APPROVED plans are current; superseded / withdrawn ones stay hidden.
  const plans = useMemo(
    () => filterCurrentEmergencyPlans(allPlans ?? []),
    [allPlans]
  );
  const { mutateAsync: deletePlan, isPending: isDeleting } =
    useDeleteEmergencyPlan();
  const [isChooserOpen, setIsChooserOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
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
      const haystack = [
        plan.name,
        plan.scope,
        plan.sourceType,
        plan.template?.name ?? '',
        plan.file?.originalFilename ?? '',
        ...resolvePlanClientNames(plan)
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [plans, debouncedSearch]);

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
      ? t('systemSettings:emergencyPlans.sourceForm')
      : t('systemSettings:emergencyPlans.sourceDocument');

  const handleDelete = async (plan: EmergencyPlanDTO) => {
    try {
      await deletePlan(plan.id);
      toast.success(
        t('systemSettings:emergencyPlans.deleted', { name: plan.name })
      );
    } catch {
      toast.error(t('systemSettings:emergencyPlans.deleteFailed'));
    }
  };

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
  };

  return (
    <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h4 className="text-base font-semibold text-foreground">
            {t('form.emergencyPlansTitle')}
          </h4>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('form.emergencyPlansDescription')}
          </p>
        </div>
        <Button
          type="button"
          variant="filled"
          title={t('form.addEmergencyPlan')}
          onClick={() => setIsChooserOpen(true)}
          className="rounded-10px! shrink-0"
        />
      </div>

      <StaleDataIndicator
        dataUpdatedAt={dataUpdatedAt}
        isFetching={isFetching}
        isError={isError}
        onRefresh={refreshPlans}
        className="mb-3"
      />

      <InputField
        type="search"
        placeholder={t('systemSettings:emergencyPlans.searchPlaceholder')}
        value={searchQuery}
        onChange={handleSearchChange}
        parentClassName="mb-3 md:w-72"
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t('common:loading')}</p>
      ) : total === 0 ? (
        <div className="rounded-10px border border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
          {debouncedSearch.trim()
            ? t('systemSettings:emergencyPlans.noSearchResults')
            : t('form.noEmergencyPlans')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-14px border border-border">
          <div className="grid min-w-[720px] grid-cols-[minmax(160px,1.4fr)_minmax(120px,1fr)_100px_140px] gap-3 bg-muted px-4 py-3 text-xs font-semibold text-muted-foreground">
            <span>{t('systemSettings:emergencyPlans.columns.name')}</span>
            <span>{t('systemSettings:emergencyPlans.columns.assignment')}</span>
            <span>{t('systemSettings:emergencyPlans.columns.type')}</span>
            <span className="text-right">
              {t('systemSettings:emergencyPlans.columns.actions')}
            </span>
          </div>
          {pageRows.map((plan) => (
            <div
              key={plan.id}
              className="grid min-w-[720px] grid-cols-[minmax(160px,1.4fr)_minmax(120px,1fr)_100px_140px] items-center gap-3 border-t border-border px-4 py-3 text-sm"
            >
              <span
                className="truncate font-medium text-foreground"
                title={plan.name}
              >
                {plan.name}
              </span>
              <AssignmentCell plan={plan} />
              <span className="text-muted-foreground">{sourceLabel(plan)}</span>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  title={t('systemSettings:emergencyPlans.viewPlan')}
                  onClick={() => setViewPlan(plan)}
                  className="rounded-md! px-2.5! py-1.5! text-xs!"
                />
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
                  aria-label={t('systemSettings:emergencyPlans.delete', {
                    name: plan.name
                  })}
                />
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

      <Modal
        isOpen={isChooserOpen}
        onClose={() => setIsChooserOpen(false)}
        title={t('form.addEmergencyPlan')}
        width="sm"
      >
        <p className="mb-4 text-sm text-muted-foreground">
          {t('form.addEmergencyPlanChooserHint')}
        </p>
        <div className="flex flex-col gap-3">
          <Button
            type="button"
            variant="outline"
            title={t('form.chooseExistingEmergencyPlan')}
            onClick={() => {
              setIsChooserOpen(false);
              setIsAssignOpen(true);
            }}
            className="rounded-10px! w-full justify-center"
          />
          <Button
            type="button"
            variant="filled"
            title={t('form.createNewEmergencyPlan')}
            onClick={() => {
              setIsChooserOpen(false);
              setIsCreateOpen(true);
            }}
            className="rounded-10px! w-full justify-center"
          />
        </div>
      </Modal>

      <AssignExistingEmergencyPlanModal
        isOpen={isAssignOpen}
        onClose={() => setIsAssignOpen(false)}
        clientId={clientId}
      />
      <AddEmergencyPlanModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        defaultClientId={clientId}
      />
      <ViewEmergencyPlanModal
        plan={viewPlan}
        isOpen={Boolean(viewPlan)}
        onClose={() => setViewPlan(null)}
      />
    </div>
  );
};

export default ClientEmergencyPlansSection;
