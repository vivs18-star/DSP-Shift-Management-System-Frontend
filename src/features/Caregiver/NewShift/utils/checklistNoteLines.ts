import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

export type ChecklistNoteLineLabels = {
  skipped: string;
  completed: string;
  formatTime: (iso: string) => string;
};

/**
 * Builds one shift-note line per acted-on checklist item. Pending items are
 * left out. Skipped items always carry "(Skipped)" so the shift note shows
 * they were not done, with or without an (optional) skip reason.
 */
export function buildChecklistNoteLines(
  items: Array<
    Pick<ShiftCarePlanItemDTO, 'label' | 'comment' | 'status' | 'completedAt'>
  >,
  labels: ChecklistNoteLineLabels
): string[] {
  return items
    .map((item) => {
      const label = String(item.label ?? '').trim();
      const comment = String(item.comment ?? '').trim();
      const status = String(item.status ?? '').toUpperCase();
      if (!label && !comment) return null;
      if (!status || status === 'PENDING') return null;

      const isSkipped = status === 'SKIPPED';
      const timePart = item.completedAt ? labels.formatTime(item.completedAt) : '';
      const statusPart = isSkipped ? labels.skipped : labels.completed;
      const head = [timePart, label || statusPart].filter(Boolean).join(' — ');

      if (isSkipped) {
        const skippedHead = `${head} (${labels.skipped})`;
        return comment ? `${skippedHead}: ${comment}` : skippedHead;
      }
      if (comment) return `${head}: ${comment}`;
      return `${head} (${statusPart})`;
    })
    .filter((line): line is string => Boolean(line));
}
