import { useMemo } from 'react';

import { PaginatedData } from '@api/types';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { combineName } from '@helper/index';
import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

interface IncidentQueueFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  severityFilter: OptionTypeGlobal | null;
  onSeverityChange: (value: OptionTypeGlobal | null) => void;
  statusFilter: OptionTypeGlobal | null;
  onStatusChange: (value: OptionTypeGlobal | null) => void;
  dspFilter: OptionTypeGlobal | null;
  onDspChange: (value: OptionTypeGlobal | null) => void;
}

export const IncidentQueueFilters = ({
  searchQuery,
  onSearchChange,
  severityFilter,
  onSeverityChange,
  statusFilter,
  onStatusChange,
  dspFilter,
  onDspChange
}: IncidentQueueFiltersProps) => {
  const { t } = useTranslation('aiAssist');

  const severityOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('queue.filterAllSeverities'), value: 'all' },
      { label: t('incidentFilters.severityLow'), value: 'Low' },
      { label: t('incidentFilters.severityMedium'), value: 'Medium' },
      { label: t('incidentFilters.severityHigh'), value: 'High' },
      { label: t('incidentFilters.severityCritical'), value: 'Critical' }
    ],
    [t]
  );

  const incidentStatusOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('queue.filterAllStatuses'), value: 'all' },
      { label: t('queue.awaitingReview'), value: 'Awaiting Review' },
      { label: t('queue.inReview'), value: 'In Review' },
      { label: t('incidentFilters.statusReviewed'), value: 'Reviewed' },
      { label: t('incidentFilters.statusDismissed'), value: 'Dismissed' }
    ],
    [t]
  );

  const { data: dspData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 500,
    page: 1
  });

  const dspOptions = useMemo(() => {
    const rows = (dspData as PaginatedData<UserDTO> | undefined)?.rows ?? [];
    return [
      { label: t('queue.filterAllDsps'), value: 'all' },
      ...rows
        .filter((u) => u.id)
        .map((u) => ({
          label: combineName({ names: [u.firstName, u.lastName] }),
          value: u.id as string
        }))
    ];
  }, [dspData, t]);

  return (
    <div className="relative z-20 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <InputField
          type="text"
          placeholder={t('incidentFilters.searchPlaceholder')}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          icon="search"
          iconFirst
          iconClassName="text-muted-foreground"
          parentClassName="w-full min-w-0 md:min-w-[200px] md:flex-1"
          inputClassName="min-h-0! rounded-md! py-2!"
        />
        <Select
          name="severity"
          value={severityFilter}
          onChange={(val) => {
            const selectedOption = severityOptions.find(
              (opt) => opt.value === (val as OptionTypeGlobal)?.value
            );
            onSeverityChange(selectedOption || severityOptions[0]);
          }}
          options={severityOptions}
          placeholder={t('incidentFilters.severity')}
          parentClassName="w-full md:w-auto md:min-w-[160px]"
          portalRootId
        />
        <Select
          name="status"
          value={statusFilter}
          onChange={(val) => {
            const selectedOption = incidentStatusOptions.find(
              (opt) => opt.value === (val as OptionTypeGlobal)?.value
            );
            onStatusChange(selectedOption || incidentStatusOptions[0]);
          }}
          options={incidentStatusOptions}
          placeholder={t('incidentFilters.status')}
          parentClassName="w-full md:w-auto md:min-w-[160px]"
          portalRootId
        />
        <Select
          name="dsp"
          value={dspFilter}
          onChange={(val) => {
            const selectedOption = dspOptions.find(
              (opt) => opt.value === (val as OptionTypeGlobal)?.value
            );
            onDspChange(selectedOption || dspOptions[0]);
          }}
          options={dspOptions}
          placeholder={t('incidentFilters.dsp')}
          parentClassName="w-full md:w-auto md:!min-w-[160px]"
          portalRootId
        />
      </div>
    </div>
  );
};
