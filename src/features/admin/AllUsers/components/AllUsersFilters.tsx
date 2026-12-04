import { useMemo } from 'react';

import { RoleDto } from '@api/repositories/roles';
import { useGetRoles } from '@api/roles';
import { ROLE_NAMES, USER_ROLE } from '@api/types/user.dto';
import { USER_STATUS } from '@constant/index';
import { formatRoleDisplayName } from '@helper/index';
import InputField from '@lib/Common/Input';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { currentUser } from '@redux/ducks/user';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

interface AllUsersFiltersProps {
  searchQuery: string;
  onSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  roleFilter: string;
  onRoleChange: (val: OptionTypeGlobal | null) => void;
  statusFilter: string;
  onStatusChange: (val: OptionTypeGlobal | null) => void;
  dspFilter: string;
  onDspChange: (val: OptionTypeGlobal | null) => void;
  dspOptions: { label: string; value: string }[];
  hideRoleFilter?: boolean;
}

const AllUsersFilters: React.FC<AllUsersFiltersProps> = ({
  searchQuery,
  onSearchChange,
  roleFilter,
  onRoleChange,
  statusFilter,
  onStatusChange,
  dspFilter,
  onDspChange,
  dspOptions,
  hideRoleFilter = false
}) => {
  const { t } = useTranslation('allUsers');
  const { data: rolesData } = useGetRoles();
  const user = useSelector(currentUser);
  const currentUserRole = user?.role?.slug || '';

  const hardcodedRoleOptions = Object.entries(ROLE_NAMES)
    .filter(([key]) => {
      if (key === USER_ROLE.CARE_COORDINATOR) return false;
      if (
        key === USER_ROLE.SUPERADMIN &&
        currentUserRole !== USER_ROLE.SUPERADMIN
      )
        return false;
      return true;
    })
    .map(([key, label]) => ({ label, value: key }));

  const customRoleOptions = (rolesData?.data ?? [])
    .filter((role: RoleDto) => !role.isSystem)
    .map((role: RoleDto) => ({
      label: formatRoleDisplayName(role.name, role.slug),
      value: role.slug
    }));

  const roleOptions = useMemo(
    () => [
      { label: t('allRoles'), value: '' },
      ...hardcodedRoleOptions,
      ...customRoleOptions
    ],
    [t, hardcodedRoleOptions, customRoleOptions]
  );

  const statusOptions = useMemo(
    () => [
      { label: t('allStatuses'), value: '' },
      { label: t('statusActive'), value: USER_STATUS.ACTIVE },
      { label: t('statusInactive'), value: USER_STATUS.INACTIVE },
      { label: t('statusInvited'), value: USER_STATUS.INVITED }
    ],
    [t]
  );

  return (
    <div className="flex flex-wrap items-center gap-4 w-full">
      <div className="flex-1 min-w-75">
        <InputField
          type="Search"
          placeholder={t('searchByNameEmail')}
          icon="search"
          iconFirst
          iconClassName="text-muted-foreground"
          onChange={onSearchChange}
          value={searchQuery}
          parentClassName="w-full"
          className="rounded-xl!"
        />
      </div>
      {!hideRoleFilter ? (
        <div className="w-50">
          <Select
            options={roleOptions}
            value={roleOptions.find((opt) => opt.value === roleFilter)}
            onChange={(val) => onRoleChange(val as OptionTypeGlobal | null)}
            placeholder={t('allRoles')}
            className="rounded-xl!"
            parentClassName="!gap-0"
          />
        </div>
      ) : null}
      <div className="w-45">
        <Select
          options={statusOptions}
          value={statusOptions.find((opt) => opt.value === statusFilter)}
          onChange={(val) => onStatusChange(val as OptionTypeGlobal | null)}
          placeholder={t('allStatuses')}
          className="rounded-xl!"
          parentClassName="!gap-0"
        />
      </div>
      {roleFilter === 'DSP' && (
        <div className="w-45">
          <Select
            options={dspOptions}
            value={dspOptions.find((opt) => opt.value === dspFilter)}
            onChange={(val) => onDspChange(val as OptionTypeGlobal | null)}
            placeholder={t('allDsps')}
            className="rounded-xl!"
            parentClassName="!gap-0"
          />
        </div>
      )}
    </div>
  );
};

export default AllUsersFilters;
