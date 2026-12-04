// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import MonthGrid, { MONTH_GRID_COLUMNS_CLASS } from './MonthGrid';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

vi.mock('./shiftCalendarUtils', () => ({
  getWeekdayLabels: () => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  isSameCalendarDay: (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate(),
  formatShiftTimeRange: () => '9:00 AM - 5:00 PM',
  getVisitClientName: () => 'A Very Long Client Name That Must Truncate'
}));

afterEach(() => {
  cleanup();
});

function buildDates(): Date[] {
  const start = new Date(2026, 10, 1);
  start.setDate(start.getDate() - start.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function renderGrid() {
  const dates = buildDates();
  const visitsByDay: Record<string, MyShiftVisit[]> = {
    [dates[10].toISOString()]: [{ id: 'v1' } as unknown as MyShiftVisit]
  };
  return render(
    <MonthGrid
      dates={dates}
      monthDate={new Date(2026, 10, 1)}
      selectedDate={new Date(2026, 10, 15)}
      selectedVisitId={null}
      visitsByDay={visitsByDay}
      onSelectDate={() => {}}
      onSelectVisit={() => {}}
    />
  );
}

describe('MonthGrid (My Calendar month view)', () => {
  it('uses seven shrinkable equal columns for weekdays and days', () => {
    expect(MONTH_GRID_COLUMNS_CLASS).toBe(
      'grid-cols-[repeat(7,minmax(0,1fr))]'
    );
    renderGrid();
    const weekdays = screen.getByTestId('month-grid-weekdays');
    const days = screen.getByTestId('month-grid-days');
    expect(weekdays.className).toContain(MONTH_GRID_COLUMNS_CLASS);
    expect(days.className).toContain(MONTH_GRID_COLUMNS_CLASS);
    expect(weekdays.children).toHaveLength(7);
    expect(days.children).toHaveLength(42);
  });

  it('has no fixed or minimum widths that force sideways scrolling', () => {
    const { container } = renderGrid();
    const all = [container, ...Array.from(container.querySelectorAll('*'))];
    for (const element of all) {
      const className =
        typeof (element as HTMLElement).className === 'string'
          ? (element as HTMLElement).className
          : '';
      expect(className).not.toMatch(/(^|\s)(md:)?min-w-\[\d+px\]/);
      expect(className).not.toMatch(/(^|\s)overflow-x-(auto|scroll)/);
    }
  });

  it('lets every day cell shrink below its content width', () => {
    renderGrid();
    const days = screen.getByTestId('month-grid-days');
    for (const cell of Array.from(days.children)) {
      expect(cell.className).toMatch(/(^|\s)min-w-0(\s|$)/);
    }
  });
});
