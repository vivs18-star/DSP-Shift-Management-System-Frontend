import i18n from '@/i18n';

import type { OptionTypeGlobal } from '@lib/Common/Select';

/**
 * Target object dropdown: Figma labels with stable API enum values.
 * Shift→VISIT, DSP→USER, Client→PATIENT (existing engine); Task/Alert reserved for future wiring.
 */
export const WORKFLOW_TARGET_OPTIONS: OptionTypeGlobal[] = [
  { value: 'VISIT', label: 'Shift' },
  { value: 'USER', label: 'DSP' },
  { value: 'PATIENT', label: 'Client' },
  { value: 'CARE_COORDINATOR', label: 'Care Coordinator' },
  { value: 'GROUP', label: 'Group' },
  { value: 'FORM_TEMPLATE', label: 'Form Template' },
  { value: 'FORM_SUBMISSION', label: 'Form Submission' },
  { value: 'CARE_PLAN', label: 'Care Supports' },
  { value: 'SHIFT', label: 'Shift Event' },
  { value: 'SHIFT_DOCUMENTATION', label: 'Shift Documentation' },
  { value: 'AI_SUGGESTION', label: 'AI Suggestion' },
  { value: 'TASK', label: 'Task' }
];

export const WORKFLOW_TARGET_LABELS: Record<string, string> = {
  VISIT: 'Shift',
  USER: 'DSP',
  PATIENT: 'Client',
  CARE_COORDINATOR: 'Care Coordinator',
  TASK: 'Task',
  ALERT: 'Alert',
  GROUP: 'Group',
  FORM_TEMPLATE: 'Form Template',
  FORM_SUBMISSION: 'Form Submission',
  CARE_PLAN: 'Care Supports',
  SHIFT: 'Shift Event',
  SHIFT_DOCUMENTATION: 'Shift Documentation',
  AI_SUGGESTION: 'AI Suggestion'
};

export function workflowTargetLabel(value: string | undefined | null): string {
  if (!value) return '—';
  return i18n.t(`targets.${value}`, {
    ns: 'workflows',
    defaultValue: WORKFLOW_TARGET_LABELS[value] ?? value
  });
}
