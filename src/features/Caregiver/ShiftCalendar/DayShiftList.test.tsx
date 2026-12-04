// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import DayShiftList from './DayShiftList';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count != null ? `${key}:${options.count}` : key
  })
}));

vi.mock('./shiftCalendarUtils', () => ({
  formatShiftTimeRange: () => 'Time not set',
  getShiftStatusLabel: () => 'Draft',
  getVisitClientName: () => 'Shelby Cox'
}));

afterEach(() => {
  cleanup();
});

const draft = (id: string) =>
  ({ id, draft: true, clientName: 'Shelby Cox' }) as unknown as MyShiftVisit;

describe('DayShiftList (Shift Details panel entries)', () => {
  it('lists every entry of the selected day, including same-client drafts', () => {
    const visits = [draft('v1'), draft('v2'), draft('v3')];
    render(
      <DayShiftList
        visits={visits}
        selectedVisitId="v1"
        onSelectVisit={() => {}}
      />
    );
    const list = screen.getByTestId('shift-details-entries');
    expect(list.querySelectorAll('li')).toHaveLength(3);
    expect(screen.getAllByText('Shelby Cox')).toHaveLength(3);
    expect(screen.getByText('calendar.shiftsOnDay:3')).toBeTruthy();
  });

  it('marks the selected entry and selects another on click', () => {
    const onSelectVisit = vi.fn();
    const visits = [draft('v1'), draft('v2'), draft('v3')];
    render(
      <DayShiftList
        visits={visits}
        selectedVisitId="v2"
        onSelectVisit={onSelectVisit}
      />
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false'
    ]);
    fireEvent.click(buttons[2]);
    expect(onSelectVisit).toHaveBeenCalledWith(visits[2]);
  });

  it('renders nothing for a day without shifts', () => {
    const { container } = render(
      <DayShiftList
        visits={[]}
        selectedVisitId={null}
        onSelectVisit={() => {}}
      />
    );
    expect(container.innerHTML).toBe('');
  });
});
