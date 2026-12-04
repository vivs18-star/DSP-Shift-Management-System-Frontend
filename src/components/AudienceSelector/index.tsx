import { useEffect, useMemo, useState } from 'react';

import { useGetGroupList } from '@api/group';
import { RoleDto } from '@api/repositories/roles';
import { useGetRoles } from '@api/roles';
import { GroupDTO } from '@api/types/group.dto';
import { UserDTO, USER_ROLE } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

export type AudienceSpecificType = 'USER' | 'ROLE' | 'GROUP';

export interface AudienceValue {
  targetAllUsers: boolean;
  userIds: string[];
  roleIds: string[];
  groupIds: string[];
}

interface AudienceSelectorProps {
  value: AudienceValue;
  onChange: (value: AudienceValue) => void;
  error?: string;
}

function inferSpecificType(value: AudienceValue): AudienceSpecificType | null {
  if (value.userIds.length > 0) return 'USER';
  if (value.roleIds.length > 0) return 'ROLE';
  if (value.groupIds.length > 0) return 'GROUP';
  return null;
}

const AudienceSelector: React.FC<AudienceSelectorProps> = ({
  value,
  onChange,
  error
}) => {
  const { t } = useTranslation('announcements');
  const [specificType, setSpecificType] = useState<AudienceSpecificType>(
    () => inferSpecificType(value) ?? 'USER'
  );

  useEffect(() => {
    if (value.targetAllUsers) return;
    const inferred = inferSpecificType(value);
    if (inferred) setSpecificType(inferred);
  }, [value.targetAllUsers, value.userIds, value.roleIds, value.groupIds]);

  const { data: usersData, isLoading: isLoadingUsers } =
    useGetUserList<UserDTO>({
      page: 1,
      limit: 200,
      excludeSelf: 'false'
    });
  const { data: rolesData, isLoading: isLoadingRoles } = useGetRoles();
  const { data: groupsData, isLoading: isLoadingGroups } = useGetGroupList({
    page: 1,
    limit: 100,
    status: 'active'
  });

  const userOptions: OptionTypeGlobal[] = useMemo(() => {
    const rows = Array.isArray(usersData)
      ? (usersData as unknown as UserDTO[])
      : ((usersData?.rows ?? []) as UserDTO[]);
    return rows.map((u) => ({
      value: u.id,
      label: `${u.firstName} ${u.lastName}${u.email ? ` (${u.email})` : ''}`
    }));
  }, [usersData]);

  const roleOptions: OptionTypeGlobal[] = useMemo(() => {
    const roles = (rolesData?.data ?? []) as RoleDto[];
    return roles
      .filter((r) => r.slug !== USER_ROLE.SUPERADMIN)
      .map((r) => ({ value: r.id, label: r.name }));
  }, [rolesData]);

  const groupOptions: OptionTypeGlobal[] = useMemo(() => {
    const rows = (groupsData?.rows ?? []) as GroupDTO[];
    return rows.map((g) => ({ value: g.id as string, label: g.name ?? '' }));
  }, [groupsData]);

  const typeOptions: OptionTypeGlobal[] = useMemo(
    () => [
      { value: 'USER', label: t('form.audienceTypeUser') },
      { value: 'ROLE', label: t('form.audienceTypeRole') },
      { value: 'GROUP', label: t('form.audienceTypeGroup') }
    ],
    [t]
  );

  const hasAudience =
    value.targetAllUsers ||
    value.userIds.length > 0 ||
    value.roleIds.length > 0 ||
    value.groupIds.length > 0;

  const handleSpecificTypeChange = (nextType: AudienceSpecificType) => {
    setSpecificType(nextType);
    onChange({
      targetAllUsers: false,
      userIds: [],
      roleIds: [],
      groupIds: []
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="text-muted-foreground text-sm font-medium mb-2 block leading-5">
          {t('form.audience')}
          <span className="text-red-500 ml-1">*</span>
        </label>

        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
            <input
              type="radio"
              name="announcement-audience-mode"
              className="w-4 h-4 accent-primary"
              checked={value.targetAllUsers}
              onChange={() =>
                onChange({
                  targetAllUsers: true,
                  userIds: [],
                  roleIds: [],
                  groupIds: []
                })
              }
            />
            {t('form.audienceAllUsers')}
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
            <input
              type="radio"
              name="announcement-audience-mode"
              className="w-4 h-4 accent-primary"
              checked={!value.targetAllUsers}
              onChange={() => {
                setSpecificType('USER');
                onChange({
                  targetAllUsers: false,
                  userIds: [],
                  roleIds: [],
                  groupIds: []
                });
              }}
            />
            {t('form.audienceSpecific')}
          </label>
        </div>

        {error && !hasAudience && (
          <p className="text-10px text-red-600 dark:text-red-400 mt-1.5">
            {error}
          </p>
        )}
      </div>

      {!value.targetAllUsers && (
        <div className="flex flex-col gap-4 pl-1 border-l-2 border-border ml-1.5">
          <div className="pl-4">
            <label className="text-muted-foreground text-xs font-medium mb-1.5 block">
              {t('form.audienceType')}
            </label>
            <Select
              options={typeOptions}
              value={
                typeOptions.find((o) => o.value === specificType) ??
                typeOptions[0]
              }
              onChange={(val) => {
                const next = (val as OptionTypeGlobal | null)?.value as
                  | AudienceSpecificType
                  | undefined;
                if (next) handleSpecificTypeChange(next);
              }}
              placeholder={t('form.audienceTypePlaceholder')}
              parentClassName="!gap-0 w-full"
            />
          </div>

          {specificType === 'USER' ? (
            <div className="pl-4">
              <label className="text-muted-foreground text-xs font-medium mb-1.5 block">
                {t('form.audienceUsers')}
              </label>
              <Select
                isMulti
                isClearable
                isLoading={isLoadingUsers}
                placeholder={t('form.audienceUsersPlaceholder')}
                options={userOptions}
                value={userOptions.filter((o) =>
                  value.userIds.includes(o.value)
                )}
                onChange={(val) => {
                  const ids =
                    (val as OptionTypeGlobal[] | null)?.map((o) => o.value) ??
                    [];
                  onChange({
                    targetAllUsers: false,
                    userIds: ids,
                    roleIds: [],
                    groupIds: []
                  });
                }}
                parentClassName="!gap-0 w-full"
              />
            </div>
          ) : null}

          {specificType === 'ROLE' ? (
            <div className="pl-4">
              <label className="text-muted-foreground text-xs font-medium mb-1.5 block">
                {t('form.audienceRoles')}
              </label>
              <Select
                isMulti
                isClearable
                isLoading={isLoadingRoles}
                placeholder={t('form.audienceRolesPlaceholder')}
                options={roleOptions}
                value={roleOptions.filter((o) =>
                  value.roleIds.includes(o.value)
                )}
                onChange={(val) => {
                  const ids =
                    (val as OptionTypeGlobal[] | null)?.map((o) => o.value) ??
                    [];
                  onChange({
                    targetAllUsers: false,
                    userIds: [],
                    roleIds: ids,
                    groupIds: []
                  });
                }}
                parentClassName="!gap-0 w-full"
              />
            </div>
          ) : null}

          {specificType === 'GROUP' ? (
            <div className="pl-4">
              <label className="text-muted-foreground text-xs font-medium mb-1.5 block">
                {t('form.audienceGroups')}
              </label>
              <Select
                isMulti
                isClearable
                isLoading={isLoadingGroups}
                placeholder={t('form.audienceGroupsPlaceholder')}
                options={groupOptions}
                value={groupOptions.filter((o) =>
                  value.groupIds.includes(o.value)
                )}
                onChange={(val) => {
                  const ids =
                    (val as OptionTypeGlobal[] | null)?.map((o) => o.value) ??
                    [];
                  onChange({
                    targetAllUsers: false,
                    userIds: [],
                    roleIds: [],
                    groupIds: ids
                  });
                }}
                parentClassName="!gap-0 w-full"
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default AudienceSelector;
