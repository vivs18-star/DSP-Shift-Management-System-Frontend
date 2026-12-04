import { useMemo } from 'react';

import { PaginatedData } from '@api/types';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { combineName } from '@helper/index';
import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

interface QueueFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: OptionTypeGlobal | null;
  onStatusChange: (value: OptionTypeGlobal | null) => void;
  confidenceFilter: OptionTypeGlobal | null;
  onConfidenceChange: (value: OptionTypeGlobal | null) => void;
  dspFilter: OptionTypeGlobal | null;
  onDspChange: (value: OptionTypeGlobal | null) => void;
}

export const QueueFilters = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  confidenceFilter,
  onConfidenceChange,
  dspFilter,
  onDspChange
}: QueueFiltersProps) => {
  const { t } = useTranslation('aiAssist');

  const allDspOption = useMemo<OptionTypeGlobal>(
    () => ({ label: t('queue.filterAllDsps'), value: 'all' }),
    [t]
  );

  const statusOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('queue.filterAllStatuses'), value: 'all' },
      { label: t('statusValues.awaiting_review'), value: 'Awaiting Review' },
      { label: t('statusValues.unresolved'), value: 'Unresolved' },
      { label: t('statusValues.in_review'), value: 'In Review' },
      { label: t('docFilters.statusRejected'), value: 'Rejected' }
    ],
    [t]
  );

  const confidenceOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('queue.filterAllConfidence'), value: 'all' },
      { label: t('confidenceValues.high'), value: 'High' },
      { label: t('confidenceValues.medium'), value: 'Medium' },
      { label: t('confidenceValues.low'), value: 'Low' }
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
      allDspOption,
      ...rows
        .filter((u) => u.id)
        .map((u) => ({
          label: combineName({ names: [u.firstName, u.lastName] }),
          value: u.id as string
        }))
    ];
  }, [allDspOption, dspData]);

  return (
    <div className="relative z-20 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <InputField
          type="text"
          placeholder={t('docFilters.searchPlaceholder')}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          icon="search"
          iconFirst
          iconClassName="text-muted-foreground"
          parentClassName="w-full min-w-0 md:min-w-[200px] md:flex-1"
          inputClassName="min-h-0! rounded-md! py-2!"
        />
        <Select
          name="status"
          value={statusFilter}
          onChange={(val) => {
            const selectedOption = statusOptions.find(
              (opt) => opt.value === (val as OptionTypeGlobal)?.value
            );
            onStatusChange(selectedOption || statusOptions[0]);
          }}
          options={statusOptions}
          placeholder={t('docFilters.statusPlaceholder')}
          parentClassName="w-full md:w-auto md:min-w-[160px]"
          portalRootId
        />
        <Select
          name="confidence"
          value={confidenceFilter}
          onChange={(val) => {
            const selectedOption = confidenceOptions.find(
              (opt) => opt.value === (val as OptionTypeGlobal)?.value
            );
            onConfidenceChange(selectedOption || confidenceOptions[0]);
          }}
          options={confidenceOptions}
          placeholder={t('docFilters.confidencePlaceholder')}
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
          placeholder={t('docFilters.dspPlaceholder')}
          parentClassName="w-full md:w-auto md:!min-w-[160px]"
          portalRootId
        />
      </div>
    </div>
  );
};
