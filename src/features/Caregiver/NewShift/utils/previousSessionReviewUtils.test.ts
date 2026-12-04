// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach } from 'vitest';

import {
  ackPreviousSessionReview,
  buildAutofillCandidateFromPreviousSessionReview,
  isPreviousSessionReviewAcked
} from './previousSessionReviewUtils';

import type { PreviousSessionReviewDTO } from '@api/types/previousSessionReview.dto';

describe('previousSessionReviewUtils', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    localStorage.clear();
  });

  it('acks and reads previous-session-review acknowledgment', () => {
    expect(isPreviousSessionReviewAcked('v1')).toBe(false);
    ackPreviousSessionReview('v1');
    expect(isPreviousSessionReviewAcked('v1')).toBe(true);
  });

  it('builds autofill candidate by sourceLabelKey when canAutofill', () => {
    const review: PreviousSessionReviewDTO = {
      sourceVisitId: 'prior',
      sourceDsp: { id: 'dsp-1', firstName: 'A', lastName: 'B' },
      endedAt: null,
      submittedAt: null,
      canAutofill: true,
      completedItems: [
        {
          sourceLabelKey: 'key-1',
          label: 'Meds',
          status: 'COMPLETED',
          comment: 'done'
        },
        {
          sourceLabelKey: 'missing-key',
          label: 'Gone',
          status: 'COMPLETED',
          comment: null
        }
      ],
      summaryNotes: 'Summary',
      visitPrefill: {
        serviceType: 'PCA',
        notes: 'Summary',
        clientPresent: true,
        clientPresentNote: 'n',
        medicationReviewed: false,
        medicationReviewedNote: null,
        followUp: false,
        followUpNote: null,
        safetyCheck: false,
        safetyCheckNote: null
      }
    };

    const candidate = buildAutofillCandidateFromPreviousSessionReview(review);

    expect(candidate).not.toBeNull();
    expect(candidate!.eligible).toBe(true);
    expect(candidate!.itemPrefill).toEqual([]);
    expect(candidate!.visitPrefill?.notes).toBe('Summary');
  });

  it('returns null candidate when canAutofill is false', () => {
    const review = {
      canAutofill: false,
      visitPrefill: null,
      completedItems: [],
      sourceVisitId: 'prior',
      sourceDsp: { id: 'x', firstName: 'x', lastName: 'y' },
      endedAt: null,
      submittedAt: null,
      summaryNotes: null
    } as PreviousSessionReviewDTO;

    expect(buildAutofillCandidateFromPreviousSessionReview(review)).toBeNull();
  });
});
