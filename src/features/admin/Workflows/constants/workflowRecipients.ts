export const WORKFLOW_RECIPIENT_ROLE = {
  ALL_USERS: 'ALL_USERS',
  DSP: 'DSP',
  ADMIN: 'ADMIN',
  CARE_COORDINATOR: 'CARE_COORDINATOR'
} as const;

export type WorkflowRecipientRole =
  (typeof WORKFLOW_RECIPIENT_ROLE)[keyof typeof WORKFLOW_RECIPIENT_ROLE];

/** Chat supports DSP and Admin/SuperAdmin only; options match engine resolution. */
export const WORKFLOW_RECIPIENT_ROLE_OPTIONS: {
  value: WorkflowRecipientRole;
  label: string;
}[] = [
  { value: WORKFLOW_RECIPIENT_ROLE.ALL_USERS, label: 'All Users' },
  { value: WORKFLOW_RECIPIENT_ROLE.DSP, label: 'DSP' },
  { value: WORKFLOW_RECIPIENT_ROLE.ADMIN, label: 'Admin' }
];

export function normalizeRecipientRoleIds(
  raw: unknown
): WorkflowRecipientRole[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(
    Object.values(WORKFLOW_RECIPIENT_ROLE) as WorkflowRecipientRole[]
  );
  return raw.filter(
    (x): x is WorkflowRecipientRole =>
      typeof x === 'string' && allowed.has(x as WorkflowRecipientRole)
  );
}

export function normalizeRecipientUserIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === 'string' && x.length > 0);
}
