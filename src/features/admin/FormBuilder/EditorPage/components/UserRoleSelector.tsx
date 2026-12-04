import { useEffect, useMemo, useState } from 'react';

import { useGetPatientList } from '@api/patient';
import { useGetRoles } from '@api/roles';
import { USER_ROLE, type UserDTO } from '@api/types/user.dto';
import { useGetManyUserByIds, useGetUserList } from '@api/user';
import Select from '@lib/Common/Select';

import { formatRoleDisplayName } from '@/helper/roleDisplayName';

import {
  isClientAudienceTemplateType,
  isEmergencyPlanTemplateType,
  supportsSelectableClientAudience,
  type FormTemplateTargetAudience,
  type FormTemplateType
} from '../../api/types';

import type { RoleDto } from '@api/repositories/roles';
import type { IPatient } from '@api/types/patient.dto';
import type { MultiValue } from 'react-select';

type SelectOption = { label: string; value: string };
type RoleOption = SelectOption & { category: string; slug: string };

const normalizeClientList = (value: unknown): IPatient[] => {
  if (Array.isArray(value)) return value as IPatient[];
  if (!value || typeof value !== 'object') return [];
  const obj = value as { data?: unknown; rows?: unknown };
  if (Array.isArray(obj.data)) return obj.data as IPatient[];
  if (Array.isArray(obj.rows)) return obj.rows as IPatient[];
  return [];
};

interface RoleSelectionFieldProps {
  userRoles: string[];
  templateType?: FormTemplateType;
  disabled?: boolean;
  onChange: (userRoles: string[]) => void;
  onTargetEntityIdsChange: (targetEntityIds: string[]) => void;
}

interface UserRoleSelectorProps {
  templateType?: FormTemplateType;
  targetAudience: FormTemplateTargetAudience;
  userRoles: string[];
  targetEntityIds: string[];
  disabled?: boolean;
  onTargetAudienceChange: (targetAudience: FormTemplateTargetAudience) => void;
  onChange: (userRoles: string[]) => void;
  onSelectedRoleUserCountChange?: (count: number | undefined) => void;
  onTargetAllEntitiesChange: (targetAllEntities: boolean) => void;
  onTargetEntityIdsChange: (targetEntityIds: string[]) => void;
}

const pluralizeRoleName = (roleName: string) => {
  if (!roleName) return 'Users';
  return roleName.endsWith('s') ? roleName : `${roleName}s`;
};

const useRoleOptions = () => {
  const { data: rolesData, isLoading } = useGetRoles();

  const roleOptions = useMemo<RoleOption[]>(() => {
    return (rolesData?.data ?? [])
      .filter((role: RoleDto) => role.slug !== USER_ROLE.SUPERADMIN)
      .map((role: RoleDto) => ({
        label: formatRoleDisplayName(role.name, role.slug),
        value: role.id,
        category: role.isSystem || role.is_system ? 'SYSTEM' : role.category,
        slug: role.slug
      }));
  }, [rolesData]);

  return { roleOptions, isLoading };
};

export const RoleSelectionField = ({
  userRoles,
  templateType = 'GENERIC_FORM',
  disabled = false,
  onChange,
  onTargetEntityIdsChange
}: RoleSelectionFieldProps) => {
  const { roleOptions, isLoading } = useRoleOptions();
  const isClientAudience = isClientAudienceTemplateType(templateType);

  if (isClientAudience) {
    return (
      <div>
        <label className="block text-xs text-muted-foreground mb-1">
          Role Selection
        </label>
        <div className="min-h-[42px] rounded-10px border border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          Not required for Care Supports or Emergency Plan templates
        </div>
      </div>
    );
  }

  const selectedRoleOption =
    roleOptions.find((option) => option.value === userRoles[0]) ?? null;

  return (
    <div>
      <label className="block text-xs text-muted-foreground mb-1">
        Role Selection
      </label>
      <Select
        placeholder="Select role..."
        isClearable
        isDisabled={disabled}
        isLoading={isLoading}
        options={roleOptions}
        value={selectedRoleOption}
        portalRootId
        formatOptionLabel={(option) => (
          <div className="flex items-center justify-between gap-3">
            <span>{option.label}</span>
            <span className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
              {option.category.replace('_', ' ')}
            </span>
          </div>
        )}
        onChange={(value) => {
          const option = value as RoleOption | null;
          onChange(option?.value ? [option.value] : []);
          onTargetEntityIdsChange([]);
        }}
        className="w-full"
      />
      {userRoles.length === 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          Select a role before choosing the target audience.
        </p>
      )}
    </div>
  );
};

