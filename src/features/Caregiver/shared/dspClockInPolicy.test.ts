import { describe, expect, it } from 'vitest';

import { getDspClockInError } from './dspClockInPolicy';

const visit = (
  id: string,
  clientId: string,
  status = 'RUNNING',
  endedAt = ''
) => ({ id, clientId, status, endedAt });

describe('local DSP clock-in policy', () => {
  it('requires the admin permission for a second client', () => {
    expect(getDspClockInError([visit('a', 'A')], false, 'B')).toContain(
      'Allow 1 to 2 Care'
    );
    expect(getDspClockInError([visit('a', 'A')], true, 'B')).toBeNull();
  });
  it('always blocks duplicate client visits and a third client', () => {
    expect(getDspClockInError([visit('a', 'A')], true, 'A')).toContain(
      'already an open shift'
    );
    expect(
      getDspClockInError([visit('a', 'A'), visit('b', 'B')], true, 'C')
    ).toContain('two open client shifts');
  });
  it('keeps A open when B ends, and allows a new independent second client', () => {
    const visits = [
      visit('a', 'A'),
      visit('b', 'B', 'COMPLETED', '2026-10-22T15:00:00Z')
    ];
    expect(getDspClockInError(visits, true, 'C')).toBeNull();
    expect(getDspClockInError(visits, false, 'C')).not.toBeNull();
    expect(visits[0].status).toBe('RUNNING');
    expect(visits[0].endedAt).toBe('');
  });
  it('reserves a slot for queued clock-ins and ignores drafts', () => {
    expect(
      getDspClockInError([visit('a', 'A', 'PENDING_CLOCKIN')], false, 'B')
    ).not.toBeNull();
    expect(
      getDspClockInError([visit('a', 'A', 'DRAFT')], false, 'B')
    ).toBeNull();
  });
  it('excludes the existing visit when starting its own clock-in', () => {
    expect(getDspClockInError([visit('a', 'A')], false, 'A', 'a')).toBeNull();
  });
});
