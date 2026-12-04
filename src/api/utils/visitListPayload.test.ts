import { describe, expect, it } from 'vitest';

import { extractVisitListRows } from './visitListPayload';

describe('extractVisitListRows', () => {
  it('reads the DSP payload, which lists every visit under "data"', () => {
    const payload = { data: [{ id: 'visit-1' }, { id: 'visit-2' }] };

    expect(extractVisitListRows(payload)).toEqual([
      { id: 'visit-1' },
      { id: 'visit-2' }
    ]);
  });

  it('reads the admin/care-coordinator payload, which pages visits under "rows"', () => {
    const payload = {
      rows: [{ id: 'visit-1' }],
      total: 1,
      hasMore: false
    };

    expect(extractVisitListRows(payload)).toEqual([{ id: 'visit-1' }]);
  });

  it('returns an empty list when the payload is missing or holds neither shape', () => {
    expect(extractVisitListRows(undefined)).toEqual([]);
    expect(extractVisitListRows(null)).toEqual([]);
    expect(extractVisitListRows({})).toEqual([]);
  });
});
