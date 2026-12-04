import { SHIFT_STATUS } from '@constant/index';
import { describe, expect, it } from 'vitest';

import type { NewShiftSchemaType } from '@/types';

import {
  EMPTY_SHIFT_LIST_FILTERS,
  SHIFT_LIST_TIME_SCOPE_PARAM,
  buildShiftListFilterSearchParams,
  filterShiftsByListFilters,
  isFutureShift,
  isShiftVisibleOnDspList,
  parseShiftListFiltersFromSearchParams,
  sortShiftsForTimeScope,
  type ShiftListFilterState
} from './shiftListFilters';

const NOW = new Date('2026-08-20T12:00:00.000Z');
const SORT_NOW = new Date('2026-08-18T16:00:00.000Z');

const shift = (overrides: Partial<NewShiftSchemaType>): NewShiftSchemaType =>
  ({
    id: 'shift-1',
    status: SHIFT_STATUS.SCHEDULED,
    draft: false,
    ...overrides
  }) as NewShiftSchemaType;

const filters = (
  overrides: Partial<ShiftListFilterState> = {}
): ShiftListFilterState => ({
  ...EMPTY_SHIFT_LIST_FILTERS,
  ...overrides
});

const baseShift = (
  overrides: Partial<NewShiftSchemaType> = {}
): NewShiftSchemaType => ({
  clientId: 'client-1',
  startedAt: '',
  endedAt: '',
  orgName: 'Org',
  serviceType: 'Wellness Check',
  synced: 1,
  draft: false,
  createdAt: '2026-08-01T08:00:00.000Z',
  updatedAt: '2026-08-01T08:00:00.000Z',
  ...overrides
});

const pastCompleted = baseShift({
  id: 'past-completed',
  status: SHIFT_STATUS.COMPLETED,
  startedAt: '2026-08-10T13:30:00.000Z',
  endedAt: '2026-08-10T21:30:00.000Z'
});

const olderCompleted = baseShift({
  id: 'older-completed',
  status: SHIFT_STATUS.COMPLETED,
  startedAt: '2026-08-07T13:30:00.000Z',
  endedAt: '2026-08-07T21:30:00.000Z'
});

const upcomingSoon = baseShift({
  id: 'upcoming-soon',
  status: SHIFT_STATUS.SCHEDULED,
  scheduledStartAt: '2026-10-07T13:30:00.000Z',
  scheduledEndAt: '2026-10-07T21:30:00.000Z'
});

const upcomingLater = baseShift({
  id: 'upcoming-later',
  status: SHIFT_STATUS.SCHEDULED,
  scheduledStartAt: '2026-10-12T13:30:00.000Z',
  scheduledEndAt: '2026-10-12T21:30:00.000Z'
});

describe('isShiftVisibleOnDspList', () => {
  it('hides cancelled, scheduled, draft, and running rows', () => {
    expect(
      isShiftVisibleOnDspList(shift({ status: SHIFT_STATUS.CANCELLED }))
    ).toBe(false);
    expect(
      isShiftVisibleOnDspList(shift({ status: SHIFT_STATUS.SCHEDULED }))
    ).toBe(false);
    expect(isShiftVisibleOnDspList(shift({ status: SHIFT_STATUS.DRAFT }))).toBe(
      false
    );
    expect(
      isShiftVisibleOnDspList(shift({ status: SHIFT_STATUS.RUNNING }))
    ).toBe(false);
  });

  it('keeps pending clock-in, completed, and approved rows', () => {
    expect(
      isShiftVisibleOnDspList(shift({ status: SHIFT_STATUS.PENDING_CLOCKIN }))
    ).toBe(true);
    expect(
      isShiftVisibleOnDspList(shift({ status: SHIFT_STATUS.COMPLETED }))
    ).toBe(true);
    expect(
      isShiftVisibleOnDspList(shift({ status: SHIFT_STATUS.APPROVED }))
    ).toBe(true);
  });

  it('hides manual time-entry form submissions until admin approves or rejects', () => {
    expect(
      isShiftVisibleOnDspList(
        shift({
          status: SHIFT_STATUS.COMPLETED,
          isManualTimeEntry: true
        })
      )
    ).toBe(false);
    expect(
      isShiftVisibleOnDspList(
        shift({
          status: SHIFT_STATUS.APPROVED,
          isManualTimeEntry: true
        })
      )
    ).toBe(true);
    expect(
      isShiftVisibleOnDspList(
        shift({
          status: SHIFT_STATUS.REJECTED,
          isManualTimeEntry: true
        })
      )
    ).toBe(true);
  });
});

describe('filterShiftsByListFilters status', () => {
  it('filters to approved shifts when the Approved status tab is active', () => {
    const approved = shift({
      id: 'approved-shift',
      status: SHIFT_STATUS.APPROVED,
      startedAt: '2026-08-10T13:30:00.000Z',
      endedAt: '2026-08-10T21:30:00.000Z'
    });
    const completed = shift({
      id: 'completed-shift',
      status: SHIFT_STATUS.COMPLETED,
      startedAt: '2026-08-11T13:30:00.000Z',
      endedAt: '2026-08-11T21:30:00.000Z'
    });

    const rows = filterShiftsByListFilters(
      [approved, completed],
      filters({ statuses: ['APPROVED'] }),
      NOW
    );

    expect(rows.map((row) => row.id)).toEqual(['approved-shift']);
  });
});

