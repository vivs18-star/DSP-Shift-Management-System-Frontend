import moment from 'moment-timezone';
import { describe, expect, it } from 'vitest';

import { setPreferredTimezone } from '@/helper/preferredTimezone';

import {
  getMinimumAnnouncementExpirationDatetimeLocal,
  isAnnouncementExpirationSelectable
} from './announcementExpirationPicker';

describe('announcementExpirationPicker', () => {
  const fixedNow = moment.utc('2026-08-26T12:00:00.000Z');

  it('builds datetime-local min for the preferred timezone instant', () => {
    setPreferredTimezone('America/New_York');
    const minLocal = getMinimumAnnouncementExpirationDatetimeLocal(
      fixedNow.clone()
    );
    const expected = fixedNow
      .clone()
      .tz('America/New_York')
      .startOf('minute')
      .local()
      .format('YYYY-MM-DDTHH:mm');

    expect(minLocal).toBe(expected);
  });

  it('rejects past expiration values against preferred timezone now', () => {
    setPreferredTimezone('UTC');
    const minLocal = getMinimumAnnouncementExpirationDatetimeLocal(
      fixedNow.clone()
    );
    const past = moment(minLocal, 'YYYY-MM-DDTHH:mm')
      .subtract(1, 'minute')
      .format('YYYY-MM-DDTHH:mm');
    const future = moment(minLocal, 'YYYY-MM-DDTHH:mm')
      .add(1, 'minute')
      .format('YYYY-MM-DDTHH:mm');

    expect(isAnnouncementExpirationSelectable(past, fixedNow.clone())).toBe(
      false
    );
    expect(isAnnouncementExpirationSelectable(minLocal, fixedNow.clone())).toBe(
      true
    );
    expect(isAnnouncementExpirationSelectable(future, fixedNow.clone())).toBe(
      true
    );
  });
});
