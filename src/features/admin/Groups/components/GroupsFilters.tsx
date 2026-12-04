import { useMemo } from 'react';

import InputField from '@lib/Common/Input';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

interface GroupsFiltersProps {
  searchQuery: string;
  onSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  statusFilter: string;
  onStatusChange: (val: OptionTypeGlobal | null) => void;
}

const GroupsFilters: React.FC<GroupsFiltersProps> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange
}) => {
  const { t } = useTranslation('groups');

  const statusOptions = useMemo(
    () => [
      { label: t('allStatus'), value: '' },
      { label: t('statusActive'), value: 'active' },
      { label: t('statusInactive'), value: 'inactive' }
    ],
    [t]
  );

  return (
    <div className="flex flex-wrap items-center gap-4 w-full">
      <div className="flex-1 min-w-75">
        <InputField
          type="search"
          placeholder={t('searchGroups')}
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
          options={statusOptions}
          value={statusOptions.find((opt) => opt.value === statusFilter)}
          onChange={(val) => onStatusChange(val as OptionTypeGlobal | null)}
          placeholder={t('allStatus')}
          className="rounded-xl!"
          parentClassName="!gap-0"
        />
      </div>
    </div>
  );
};

export default GroupsFilters;
