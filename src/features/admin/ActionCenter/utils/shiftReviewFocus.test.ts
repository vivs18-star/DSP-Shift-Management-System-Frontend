import { describe, expect, it } from 'vitest';

import {
  mapKeywordSourceToTarget,
  resolveShiftHighlightTargets,
  type ShiftReviewFocus
} from './shiftReviewFocus';

describe('shiftReviewFocus', () => {
  it('maps keyword sources to existing shift fields', () => {
    expect(mapKeywordSourceToTarget('Shift Notes')).toBe('shift-summary');
    expect(mapKeywordSourceToTarget('Safety Check Note')).toBe(
      'safetyCheckNote'
    );
    expect(mapKeywordSourceToTarget('Checklist: Safety Check')).toBe(
      'documentation'
    );
  });

  it('uses match metadata for keyword alerts', () => {
    const focus: ShiftReviewFocus = {
      alertType: 'INCIDENT_KEYWORD_DETECTED',
      details: 'Matched "fall" in Shift Notes',
      matches: [
        {
          keyword: 'fall',
          source: 'Shift Notes',
          excerpt: 'client took a fall'
        }
      ]
    };
    expect(
      resolveShiftHighlightTargets(focus, { notes: 'client took a fall' })
    ).toEqual(['shift-summary']);
  });

  it('falls back to documentation blocks for AI incidents', () => {
    const focus: ShiftReviewFocus = {
      alertType: 'AI_INCIDENT_DETECTED',
      details: 'Critical discrepancy in attestation vs care activities',
      matches: []
    };
    expect(resolveShiftHighlightTargets(focus, {})).toEqual([
      'shift-summary',
      'notepad',
      'documentation',
      'checklist'
    ]);
  });

  it('text-searches behavior details in visit notes', () => {
    const focus: ShiftReviewFocus = {
      alertType: 'NEW_BEHAVIOR_PRESENTED',
      details: 'Had aggressive behavior during lunch',
      matches: []
    };
    expect(
      resolveShiftHighlightTargets(focus, {
        notes: 'Normal day until aggressive behavior during lunch'
      })
    ).toEqual(['shift-summary']);
  });
});
