import { describe, expect, it } from 'vitest';

import { toDisplayDescription, toDisplaySubject } from './display';

const LEGACY_AI_SUBJECT = `[Rever Grand] ### SUBJECT:
DSP unable to clock in due to grayed-out button

### ISSUE SUMMARY:
The superadmin is unable…`;

const AI_DESCRIPTION = `### SUBJECT:
DSP unable to clock in due to grayed-out button

### ISSUE SUMMARY:
The superadmin is unable to clock in as a DSP.

### ESCALATION REASON:
The issue remains unresolved after multiple troubleshooting attempts.`;

describe('toDisplaySubject', () => {
  it('keeps a clean subject untouched', () => {
    expect(toDisplaySubject('[Rever Grand] Payroll export fails')).toBe(
      '[Rever Grand] Payroll export fails'
    );
  });

  it('extracts the title from a legacy structured subject', () => {
    expect(toDisplaySubject(LEGACY_AI_SUBJECT)).toBe(
      '[Rever Grand] DSP unable to clock in due to grayed-out button'
    );
  });

  it('handles bold headers and same-line titles', () => {
    expect(toDisplaySubject('**SUBJECT:** Shift sync failing')).toBe(
      'Shift sync failing'
    );
  });

  it('falls back to the raw value when there is no title line', () => {
    expect(toDisplaySubject('### SUBJECT:')).toBe('### SUBJECT:');
  });

  it('returns an empty string for missing subjects', () => {
    expect(toDisplaySubject(undefined)).toBe('');
    expect(toDisplaySubject(null)).toBe('');
  });
});

describe('toDisplayDescription', () => {
  it('drops the subject section that already renders in the header', () => {
    const result = toDisplayDescription(AI_DESCRIPTION);

    expect(result.startsWith('### ISSUE SUMMARY:')).toBe(true);
    expect(result).not.toContain('### SUBJECT:');
    expect(result).toContain('### ESCALATION REASON:');
  });

  it('leaves manual descriptions untouched', () => {
    const manual = 'The clock-in button is grayed out for one DSP.';

    expect(toDisplayDescription(manual)).toBe(manual);
  });

  it('keeps the body when the subject is the only section', () => {
    const onlySubject = '### SUBJECT:\nA single line summary';

    expect(toDisplayDescription(onlySubject)).toBe(onlySubject);
  });
});
