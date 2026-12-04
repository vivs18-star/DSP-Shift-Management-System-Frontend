import { describe, expect, it } from 'vitest';

import {
  BILLING_NOT_READY_CODE,
  getRowBillingFlags,
  parseBillingNotReadyError
} from './billingReadiness';

const make422 = (data: unknown, status = 422) => ({
  isAxiosError: true,
  response: { status, data }
});

describe('parseBillingNotReadyError', () => {
  it('reads the flagged timesheets of a 422 BILLING_NOT_READY response', () => {
    const result = parseBillingNotReadyError(
      make422({
        success: false,
        message: '1 of 2 selected timesheet(s) are not ready to bill.',
        code: BILLING_NOT_READY_CODE,
        flagged: [
          {
            visitId: 'v1',
            dspName: 'Jane Doe',
            clientName: 'John Roe',
            date: '2026-11-01T10:00:00.000Z',
            reasons: [
              { code: 'MISSING_GEO_OUT', message: 'Geo out location is required.' }
            ]
          }
        ],
        validCount: 1,
        flaggedCount: 1
      })
    );

    expect(result).toEqual({
      code: BILLING_NOT_READY_CODE,
      message: '1 of 2 selected timesheet(s) are not ready to bill.',
      flagged: [
        {
          visitId: 'v1',
          dspName: 'Jane Doe',
          clientName: 'John Roe',
          date: '2026-11-01T10:00:00.000Z',
          reasons: [
            { code: 'MISSING_GEO_OUT', message: 'Geo out location is required.' }
          ]
        }
      ],
      validCount: 1,
      flaggedCount: 1
    });
  });

  it('ignores other statuses and codes', () => {
    expect(
      parseBillingNotReadyError(
        make422({ code: BILLING_NOT_READY_CODE, flagged: [] }, 400)
      )
    ).toBeNull();
    expect(
      parseBillingNotReadyError(make422({ code: 'OTHER', flagged: [] }))
    ).toBeNull();
    expect(parseBillingNotReadyError(new Error('boom'))).toBeNull();
    expect(parseBillingNotReadyError(undefined)).toBeNull();
  });

  it('defaults missing counts and drops malformed entries', () => {
    const result = parseBillingNotReadyError(
      make422({
        code: BILLING_NOT_READY_CODE,
        flagged: [{ visitId: 'v2', reasons: [{ code: 'NOTES_TOO_SHORT' }] }, 42]
      })
    );
    expect(result?.flagged).toEqual([
      {
        visitId: 'v2',
        dspName: 'N/A',
        clientName: 'N/A',
        date: null,
        reasons: [{ code: 'NOTES_TOO_SHORT', message: 'NOTES_TOO_SHORT' }]
      }
    ]);
    expect(result?.flaggedCount).toBe(1);
    expect(result?.validCount).toBe(0);
  });
});

describe('getRowBillingFlags', () => {
  it('returns the row flags or an empty list', () => {
    expect(getRowBillingFlags({})).toEqual([]);
    expect(getRowBillingFlags({ flags: null })).toEqual([]);
    expect(
      getRowBillingFlags({ flags: [{ code: 'A', message: 'a' }] })
    ).toEqual([{ code: 'A', message: 'a' }]);
  });
});