const UserRoleSelector = ({
  templateType = 'GENERIC_FORM',
  targetAudience,
  userRoles,
  targetEntityIds,
  disabled = false,
  onTargetAudienceChange,
  onSelectedRoleUserCountChange,
  onTargetAllEntitiesChange,
  onTargetEntityIdsChange
}: UserRoleSelectorProps) => {
  const [userSearch, setUserSearch] = useState('');
  const { roleOptions } = useRoleOptions();
  const selectedRole = roleOptions.find(
    (option) => option.value === userRoles[0]
  );
  const selectedRoleLabel = selectedRole?.label ?? 'selected role';
  const selectedRolePlural = pluralizeRoleName(selectedRoleLabel);
  const selectedRoleId = selectedRole?.value;
  const isEmergencyPlanTemplate = isEmergencyPlanTemplateType(templateType);
  const isCarePlanTemplate = supportsSelectableClientAudience(templateType);
  const isClientAudience = isClientAudienceTemplateType(templateType);
  const isSpecificAudience = targetAudience === 'INDIVIDUAL_USER';

  const { data: usersData, isLoading: isUsersLoading } =
    useGetUserList<UserDTO>({
      page: 1,
      limit: 50,
      search: userSearch,
      excludeSelf: 'false',
      roleId: selectedRoleId
    });

  const { data: clientsData, isLoading: isClientsLoading } = useGetPatientList(
    isCarePlanTemplate
      ? {
          page: 1,
          limit: 100,
          search: userSearch,
          columns: ['id', 'firstName', 'lastName']
        }
      : undefined
  );

  useEffect(() => {
    if (isEmergencyPlanTemplate) {
      onSelectedRoleUserCountChange?.(undefined);
      return;
    }
    if (isCarePlanTemplate) {
      const clients = normalizeClientList(clientsData);
      onSelectedRoleUserCountChange?.(clients.length);
      return;
    }
    if (!selectedRoleId) {
      onSelectedRoleUserCountChange?.(undefined);
      return;
    }
    onSelectedRoleUserCountChange?.(usersData?.total);
  }, [
    clientsData,
    isCarePlanTemplate,
    isEmergencyPlanTemplate,
    onSelectedRoleUserCountChange,
    selectedRoleId,
    usersData?.total
  ]);

  const { data: selectedUsersData } = useGetManyUserByIds(
    {
      ids: targetEntityIds,
      columns: ['id', 'firstName', 'lastName', 'email']
    },
    targetEntityIds.length > 0
  );

  const userOptions = useMemo<SelectOption[]>(() => {
    if (isCarePlanTemplate) {
      const clients = normalizeClientList(clientsData);
      return clients.map((client) => {
        const name =
          `${client.firstName ?? ''} ${client.lastName ?? ''}`.trim();
        return {
          label: name || client.id,
          value: client.id
        };
      });
    }

    const rows = usersData?.rows ?? [];
    const selectedRows = selectedUsersData ?? [];
    const byId = new Map<string, UserDTO>();

    [...rows, ...selectedRows].forEach((user) => {
      if (!user.id) return;
      if (!selectedRoleId || user.role?.id === selectedRoleId) {
        byId.set(user.id, user as UserDTO);
      }
    });

    return Array.from(byId.values()).map((user) => {
      const name = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();
      return {
        label: `${name || user.email} (${user.email})`,
        value: user.id
      };
    });
  }, [
    clientsData,
    isCarePlanTemplate,
    selectedRoleId,
    selectedUsersData,
    usersData
  ]);

  const selectedUserOptions = targetEntityIds.map((id) => {
    return (
      userOptions.find((option) => option.value === id) ?? {
        value: id,
        label: id
      }
    );
  });

  if (isEmergencyPlanTemplate) {
    return (
      <div className="flex h-full flex-col rounded-lg border border-border bg-muted/20 p-3">
        <div className="mb-2">
          <p className="text-xs font-medium text-muted-foreground mb-1">
            Target Audience
          </p>
          <p className="text-sm font-medium text-foreground">All clients</p>
        </div>
        <p className="text-sm text-muted-foreground">
          Emergency Plan forms are org-wide templates. Assign specific clients
          when creating the emergency plan in System Settings or on the client
          profile — not on this form.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col rounded-lg border border-border bg-muted/20 p-3">
      <div className="mb-3">
        <p className="text-xs font-medium text-muted-foreground mb-1">
          Target Audience
        </p>
        <p className="text-sm text-foreground">
          Choose who this template should be available for.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-xs text-foreground">
          <input
            type="radio"
            checked={!isSpecificAudience}
            disabled={disabled || (!selectedRoleId && !isClientAudience)}
            onChange={() => {
              onTargetAudienceChange('USER_ROLES');
              onTargetAllEntitiesChange(true);
              onTargetEntityIdsChange([]);
            }}
          />
          {isCarePlanTemplate ? 'All Clients' : `All ${selectedRolePlural}`}
        </label>
        <label className="flex items-center gap-2 text-xs text-foreground">
          <input
            type="radio"
            checked={isSpecificAudience}
            disabled={disabled || (!selectedRoleId && !isClientAudience)}
            onChange={() => {
              onTargetAudienceChange('INDIVIDUAL_USER');
              onTargetAllEntitiesChange(false);
            }}
          />
          {isCarePlanTemplate
            ? 'Specific Clients'
            : `Specific ${selectedRolePlural}`}
        </label>
      </div>

      <Select
        placeholder={
          isCarePlanTemplate
            ? 'Select clients...'
            : selectedRoleId
              ? `Select ${selectedRolePlural.toLowerCase()}...`
              : 'Select a role first...'
        }
        isMulti
        isClearable
        isDisabled={
          disabled ||
          (!isCarePlanTemplate && !selectedRoleId) ||
          !isSpecificAudience
        }
        isLoading={isCarePlanTemplate ? isClientsLoading : isUsersLoading}
        options={userOptions}
        value={selectedUserOptions}
        portalRootId
        onInputChange={(value, meta) => {
          if (meta.action === 'input-change') setUserSearch(value);
        }}
        onChange={(value: MultiValue<SelectOption>) => {
          onTargetEntityIdsChange(value.map((option) => option.value));
        }}
        className="mt-3 w-full"
      />

      {isSpecificAudience && targetEntityIds.length === 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          Select at least one user from the selected role.
        </p>
      )}
    </div>
  );
};

export default UserRoleSelector;
