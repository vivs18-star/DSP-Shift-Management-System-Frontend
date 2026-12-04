// @vitest-environment jsdom
import type { ReactNode } from 'react';

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import GlobalShiftReminderProvider from './GlobalShiftReminderProvider';

const VISIT_A = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const VISIT_B = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
const twoHoursAgo = () => new Date(Date.now() - 2 * 3_600_000).toISOString();

const state = vi.hoisted(() => ({
  visits: [] as Record<string, unknown>[],
  fetchDueReminders: vi.fn()
}));

vi.mock('@/db/secureDataBase', () => ({
  secureDB: { encrypt: vi.fn(), decrypt: vi.fn() }
}));
vi.mock('@api/newShift', () => ({
  useLocalVisits: () => ({ data: state.visits, refetch: vi.fn() })
}));
vi.mock('@api/reminder', () => ({
  fetchDueReminders: state.fetchDueReminders,
  useAcknowledgeReminder: () => ({ mutateAsync: vi.fn() })
}));
vi.mock('@redux/hooks', () => ({
  useAppSelector: () => ({ role: { slug: 'DSP' } })
}));
vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: vi.fn() },
  useTranslation: () => ({
    t: (key: string, opts?: { name?: string; defaultValue?: string }) =>
      key === 'reminders.forClient' ? `For ${opts?.name}` : key
  })
}));
vi.mock('@/helper', () => ({ showToast: vi.fn() }));
vi.mock('@lib/Common/Modal', () => ({
  default: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) =>
    isOpen ? <div role="dialog">{children}</div> : null
}));
vi.mock('@lib/Common/Button', () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  state.fetchDueReminders.mockReset();
});

const runningVisit = (id: string, firstName: string) => ({
  id,
  clientId: firstName,
  status: 'RUNNING',
  startedAt: twoHoursAgo(),
  endedAt: '',
  patient: { firstName, lastName: 'Client' }
});

describe('interval reminders with two open client shifts', () => {
  it('checks reminders for both shifts and names the client on the prompt', async () => {
    state.visits = [
      runningVisit(VISIT_A, 'Alpha'),
      runningVisit(VISIT_B, 'Bravo')
    ];
    state.fetchDueReminders.mockImplementation(({ visitId }) =>
      Promise.resolve(
        visitId === VISIT_A
          ? [
              {
                assignmentId: 'as-1',
                reminderId: 'r-1',
                title: 'Reposition',
                body: 'Reposition the client',
                isRequired: true,
                occurrenceType: 'INTERVAL',
                occurrenceKey: `${VISIT_A}:INTERVAL:2`
              }
            ]
          : []
      )
    );

    render(
      <GlobalShiftReminderProvider>
        <div />
      </GlobalShiftReminderProvider>
    );

    await waitFor(() =>
      expect(state.fetchDueReminders).toHaveBeenCalledTimes(2)
    );
    expect(state.fetchDueReminders).toHaveBeenCalledWith({
      visitId: VISIT_A,
      eventType: 'INTERVAL',
      elapsedHours: 2
    });
    expect(state.fetchDueReminders).toHaveBeenCalledWith({
      visitId: VISIT_B,
      eventType: 'INTERVAL',
      elapsedHours: 2
    });
    expect(await screen.findByText('For Alpha Client')).toBeTruthy();
  });

  it('does not add a client label with a single open shift', async () => {
    state.visits = [runningVisit(VISIT_A, 'Alpha')];
    state.fetchDueReminders.mockResolvedValue([
      {
        assignmentId: 'as-1',
        reminderId: 'r-1',
        title: 'Reposition',
        body: 'Reposition the client',
        isRequired: true,
        occurrenceType: 'INTERVAL',
        occurrenceKey: `${VISIT_A}:INTERVAL:2`
      }
    ]);
    render(
      <GlobalShiftReminderProvider>
        <div />
      </GlobalShiftReminderProvider>
    );
    expect(await screen.findByText('Reposition the client')).toBeTruthy();
    expect(screen.queryByText(/^For /)).toBeNull();
  });
});
