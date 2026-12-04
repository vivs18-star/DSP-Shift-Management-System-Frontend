import i18n from '@/i18n';

import type { OptionTypeGlobal } from '@lib/Common/Select';

/**
 * Trigger type dropdown — Figma labels; values match API `TriggerType`.
 * Schedule + Manual kept after the core lifecycle options.
 */
export const WORKFLOW_TRIGGER_OPTIONS: OptionTypeGlobal[] = [
  { value: 'CREATION', label: 'On Creation' },
  { value: 'UPDATE', label: 'On Update' },
  { value: 'DELETION', label: 'On Deletion' },
  { value: 'STATUS_CHANGE', label: 'On Status Change' },
  { value: 'FIELD_UPDATE', label: 'On Any Field Updated' },
  // { value: 'SCHEDULE', label: 'Schedule (cron)' },
  { value: 'DRAFT', label: 'On Draft' },
  { value: 'PUBLISHED', label: 'On Published' },
  { value: 'SUBMITTED', label: 'On Submitted' },
  { value: 'ACTIVATED', label: 'On Activated' },
  { value: 'STARTED', label: 'On Started' },
  { value: 'ENDED', label: 'On Ended' },
  { value: 'INCOMPLETE', label: 'On Incomplete' },
  { value: 'COMPLETED', label: 'On Completed' },
  { value: 'GENERATED', label: 'On Generated' },
  { value: 'UNRESOLVED', label: 'On Unresolved' },
  { value: 'APPROVED', label: 'On Approved' },
  { value: 'REJECTED', label: 'On Rejected' }
];

export const WORKFLOW_TRIGGER_LABELS: Record<string, string> =
  WORKFLOW_TRIGGER_OPTIONS.reduce(
    (acc, o) => {
      acc[o.value] = o.label ?? o.value;
      return acc;
    },
    {} as Record<string, string>
  );

export function workflowTriggerLabel(value: string | undefined | null): string {
  if (!value) return '—';
  return i18n.t(`triggers.${value}`, {
    ns: 'workflows',
    defaultValue: WORKFLOW_TRIGGER_LABELS[value] ?? value
  });
}
