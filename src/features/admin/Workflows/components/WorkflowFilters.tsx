import { useMemo } from 'react';

import InputField from '@lib/Common/Input';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import { WORKFLOW_TARGET_OPTIONS } from '../constants/workflowTargets';
import { WORKFLOW_TRIGGER_OPTIONS } from '../constants/workflowTriggers';

interface WorkflowFiltersProps {
  searchQuery: string;
  onSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  statusFilter: string;
  onStatusChange: (val: OptionTypeGlobal | null) => void;
  targetFilter: string;
  onTargetChange: (val: OptionTypeGlobal | null) => void;
  triggerFilter: string;
  onTriggerChange: (val: OptionTypeGlobal | null) => void;
}

const WorkflowFilters: React.FC<WorkflowFiltersProps> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  targetFilter,
  onTargetChange,
  triggerFilter,
  onTriggerChange
}) => {
  const { t } = useTranslation('workflows');

  const statusOptions = useMemo(
    () => [
      { label: t('filters.allStatuses'), value: '' },
      { label: t('filters.statusDraft'), value: 'DRAFT' },
      { label: t('filters.statusActive'), value: 'ACTIVE' },
      { label: t('filters.statusInactive'), value: 'INACTIVE' }
    ],
    [t]
  );

  const targetOptions = useMemo(
    () => [
      { label: t('filters.allObjects'), value: '' },
      ...WORKFLOW_TARGET_OPTIONS.map((option) => ({
        ...option,
        label: t(`targets.${option.value}`, { defaultValue: option.label })
      }))
    ],
    [t]
  );

  const triggerOptions = useMemo(
    () => [
      { label: t('filters.allTriggers'), value: '' },
      ...WORKFLOW_TRIGGER_OPTIONS.map((option) => ({
        ...option,
        label: t(`triggers.${option.value}`, { defaultValue: option.label })
      }))
    ],
    [t]
  );

  return (
    <div className="flex flex-wrap items-center gap-4 w-full">
      <div className="flex-1 min-w-75">
        <InputField
          type="search"
          placeholder={t('filters.searchPlaceholder')}
          icon="search"
          iconFirst
          iconClassName="text-muted-foreground"
          onChange={onSearchChange}
          value={searchQuery}
          parentClassName="w-full"
          className="rounded-xl!"
        />
      </div>
      <div className="w-45">
        <Select
          options={targetOptions}
          value={targetOptions.find((opt) => opt.value === targetFilter)}
          onChange={(val) => onTargetChange(val as OptionTypeGlobal | null)}
          placeholder={t('filters.allObjects')}
          className="rounded-xl!"
          parentClassName="!gap-0"
        />
      </div>
      <div className="w-45">
        <Select
          options={triggerOptions}
          value={triggerOptions.find((opt) => opt.value === triggerFilter)}
          onChange={(val) => onTriggerChange(val as OptionTypeGlobal | null)}
          placeholder={t('filters.allTriggers')}
          className="rounded-xl!"
          parentClassName="!gap-0"
        />
      </div>
      <div className="w-45">
        <Select
          options={statusOptions}
          value={statusOptions.find((opt) => opt.value === statusFilter)}
          onChange={(val) => onStatusChange(val as OptionTypeGlobal | null)}
          placeholder={t('filters.allStatuses')}
          className="rounded-xl!"
          parentClassName="!gap-0"
        />
      </div>
    </div>
  );
};

export default WorkflowFilters;
