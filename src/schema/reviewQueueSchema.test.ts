import { describe, expect, it } from 'vitest';

import {
  REVIEW_DECISION_NOTES_MAX_LENGTH,
  reviewDecisionSchema
} from './reviewQueueSchema';

describe('reviewDecisionSchema', () => {
  it('allows approving without notes', async () => {
    await expect(
      reviewDecisionSchema.validate({
        action: 'approve',
        decisionNotes: '',
        assigneeUserId: ''
      })
    ).resolves.toBeTruthy();
  });

  it('requires notes when rejecting', async () => {
    await expect(
      reviewDecisionSchema.validate({
        action: 'reject',
        decisionNotes: '   ',
        assigneeUserId: ''
      })
    ).rejects.toThrow('Decision notes are required when rejecting');
  });

  it('requires a reviewer when assigning', async () => {
    await expect(
      reviewDecisionSchema.validate({
        action: 'assign',
        decisionNotes: '',
        assigneeUserId: ''
      })
    ).rejects.toThrow('Select a reviewer to assign');
  });

  it('caps the notes length', async () => {
    await expect(
      reviewDecisionSchema.validate({
        action: 'approve',
        decisionNotes: 'a'.repeat(REVIEW_DECISION_NOTES_MAX_LENGTH + 1),
        assigneeUserId: ''
      })
    ).rejects.toThrow(/at most/);
  });
});
