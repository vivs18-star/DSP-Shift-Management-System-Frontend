import { describe, expect, it } from 'vitest';

import {
  getAnnouncementStatus,
  normalizeAnnouncementExpiresAt
} from './announcementStatus';

describe('announcementStatus', () => {
  const now = new Date('2026-08-26T12:00:00.000Z').getTime();

  it('treats missing expiration as active', () => {
    expect(getAnnouncementStatus(null, now)).toBe('ACTIVE');
    expect(getAnnouncementStatus(undefined, now)).toBe('ACTIVE');
    expect(getAnnouncementStatus('', now)).toBe('ACTIVE');
  });

  it('marks future expiration as active', () => {
    expect(getAnnouncementStatus('2026-08-27T12:00:00.000Z', now)).toBe(
      'ACTIVE'
    );
  });

  it('marks past expiration as expired', () => {
    expect(getAnnouncementStatus('2026-08-25T12:00:00.000Z', now)).toBe(
      'EXPIRED'
    );
    expect(getAnnouncementStatus('2026-08-26T12:00:00.000Z', now)).toBe(
      'EXPIRED'
    );
  });

  it('parses datetime-local values', () => {
    const parsed = normalizeAnnouncementExpiresAt('2026-08-26T15:30');
    expect(parsed).not.toBeNull();
    expect(getAnnouncementStatus('2026-12-31T23:59', now)).toBe('ACTIVE');
    expect(getAnnouncementStatus('2026-01-01T00:00', now)).toBe('EXPIRED');
  });
});
