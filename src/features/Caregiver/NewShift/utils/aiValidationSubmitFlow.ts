import i18n from '@/i18n';

import type { AiValidationSubmitResult } from '@api/types/visits.dto';

function tDsp(key: string) {
  return i18n.t(key, { ns: 'dsp' });
}

export function shouldRunAiValidationBeforeSubmit(
  carePlanItemCount: number
): boolean {
  return carePlanItemCount > 0;
}

export function shouldBlockSubmitForAiValidation(
  result: AiValidationSubmitResult
): boolean {
  if (result.status === 'PASSED') {
    return false;
  }
  return true;
}

export function shouldShowForceSubmitOnly(
  result: AiValidationSubmitResult
): boolean {
  return result.status === 'ERROR' || Boolean(result.errorType);
}

export function getMissingCarePlanModalDescription(
  result: AiValidationSubmitResult
): string {
  if (shouldShowForceSubmitOnly(result)) {
    return tDsp('newShift.missingDocs.temporarilyUnavailable');
  }

  return tDsp('newShift.missingDocs.missingDocumentation');
}
