import { describe, expect, it } from 'vitest';

import {
  getMissingCarePlanModalDescription,
  shouldBlockSubmitForAiValidation,
  shouldRunAiValidationBeforeSubmit,
  shouldShowForceSubmitOnly
} from './aiValidationSubmitFlow';

import type { AiValidationSubmitResult } from '@api/types/visits.dto';

function buildResult(
  overrides: Partial<AiValidationSubmitResult> = {}
): AiValidationSubmitResult {
  return {
    status: 'FAILED',
    missingCarePlans: ['Nutrition'],
    canForceSubmit: true,
    errorType: null,
    ...overrides
  };
}

describe('aiValidationSubmitFlow', () => {
  it('blocks submit when validation failed', () => {
    expect(shouldBlockSubmitForAiValidation(buildResult())).toBe(true);
  });

  it('allows submit when validation passed', () => {
    expect(
      shouldBlockSubmitForAiValidation(
        buildResult({ status: 'PASSED', missingCarePlans: [] })
      )
    ).toBe(false);
  });

  it('skips AI validation when shift has no care supports items', () => {
    expect(shouldRunAiValidationBeforeSubmit(0)).toBe(false);
    expect(shouldRunAiValidationBeforeSubmit(2)).toBe(true);
  });

  it('shows force submit only messaging for AI errors', () => {
    expect(
      shouldShowForceSubmitOnly(
        buildResult({ status: 'ERROR', errorType: 'timeout' })
      )
    ).toBe(true);
    expect(
      getMissingCarePlanModalDescription(
        buildResult({ status: 'ERROR', errorType: 'timeout' })
      )
    ).toContain('temporarily unavailable');
  });

  it('uses proceed-anyway terminology for missing documentation', () => {
    const description = getMissingCarePlanModalDescription(buildResult());

    expect(description.toLowerCase()).toContain('proceed anyway');
    expect(description.toLowerCase()).not.toContain('force submit');
  });
});
