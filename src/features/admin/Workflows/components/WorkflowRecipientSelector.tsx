import { useMemo, type ReactNode } from 'react';

import { Select, OptionTypeGlobal } from '@lib/Common/Select';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  WORKFLOW_RECIPIENT_ROLE,
  WORKFLOW_RECIPIENT_ROLE_OPTIONS,
  type WorkflowRecipientRole
} from '../constants/workflowRecipients';
import { useWorkflowRecipientUserLists } from '../hooks/useWorkflowRecipientUserLists';

import type { StylesConfig } from 'react-select';

type FieldLabelProps = {
  label: string;
  children: ReactNode;
  hint?: string;
  isRequired?: boolean;
  error?: string;
};

function FieldLabel({
  label,
  children,
  hint,
  isRequired = false,
  error
}: FieldLabelProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-foreground">
        {label}
        {isRequired ? <span className="text-red-500 ml-0.5">*</span> : null}
      </span>
      {children}
      {error ? (
        <p className="text-10px text-red-600 dark:text-red-400 leading-snug">
          {error}
        </p>
      ) : null}
      {hint && !error ? (
        <p className="text-10px text-muted-foreground mt-0.5 leading-snug">
          {hint}
        </p>
      ) : null}
    </label>
  );
}

export type WorkflowRecipientSelectorProps = {
  recipientRoleIds: WorkflowRecipientRole[];
  recipientUserIds: string[];
  onRolesChange: (roles: WorkflowRecipientRole[]) => void;
  onUsersChange: (userIds: string[]) => void;
  multiSelectStyles?: StylesConfig<OptionTypeGlobal, true>;
  inputCls?: string;
  showFieldErrors?: boolean;
};

export default function WorkflowRecipientSelector({
  recipientRoleIds,
  recipientUserIds,
  onRolesChange,
  onUsersChange,
  multiSelectStyles,
  inputCls,
  showFieldErrors = false
}: WorkflowRecipientSelectorProps) {
  const { t } = useTranslation(['workflows', 'common']);
  const { optionsByRole, isLoading, selectedOptionsForIds } =
    useWorkflowRecipientUserLists();

  const roleOptions = useMemo(
    () =>
      WORKFLOW_RECIPIENT_ROLE_OPTIONS.map((option) => ({
        ...option,
        label: t(`recipients.roles.${option.value}`, {
          defaultValue: option.label
        })
      })),
    [t]
  );

  const hasAllUsers = recipientRoleIds.includes(
    WORKFLOW_RECIPIENT_ROLE.ALL_USERS
  );
  const showDspPicker =
    recipientRoleIds.includes(WORKFLOW_RECIPIENT_ROLE.DSP) || hasAllUsers;
  const showAdminPicker =
    recipientRoleIds.includes(WORKFLOW_RECIPIENT_ROLE.ADMIN) || hasAllUsers;
  const roleValue = roleOptions.filter((o) =>
    recipientRoleIds.includes(o.value)
  );
  const hasRecipient =
    recipientRoleIds.length > 0 || recipientUserIds.length > 0;
  const loadingLabel = t('loading');

  return (
    <div className="flex flex-col gap-4">
      <FieldLabel
        label={t('recipients.label')}
        isRequired
        error={
          showFieldErrors && !hasRecipient
            ? t('recipients.selectAtLeastOne')
            : undefined
        }
        hint={
          hasAllUsers ? t('recipients.hintAllUsers') : t('recipients.hintRoles')
        }
      >
        <Select
          placeholder={t('recipients.placeholder')}
          isMulti
          isClearable
          options={roleOptions}
          value={roleValue}
          onChange={(value) => {
            const arr = (value as OptionTypeGlobal[] | null) ?? [];
            const next = arr.map((o) => o.value as WorkflowRecipientRole);
            onRolesChange(next);
          }}
          StylesConfig={multiSelectStyles}
          parentClassName="!gap-0 w-full"
        />
      </FieldLabel>

      {showDspPicker && (
        <FieldLabel label={t('recipients.dspUsersOptional')}>
          <Select
            placeholder={
              isLoading ? loadingLabel : t('recipients.selectDspUsers')
            }
            isMulti
            isClearable
            isDisabled={isLoading}
            options={optionsByRole.DSP}
            value={selectedOptionsForIds(recipientUserIds, 'DSP').filter((o) =>
              optionsByRole.DSP.some((opt) => opt.value === o.value)
            )}
            onChange={(value) => {
              const selected =
                (value as OptionTypeGlobal[] | null)?.map((o) => o.value) ?? [];
              const otherRoleUserIds = recipientUserIds.filter(
                (id) => !optionsByRole.DSP.some((o) => o.value === id)
              );
              onUsersChange([...otherRoleUserIds, ...selected]);
            }}
            StylesConfig={multiSelectStyles}
            parentClassName="!gap-0 w-full"
          />
        </FieldLabel>
      )}

      {showAdminPicker && (
        <FieldLabel label={t('recipients.adminUsersOptional')}>
          <Select
            placeholder={
              isLoading ? loadingLabel : t('recipients.selectAdminUsers')
            }
            isMulti
            isClearable
            isDisabled={isLoading}
            options={optionsByRole.ADMIN}
            value={selectedOptionsForIds(recipientUserIds, 'ADMIN').filter(
              (o) => optionsByRole.ADMIN.some((opt) => opt.value === o.value)
            )}
            onChange={(value) => {
              const selected =
                (value as OptionTypeGlobal[] | null)?.map((o) => o.value) ?? [];
              const otherRoleUserIds = recipientUserIds.filter(
                (id) => !optionsByRole.ADMIN.some((o) => o.value === id)
              );
              onUsersChange([...otherRoleUserIds, ...selected]);
            }}
            StylesConfig={multiSelectStyles}
            parentClassName="!gap-0 w-full"
          />
        </FieldLabel>
      )}

      {hasAllUsers && recipientUserIds.length === 0 && (
        <p
          className={clsx(
            'text-10px text-muted-foreground leading-snug',
            inputCls && 'mt-0'
          )}
        >
          {t('recipients.allUsersMessage')}
        </p>
      )}
    </div>
  );
}
