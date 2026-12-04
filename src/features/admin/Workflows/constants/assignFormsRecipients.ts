export const WORKFLOW_ASSIGN_FORMS_ALL = 'ALL';

export const WORKFLOW_ASSIGN_FORMS_ROLE = {
  DSP: 'DSP',
  ADMIN: 'ADMIN',
  CARE_COORDINATOR: 'CARE_COORDINATOR'
} as const;

export type WorkflowAssignFormsRole =
  (typeof WORKFLOW_ASSIGN_FORMS_ROLE)[keyof typeof WORKFLOW_ASSIGN_FORMS_ROLE];

export const WORKFLOW_ASSIGN_FORMS_ROLE_OPTIONS: {
  value: WorkflowAssignFormsRole;
  label: string;
}[] = [
  { value: WORKFLOW_ASSIGN_FORMS_ROLE.DSP, label: 'DSP' },
  { value: WORKFLOW_ASSIGN_FORMS_ROLE.ADMIN, label: 'Admin' },
  {
    value: WORKFLOW_ASSIGN_FORMS_ROLE.CARE_COORDINATOR,
    label: 'Care Coordinator'
  }
];

export const WORKFLOW_ASSIGN_FORMS_ALL_LABELS: Record<
  WorkflowAssignFormsRole,
  string
> = {
  DSP: 'All DSP',
  ADMIN: 'All Admin',
  CARE_COORDINATOR: 'All Care Coordinators'
};

export function getAssignToAssociatedDsps(
  raw: Record<string, unknown> | undefined
): boolean {
  if (!raw) return true;
  if (raw.assignToAssociatedDsps !== undefined) {
    return raw.assignToAssociatedDsps !== false;
  }
  // Backward compatibility with earlier saved drafts
  if (raw.assignToAssociatedClients !== undefined) {
    return raw.assignToAssociatedClients !== false;
  }
  return true;
}

/** @deprecated Use getAssignToAssociatedDsps */
export function getAssignToAssociatedClients(
  raw: Record<string, unknown> | undefined
): boolean {
  return getAssignToAssociatedDsps(raw);
}

export function normalizeAssignFormsAssigneeRoles(
  raw: unknown,
  options?: { applyDefaults?: boolean }
): WorkflowAssignFormsRole[] {
  const applyDefaults = options?.applyDefaults ?? false;
  if (!Array.isArray(raw)) {
    return applyDefaults ? [WORKFLOW_ASSIGN_FORMS_ROLE.DSP] : [];
  }
  const allowed = new Set(
    Object.values(WORKFLOW_ASSIGN_FORMS_ROLE) as WorkflowAssignFormsRole[]
  );
  const roles = raw.filter(
    (x): x is WorkflowAssignFormsRole =>
      typeof x === 'string' && allowed.has(x as WorkflowAssignFormsRole)
  );
  if (roles.length === 0 && applyDefaults) {
    return [WORKFLOW_ASSIGN_FORMS_ROLE.DSP];
  }
  return [...new Set(roles)];
}

export function normalizeAssignFormsAssigneeSelections(
  raw: unknown,
  options?: { applyDefaults?: boolean }
): Partial<Record<WorkflowAssignFormsRole, string[]>> {
  const applyDefaults = options?.applyDefaults ?? false;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return applyDefaults
      ? { [WORKFLOW_ASSIGN_FORMS_ROLE.DSP]: [WORKFLOW_ASSIGN_FORMS_ALL] }
      : {};
  }
  const result: Partial<Record<WorkflowAssignFormsRole, string[]>> = {};
  for (const role of Object.values(WORKFLOW_ASSIGN_FORMS_ROLE)) {
    const value = (raw as Record<string, unknown>)[role];
    if (!Array.isArray(value)) continue;
    result[role] = value.filter(
      (x): x is string => typeof x === 'string' && x.length > 0
    );
  }
  if (applyDefaults && !result[WORKFLOW_ASSIGN_FORMS_ROLE.DSP]?.length) {
    result[WORKFLOW_ASSIGN_FORMS_ROLE.DSP] = [WORKFLOW_ASSIGN_FORMS_ALL];
  }
  return result;
}

export function defaultAssignFormsProperties(): Record<string, unknown> {
  return {
    templateType: 'GENERIC_FORM',
    templateId: '',
    templateLabel: '',
    assignToAssociatedDsps: true,
    assigneeRoles: [],
    assigneeSelections: {}
  };
}

export function userModeAssignFormsDefaults(): Pick<
  Record<string, unknown>,
  | 'assignToAssociatedDsps'
  | 'templateType'
  | 'assigneeRoles'
  | 'assigneeSelections'
> {
  return {
    assignToAssociatedDsps: false,
    templateType: 'GENERIC_FORM',
    assigneeRoles: [WORKFLOW_ASSIGN_FORMS_ROLE.DSP],
    assigneeSelections: {
      [WORKFLOW_ASSIGN_FORMS_ROLE.DSP]: [WORKFLOW_ASSIGN_FORMS_ALL]
    }
  };
}
