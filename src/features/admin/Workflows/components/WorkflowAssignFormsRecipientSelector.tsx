import { useMemo, type ReactNode } from 'react';

import { Select, OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import {
  WORKFLOW_ASSIGN_FORMS_ALL,
  WORKFLOW_ASSIGN_FORMS_ALL_LABELS,
  WORKFLOW_ASSIGN_FORMS_ROLE,
  WORKFLOW_ASSIGN_FORMS_ROLE_OPTIONS,
  type WorkflowAssignFormsRole
} from '../constants/assignFormsRecipients';
import { useWorkflowRecipientUserLists } from '../hooks/useWorkflowRecipientUserLists';

import type { StylesConfig } from 'react-select';

type FieldLabelProps = {
  label: string;
  children: ReactNode;
  hint?: string;
};

function FieldLabel({ label, children, hint }: FieldLabelProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-foreground">{label}</span>
      {children}
      {hint ? (
        <p className="text-10px text-muted-foreground mt-0.5 leading-snug">
          {hint}
        </p>
      ) : null}
    </label>
  );
}

function roleOptionsKey(
  role: WorkflowAssignFormsRole
): keyof ReturnType<typeof useWorkflowRecipientUserLists>['optionsByRole'] {
  if (role === WORKFLOW_ASSIGN_FORMS_ROLE.ADMIN) return 'ADMIN';
  if (role === WORKFLOW_ASSIGN_FORMS_ROLE.CARE_COORDINATOR) {
    return 'CARE_COORDINATOR';
  }
  return 'DSP';
}

function buildRoleUserOptions(
  _role: WorkflowAssignFormsRole,
  userOptions: OptionTypeGlobal[],
  allLabel: string
): OptionTypeGlobal[] {
  return [
    {
      value: WORKFLOW_ASSIGN_FORMS_ALL,
      label: allLabel
    },
    ...userOptions
  ];
}

export type WorkflowAssignFormsRecipientSelectorProps = {
  assigneeRoles: WorkflowAssignFormsRole[];
  assigneeSelections: Partial<Record<WorkflowAssignFormsRole, string[]>>;
  onRolesChange: (roles: WorkflowAssignFormsRole[]) => void;
  onSelectionsChange: (
    selections: Partial<Record<WorkflowAssignFormsRole, string[]>>
  ) => void;
  multiSelectStyles?: StylesConfig<OptionTypeGlobal, true>;
  isDisabled?: boolean;
};

export default function WorkflowAssignFormsRecipientSelector({
  assigneeRoles,
  assigneeSelections,
  onRolesChange,
  onSelectionsChange,
  multiSelectStyles,
  isDisabled = false
}: WorkflowAssignFormsRecipientSelectorProps) {
  const { t } = useTranslation(['workflows', 'common']);
  const { optionsByRole, isLoading, selectedOptionsForIds } =
    useWorkflowRecipientUserLists();

  const roleOptions = useMemo(
    () =>
      WORKFLOW_ASSIGN_FORMS_ROLE_OPTIONS.map((option) => ({
        ...option,
        label: t(`assignForms.roles.${option.value}`, {
          defaultValue: option.label
        })
      })),
    [t]
  );

  const roleValue = roleOptions.filter((option) =>
    assigneeRoles.includes(option.value)
  );

  const rolePickerConfigs = useMemo(
    () =>
      assigneeRoles.map((role) => {
        const roleKey = roleOptionsKey(role);
        const userOptions = optionsByRole[roleKey] ?? [];
        const allLabel = t(`assignForms.allLabels.${role}`, {
          defaultValue: WORKFLOW_ASSIGN_FORMS_ALL_LABELS[role]
        });
        const options = buildRoleUserOptions(role, userOptions, allLabel);
        const selectedIds = assigneeSelections[role] ?? [];
        const allOption =
          options.find(
            (option) => option.value === WORKFLOW_ASSIGN_FORMS_ALL
          ) ?? null;

        let value: OptionTypeGlobal[] = [];
        if (selectedIds.includes(WORKFLOW_ASSIGN_FORMS_ALL) && allOption) {
          value = [allOption];
        } else if (selectedIds.length > 0) {
          value = selectedOptionsForIds(selectedIds, roleKey).filter(
            (option) =>
              option.value === WORKFLOW_ASSIGN_FORMS_ALL ||
              userOptions.some(
                (userOption) => userOption.value === option.value
              )
          );
        }

        const label =
          role === WORKFLOW_ASSIGN_FORMS_ROLE.DSP
            ? t('assignForms.assignToDsp')
            : role === WORKFLOW_ASSIGN_FORMS_ROLE.ADMIN
              ? t('assignForms.assignToAdmin')
              : t('assignForms.assignToCareCoordinator');
        const hint =
          role === WORKFLOW_ASSIGN_FORMS_ROLE.DSP
            ? t('assignForms.dspHint')
            : undefined;

        return {
          role,
          roleKey,
          options,
          value,
          label,
          hint
        };
      }),
    [assigneeRoles, assigneeSelections, optionsByRole, selectedOptionsForIds, t]
  );

  const patchSelections = (
    role: WorkflowAssignFormsRole,
    nextIds: string[]
  ) => {
    onSelectionsChange({
      ...assigneeSelections,
      [role]: nextIds
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <FieldLabel
        label={t('assignForms.assignToUserTypes')}
        hint={t('assignForms.assignToUserTypesHint')}
      >
        <Select
          placeholder={t('assignForms.selectUserTypes')}
          isMulti
          isClearable
          isDisabled={isDisabled}
          options={roleOptions}
          value={roleValue}
          onChange={(value) => {
            const nextRoles = ((value as OptionTypeGlobal[] | null) ?? []).map(
              (option) => option.value as WorkflowAssignFormsRole
            );
            onRolesChange(nextRoles);

            const nextSelections = { ...assigneeSelections };
            for (const role of Object.keys(nextSelections)) {
              if (!nextRoles.includes(role as WorkflowAssignFormsRole)) {
                delete nextSelections[role as WorkflowAssignFormsRole];
              }
            }
            onSelectionsChange(nextSelections);
          }}
          StylesConfig={multiSelectStyles}
          parentClassName="!gap-0 w-full"
        />
      </FieldLabel>

      {rolePickerConfigs.map((config) => (
        <FieldLabel key={config.role} label={config.label} hint={config.hint}>
          <Select
            placeholder={
              isLoading
                ? t('loading')
                : t('assignForms.selectRole', { role: config.label })
            }
            isMulti
            isClearable
            isDisabled={isDisabled || isLoading}
            options={config.options}
            value={config.value}
            onChange={(value) => {
              const selected =
                (value as OptionTypeGlobal[] | null)?.map(
                  (option) => option.value
                ) ?? [];
              if (selected.length === 0) {
                patchSelections(config.role, []);
                return;
              }
              if (selected.includes(WORKFLOW_ASSIGN_FORMS_ALL)) {
                const last = selected[selected.length - 1];
                if (last === WORKFLOW_ASSIGN_FORMS_ALL) {
                  patchSelections(config.role, [WORKFLOW_ASSIGN_FORMS_ALL]);
                  return;
                }
              }
              patchSelections(
                config.role,
                selected.filter((id) => id !== WORKFLOW_ASSIGN_FORMS_ALL)
              );
            }}
            StylesConfig={multiSelectStyles}
            parentClassName="!gap-0 w-full"
          />
        </FieldLabel>
      ))}
    </div>
  );
}
