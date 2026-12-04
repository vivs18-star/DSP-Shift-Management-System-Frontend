import { describe, expect, it } from 'vitest';

import { buildChecklistNoteLines } from './checklistNoteLines';

const labels = {
  skipped: 'Skipped',
  completed: 'Completed',
  formatTime: () => '9:00 AM'
};

describe('buildChecklistNoteLines', () => {
  it('leaves pending items out', () => {
    expect(
      buildChecklistNoteLines(
        [{ label: 'Meds', status: 'PENDING', comment: null, completedAt: null }],
        labels
      )
    ).toEqual([]);
  });

  it('shows (Skipped) for skipped items without a comment', () => {
    expect(
      buildChecklistNoteLines(
        [
          {
            label: 'Walk',
            status: 'SKIPPED',
            comment: null,
            completedAt: '2026-11-14T09:00:00.000Z'
          }
        ],
        labels
      )
    ).toEqual(['9:00 AM — Walk (Skipped)']);
  });

  it('keeps (Skipped) when a skipped item has an optional reason', () => {
    expect(
      buildChecklistNoteLines(
        [
          {
            label: 'Walk',
            status: 'SKIPPED',
            comment: 'Raining',
            completedAt: null
          }
        ],
        labels
      )
    ).toEqual(['Walk (Skipped): Raining']);
  });

  it('renders completed items with their comment or status', () => {
    expect(
      buildChecklistNoteLines(
        [
          { label: 'Meds', status: 'COMPLETED', comment: 'Taken', completedAt: null },
          { label: 'Lunch', status: 'COMPLETED', comment: '', completedAt: null }
        ],
        labels
      )
    ).toEqual(['Meds: Taken', 'Lunch (Completed)']);
  });
});
