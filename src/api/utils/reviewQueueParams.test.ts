import { describe, expect, it } from 'vitest';

import { toReviewQueueListParams } from './reviewQueueParams';

describe('toReviewQueueListParams', () => {
  it('defaults pagination and drops empty or "all" filters', () => {
    expect(
      toReviewQueueListParams({
        status: 'all',
        assigneeId: '',
        search: '   ',
        dateFrom: null
      })
    ).toEqual({ page: 1, limit: 10 });
  });

  it('passes through the supported filters', () => {
    expect(
      toReviewQueueListParams({
        page: 3,
        limit: 25,
        status: 'pending',
        itemType: 'DOCUMENT',
        assigneeId: 'user-1',
        search: '  incident ',
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31'
      })
    ).toEqual({
      page: 3,
      limit: 25,
      status: 'PENDING',
      itemType: 'DOCUMENT',
      assigneeId: 'user-1',
      search: 'incident',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31'
    });
  });

  it('ignores unknown statuses and clamps page size', () => {
    expect(
      toReviewQueueListParams({ page: 0, limit: 5000, status: 'ARCHIVED' })
    ).toEqual({ page: 1, limit: 100 });
  });

  it('swaps a reversed date range', () => {
    expect(
      toReviewQueueListParams({ dateFrom: '2026-02-10', dateTo: '2026-02-01' })
    ).toMatchObject({ dateFrom: '2026-02-01', dateTo: '2026-02-10' });
  });
});
