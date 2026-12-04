import moment from 'moment-timezone';
import { describe, expect, it } from 'vitest';

import {
  formatIncidentDateLabel,
  resolveIncidentOccurredAtIso
} from './reportIncidentTimeUtils';

describe('reportIncidentTimeUtils', () => {
  const tz = 'Asia/Kolkata';

  it('resolveIncidentOccurredAtIso uses the selected date and time in local timezone', () => {
    const iso = resolveIncidentOccurredAtIso('2026-08-22', '22:03', tz);
    const parsed = moment.tz(iso, tz);

    expect(parsed.format('YYYY-MM-DD')).toBe('2026-08-22');
    expect(parsed.format('HH:mm')).toBe('22:03');
  });

  it('resolveIncidentOccurredAtIso does not reuse a stale prior day', () => {
    const iso = resolveIncidentOccurredAtIso('2026-08-22', '22:03', tz);

    expect(iso).toContain('2026-08-22T');
    expect(iso).not.toContain('2026-08-21T');
  });

  it('formatIncidentDateLabel renders the calendar date', () => {
    expect(formatIncidentDateLabel('2026-08-22', tz)).toBe('Aug 22, 2026');
  });
});
