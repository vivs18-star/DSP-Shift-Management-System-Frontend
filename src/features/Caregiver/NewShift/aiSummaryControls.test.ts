import { describe, expect, it } from 'vitest';

import { getAiSummaryControlState } from './aiSummaryControls';

describe('getAiSummaryControlState', () => {
  it('uses rewrite for the primary AI Suggested Summary button when notes are empty', () => {
    const state = getAiSummaryControlState('', false, false, null);

    expect(state.initialMode).toBe('rewrite');
    expect(state.originalDisabled).toBe(false);
    expect(state.showFollowUpActions).toBe(false);
  });

  it('still uses rewrite for the primary button when notes already have content', () => {
    const state = getAiSummaryControlState(
      'DSP already wrote this note.',
      false,
      false,
      null
    );

    expect(state.initialMode).toBe('rewrite');
  });

  it('disables the original control and exposes follow-up actions after use', () => {
    const state = getAiSummaryControlState(
      'Generated note',
      true,
      false,
      null
    );

    expect(state.originalDisabled).toBe(true);
    expect(state.showFollowUpActions).toBe(true);
    expect(state.actionsDisabled).toBe(false);
  });

  it('locks both follow-up actions and identifies the active request', () => {
    const state = getAiSummaryControlState(
      'Generated note',
      true,
      true,
      'append'
    );

    expect(state.actionsDisabled).toBe(true);
    expect(state.appendLoading).toBe(true);
    expect(state.rewriteLoading).toBe(false);
  });
});
