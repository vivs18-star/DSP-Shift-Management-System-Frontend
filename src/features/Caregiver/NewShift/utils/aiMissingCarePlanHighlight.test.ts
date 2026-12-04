import { describe, expect, it } from 'vitest';

import {
  carePlanLabelMatches,
  hasAnyAiMissingChecklistMatch,
  normalizeCarePlanLabel
} from './aiMissingCarePlanHighlight';

describe('aiMissingCarePlanHighlight', () => {
  it('normalizes punctuation and case', () => {
    expect(normalizeCarePlanLabel('No. of medicine to take')).toBe(
      'no of medicine to take'
    );
  });

  it('matches exact and substring labels', () => {
    expect(carePlanLabelMatches('paracetamol', 'Paracetamol')).toBe(true);
    expect(carePlanLabelMatches('No. of medicine to take', 'medicine')).toBe(
      true
    );
  });

  it('matches shared meaningful tokens', () => {
    expect(
      carePlanLabelMatches('have to take meds after dinner', 'take meds dinner')
    ).toBe(true);
  });

  it('detects any checklist match from AI labels', () => {
    expect(
      hasAnyAiMissingChecklistMatch(
        ['No. of medicine to take', 'have to take meds after dinner'],
        ['650 mg dolo', 'paracetamol']
      )
    ).toBe(false);

    expect(
      hasAnyAiMissingChecklistMatch(
        ['No. of medicine to take'],
        ['Number of medicine']
      )
    ).toBe(true);
  });
});