describe('filterShiftsByListFilters timeScope', () => {
  it('keeps a cancelled October shift in Future, not Past, when today is August', () => {
    const cancelledOctober = shift({
      id: 'oct-cancelled',
      status: SHIFT_STATUS.CANCELLED,
      scheduledStartAt: '2026-10-20T01:00:00.000Z',
      scheduledEndAt: '2026-10-20T09:00:00.000Z'
    });
    const completedJuly = shift({
      id: 'july-done',
      status: SHIFT_STATUS.COMPLETED,
      scheduledStartAt: '2026-07-10T01:00:00.000Z',
      scheduledEndAt: '2026-07-10T09:00:00.000Z',
      startedAt: '2026-07-10T01:00:00.000Z',
      endedAt: '2026-07-10T09:00:00.000Z'
    });

    const past = filterShiftsByListFilters(
      [cancelledOctober, completedJuly],
      filters({ timeScope: 'past' }),
      NOW
    );
    const future = filterShiftsByListFilters(
      [cancelledOctober, completedJuly],
      filters({ timeScope: 'future' }),
      NOW
    );

    expect(past.map((row) => row.id)).toEqual(['july-done']);
    expect(future.map((row) => row.id)).toEqual(['oct-cancelled']);
  });

  it('does not treat CANCELLED as Past when the scheduled date is still ahead', () => {
    const rows = filterShiftsByListFilters(
      [
        shift({
          id: 'future-cancelled',
          status: SHIFT_STATUS.CANCELLED,
          scheduledStartAt: '2026-10-14T01:00:00.000Z'
        })
      ],
      filters({ timeScope: 'past' }),
      NOW
    );

    expect(rows).toEqual([]);
  });
});

describe('shift time scope filters', () => {
  it('classifies scheduled future starts as future and completed shifts as past', () => {
    expect(isFutureShift(upcomingSoon, SORT_NOW)).toBe(true);
    expect(isFutureShift(pastCompleted, SORT_NOW)).toBe(false);
  });

  it('keeps running and ended shifts out of the future bucket', () => {
    expect(
      isFutureShift(
        baseShift({
          status: SHIFT_STATUS.RUNNING,
          startedAt: '2026-08-18T15:00:00.000Z'
        }),
        SORT_NOW
      )
    ).toBe(false);
    expect(
      isFutureShift(
        baseShift({
          status: SHIFT_STATUS.SCHEDULED,
          scheduledStartAt: '2026-10-12T13:30:00.000Z',
          endedAt: '2026-10-12T21:30:00.000Z'
        }),
        SORT_NOW
      )
    ).toBe(false);
  });

  it('filters the list to past or future shifts only', () => {
    const shifts = [pastCompleted, upcomingSoon, olderCompleted, upcomingLater];

    const past = filterShiftsByListFilters(
      shifts,
      { ...EMPTY_SHIFT_LIST_FILTERS, timeScope: 'past' },
      SORT_NOW
    ).map((row) => row.id);
    const future = filterShiftsByListFilters(
      shifts,
      { ...EMPTY_SHIFT_LIST_FILTERS, timeScope: 'future' },
      SORT_NOW
    ).map((row) => row.id);

    expect(past).toEqual(['past-completed', 'older-completed']);
    expect(future).toEqual(['upcoming-soon', 'upcoming-later']);
  });

  it('sorts All with future shifts above and prior shifts newest first', () => {
    const sorted = sortShiftsForTimeScope(
      [olderCompleted, upcomingLater, pastCompleted, upcomingSoon],
      'all',
      SORT_NOW
    ).map((row) => row.id);

    expect(sorted).toEqual([
      'upcoming-soon',
      'upcoming-later',
      'past-completed',
      'older-completed'
    ]);
  });

  it('sorts Past newest first and Future soonest first', () => {
    expect(
      sortShiftsForTimeScope(
        [olderCompleted, pastCompleted],
        'past',
        SORT_NOW
      ).map((row) => row.id)
    ).toEqual(['past-completed', 'older-completed']);

    expect(
      sortShiftsForTimeScope(
        [upcomingLater, upcomingSoon],
        'future',
        SORT_NOW
      ).map((row) => row.id)
    ).toEqual(['upcoming-soon', 'upcoming-later']);
  });

  it('persists past and future time scope in search params', () => {
    const pastParams = buildShiftListFilterSearchParams(new URLSearchParams(), {
      ...EMPTY_SHIFT_LIST_FILTERS,
      timeScope: 'past'
    });
    expect(pastParams.get(SHIFT_LIST_TIME_SCOPE_PARAM)).toBe('past');

    const parsedPast = parseShiftListFiltersFromSearchParams(pastParams);
    expect(parsedPast.timeScope).toBe('past');

    const allParams = buildShiftListFilterSearchParams(pastParams, {
      ...EMPTY_SHIFT_LIST_FILTERS,
      timeScope: 'all'
    });
    expect(allParams.get(SHIFT_LIST_TIME_SCOPE_PARAM)).toBeNull();
    expect(parseShiftListFiltersFromSearchParams(allParams).timeScope).toBe(
      'all'
    );
  });
});
