import type { PreviousSessionReviewDTO } from '@api/types/previousSessionReview.dto';
import type { ShiftAutofillCandidateResponse } from '@api/types/shiftCarePlan.dto';

const ACK_PREFIX = 'previous-session-review-ack-';

export function getPreviousSessionReviewAckKey(visitId: string): string {
  return `${ACK_PREFIX}${visitId}`;
}

export function isPreviousSessionReviewAcked(visitId: string): boolean {
  try {
    return (
      localStorage.getItem(getPreviousSessionReviewAckKey(visitId)) === '1'
    );
  } catch {
    return false;
  }
}

export function ackPreviousSessionReview(visitId: string): void {
  try {
    localStorage.setItem(getPreviousSessionReviewAckKey(visitId), '1');
  } catch {
    /* ignore */
  }
}

export function buildAutofillCandidateFromPreviousSessionReview(
  review: PreviousSessionReviewDTO
): ShiftAutofillCandidateResponse | null {
  if (!review.canAutofill || !review.visitPrefill) {
    return null;
  }

  return {
    eligible: true,
    sourceVisitId: review.sourceVisitId,
    visitPrefill: review.visitPrefill,
    // Checklist / attendant care supports are reviewed only — never auto-filled.
    itemPrefill: []
  };
}
