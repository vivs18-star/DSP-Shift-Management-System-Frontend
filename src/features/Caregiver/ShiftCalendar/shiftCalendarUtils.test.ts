import { describe, expect, it } from 'vitest';

import {
  getVisitsForSelectedDay,
  groupVisitsByDay,
  monthGridDates
} from './shiftCalendarUtils';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

const timeNotSetVisit = (id: string): MyShiftVisit =>
  ({
    id,
    startedAt: '',
    endedAt: '',
    scheduledStartAt: null,
    scheduledEndAt: null,
    orgName: 'Org',
    serviceType: 'Wellness Check',
    synced: 1,
    draft: true,
    clientId: '',
    clientName: 'Shelby Cox',
    createdAt: new Date(2026, 10, 15, 12, 0).toISOString(),
    updatedAt: new Date(2026, 10, 15, 12, 0).toISOString()
  }) as unknown as MyShiftVisit;

describe('getVisitsForSelectedDay', () => {
  const dates = monthGridDates(new Date(2026, 10, 1));
  const visits = [
    timeNotSetVisit('v1'),
    timeNotSetVisit('v2'),
    timeNotSetVisit('v3')
  ];
  const visitsByDay = groupVisitsByDay(visits, dates);

  it('returns the cell visits when the selected date has a time of day (today)', () => {
    const cellKey = new Date(2026, 10, 15).toISOString();
    expect(visitsByDay[cellKey]).toHaveLength(3);

    // "Today" is initialised with `new Date()`, which is not local midnight.
    const selected = new Date(2026, 10, 15, 4, 48, 58);
    const result = getVisitsForSelectedDay(visitsByDay, dates, selected);
    expect(result.map((visit) => visit.id)).toEqual(['v1', 'v2', 'v3']);
  });

  it('returns the cell visits for a late-evening selected time', () => {
    const selected = new Date(2026, 10, 15, 23, 30);
    expect(getVisitsForSelectedDay(visitsByDay, dates, selected)).toHaveLength(
      3
    );
  });

  it('returns the cell visits when the selected date is local midnight', () => {
    const selected = new Date(2026, 10, 15);
    expect(getVisitsForSelectedDay(visitsByDay, dates, selected)).toHaveLength(
      3
    );
  });

  it('returns an empty list for a day without visits or outside the grid', () => {
    expect(
      getVisitsForSelectedDay(visitsByDay, dates, new Date(2026, 10, 16, 9))
    ).toEqual([]);
    expect(
      getVisitsForSelectedDay(visitsByDay, dates, new Date(2027, 5, 1, 9))
    ).toEqual([]);
  });
});
