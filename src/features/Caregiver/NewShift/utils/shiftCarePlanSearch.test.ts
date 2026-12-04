import { describe, expect, it } from 'vitest';

import {
  fuzzyCarePlanMatches,
  fuzzyCarePlanScore
} from './shiftCarePlanSearch';

describe('fuzzyCarePlanMatches', () => {
  it('matches choking variants from a short choke query', () => {
    expect(fuzzyCarePlanMatches('Choke', 'Choking hazards', 'ISP/ADL')).toBe(
      true
    );
    expect(
      fuzzyCarePlanMatches(
        'Choke',
        'Hide items that may cause choking',
        'Reminders'
      )
    ).toBe(true);
  });

  it('matches a category name even when the item label does not', () => {
    expect(fuzzyCarePlanMatches('remind', 'Laundry', 'Reminders')).toBe(true);
  });

  it('rejects unrelated labels', () => {
    expect(fuzzyCarePlanMatches('Choke', 'Meal Preparation', 'ADLs')).toBe(
      false
    );
    expect(fuzzyCarePlanMatches('meal', 'Medical supports')).toBe(false);
  });

  it('tolerates a one-character typo on a token', () => {
    expect(fuzzyCarePlanScore('chokng', 'Choking hazards')).toBeGreaterThan(0);
  });
});
