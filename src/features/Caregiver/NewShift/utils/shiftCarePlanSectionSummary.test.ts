import { describe, expect, it } from 'vitest';

import { buildSectionSummaryRows } from './shiftCarePlanSectionSummary';

describe('buildSectionSummaryRows', () => {
  it('returns nothing for legacy snapshots', () => {
    expect(buildSectionSummaryRows(null)).toEqual([]);
    expect(
      buildSectionSummaryRows({
        oneSummaryCategories: null,
        sectionSummaries: null
      })
    ).toEqual([]);
  });

  it('lists non-blank summaries of one-summary categories', () => {
    expect(
      buildSectionSummaryRows({
        oneSummaryCategories: ['CHECKLIST', 'GOALS'],
        sectionSummaries: {
          goals: ' Worked on goals ',
          CHECKLIST: 'Helped with all items',
          OTHER: 'not a one-summary category',
          IDENTIFIED_RISKS: '   '
        }
      })
    ).toEqual([
      { category: 'CHECKLIST', summary: 'Helped with all items' },
      { category: 'GOALS', summary: 'Worked on goals' }
    ]);
  });
});
