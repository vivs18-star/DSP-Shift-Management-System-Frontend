// @vitest-environment jsdom
import { Component, type ReactNode } from 'react';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import RouteErrorBoundary from '@/router/RouteErrorBoundary';

import CurrentShift from './index';

const state = vi.hoisted(() => ({
  visits: [
    {
      id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      clientId: 'A',
      status: 'RUNNING',
      startedAt: new Date().toISOString(),
      endedAt: '',
      patient: { firstName: 'Client', lastName: 'A' },
      notes: 'A notes',
      checklist: 'A checklist'
    },
    {
      id: 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff',
      clientId: 'B',
      status: 'RUNNING',
      startedAt: new Date().toISOString(),
      endedAt: '',
      patient: { firstName: 'Client', lastName: 'B' },
      notes: 'B notes',
      checklist: 'B checklist'
    }
  ]
}));
const localData = vi.hoisted(() => ({
  override: undefined as unknown,
  useOverride: false
}));
vi.mock('@api/newShift', () => ({
  useLocalVisits: () => ({
    data: localData.useOverride ? localData.override : state.visits,
    isLoading: false
  })
}));
const syncState = vi.hoisted(() => ({
  isOnline: true,
  reconciled: true,
  synced: true,
  isSyncing: false,
  initialSyncSettled: true
}));
vi.mock('@hooks/useOfflineFormSync', () => ({
  useOfflineSync: () => syncState
}));
vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: vi.fn() },
  useTranslation: () => ({ t: (key: string) => key })
}));
vi.mock('@features/Caregiver/shared/useDspClockInBusy', () => ({
  useDspClockInBusy: () => ({ isClockInBusy: false })
}));
const listState = vi.hoisted(() => ({ throwInList: false }));
vi.mock('@features/Caregiver/HomeVisits', () => ({
  default: () => {
    if (listState.throwInList) throw new Error('shift list exploded');
    return <div data-testid="shift-list">Shifts</div>;
  }
}));
vi.mock('@features/Caregiver/shared/AddTimeEntryFlow', () => ({
  default: () => null
}));
vi.mock('@sentry/react', () => ({ captureException: vi.fn() }));
vi.mock('@lib/Common/ErrorBoundary/Error', () => ({
  default: () => <p data-testid="route-error-screen">Something went wrong</p>,
  Error: () => <p data-testid="route-error-screen">Something went wrong</p>
}));
vi.mock('@/features/Authentication/utils', () => ({ handleLogout: vi.fn() }));
vi.mock('./StaleShiftModal', () => ({ default: () => null }));
vi.mock('./SyncStatusChip', () => ({ default: () => null }));
vi.mock('@features/Caregiver/NewShift', () => ({
  default: ({ visitId }: { visitId: string }) => {
    const visit = state.visits.find((row) => row.id === visitId)!;
    return (
      <div data-testid="selected-visit" data-visit-id={visitId}>
        <p>{visit.notes}</p>
        <p>{visit.checklist}</p>
      </div>
    );
  }
}));

afterEach(() => {
  cleanup();
  listState.throwInList = false;
  localData.useOverride = false;
  localData.override = undefined;
  state.visits[1].status = 'RUNNING';
  state.visits[1].endedAt = '';
  Object.assign(syncState, {
    isOnline: true,
    reconciled: true,
    synced: true,
    isSyncing: false,
    initialSyncSettled: true
  });
});

describe('Current Shift with no visits on the device', () => {
  it('shows No active shift once the first sync settled, even if it failed', () => {
    const saved = state.visits.splice(0, state.visits.length);
    // A failed / timed-out first sync: synced=true but never reconciled.
    Object.assign(syncState, {
      isOnline: true,
      reconciled: false,
      synced: true,
      isSyncing: false,
      initialSyncSettled: true
    });
    try {
      render(
        <MemoryRouter initialEntries={['/current-shift']}>
          <CurrentShift />
        </MemoryRouter>
      );
      expect(screen.queryByText('currentShift.loading')).toBeNull();
      expect(screen.getByText('currentShift.noActiveTitle')).toBeTruthy();
      expect(screen.getByText('currentShift.backToMain')).toBeTruthy();
    } finally {
      state.visits.push(...saved);
    }
  });

  it('shows the loading card while the first sync is still running', () => {
    const saved = state.visits.splice(0, state.visits.length);
    Object.assign(syncState, {
      isOnline: true,
      reconciled: false,
      synced: false,
      isSyncing: true,
      initialSyncSettled: false
    });
    try {
      render(
        <MemoryRouter initialEntries={['/current-shift']}>
          <CurrentShift />
        </MemoryRouter>
      );
      expect(screen.getByText('currentShift.loading')).toBeTruthy();
    } finally {
      state.visits.push(...saved);
    }
  });
});

describe('Current Shift with independent overlapping visits', () => {
  it('lists both clients and switches the visit passed to the documentation form', () => {
    render(
      <MemoryRouter
        initialEntries={[
          '/current-shift?visitId=aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
        ]}
      >
        <CurrentShift />
      </MemoryRouter>
    );
    expect(
      screen
        .getByRole('button', { name: 'Client A' })
        .getAttribute('aria-pressed')
    ).toBe('true');
    expect(screen.getByText('A notes')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Client B' }));
    expect(
      screen.getByTestId('selected-visit').getAttribute('data-visit-id')
    ).toBe('bbbbbbbb-cccc-4ddd-8eee-ffffffffffff');
    expect(screen.getByText('B notes')).toBeTruthy();
    expect(screen.getByText('B checklist')).toBeTruthy();
    expect(screen.queryByText('A notes')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Client A' }));
    expect(screen.getByText('A notes')).toBeTruthy();
    expect(screen.getByText('A checklist')).toBeTruthy();
  });

  it('opens A when the selected B has ended without ending A', () => {
    state.visits[1].status = 'COMPLETED';
    state.visits[1].endedAt = new Date().toISOString();
    render(
      <MemoryRouter
        initialEntries={[
          '/current-shift?visitId=bbbbbbbb-cccc-4ddd-8eee-ffffffffffff'
        ]}
      >
        <CurrentShift />
      </MemoryRouter>
    );
    expect(
      screen.getByTestId('selected-visit').getAttribute('data-visit-id')
    ).toBe('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
    expect(state.visits[0].status).toBe('RUNNING');
    expect(state.visits[0].endedAt).toBe('');
  });
});

describe('Current Shift never renders a blank page (#1076)', () => {
  it('keeps the No active shift card when the shift list throws', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const saved = state.visits.splice(0, state.visits.length);
    listState.throwInList = true;
    try {
      render(
        <MemoryRouter initialEntries={['/current-shift']}>
          <CurrentShift />
        </MemoryRouter>
      );
      expect(screen.getByText('currentShift.noActiveTitle')).toBeTruthy();
      expect(screen.getByText('currentShift.backToMain')).toBeTruthy();
      expect(screen.getByTestId('current-shift-list-error')).toBeTruthy();
      expect(screen.queryByTestId('shift-list')).toBeNull();
    } finally {
      state.visits.push(...saved);
      consoleError.mockRestore();
    }
  });

  it.each([
    ['an object', { data: [] }],
    ['a string', 'corrupt'],
    ['null entries', [null, undefined]]
  ])('shows No active shift when local visits are %s', (_label, value) => {
    localData.useOverride = true;
    localData.override = value;
    render(
      <MemoryRouter initialEntries={['/current-shift']}>
        <CurrentShift />
      </MemoryRouter>
    );
    expect(screen.getByText('currentShift.noActiveTitle')).toBeTruthy();
    expect(screen.getByTestId('shift-list')).toBeTruthy();
  });
});

describe('Current Shift QA crash switch (#1076)', () => {
  class TestBoundary extends Component<
    { children: ReactNode },
    { message: string | null }
  > {
    state = { message: null as string | null };

    static getDerivedStateFromError(error: Error) {
      return { message: error.message };
    }

    render() {
      return this.state.message !== null ? (
        <p data-testid="route-fallback">{this.state.message}</p>
      ) : (
        this.props.children
      );
    }
  }
  it('replaces only the shift list with its fallback for ?qaCurrentShiftCrash=list', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const saved = state.visits.splice(0, state.visits.length);
    try {
      render(
        <MemoryRouter
          initialEntries={['/current-shift?qaCurrentShiftCrash=list']}
        >
          <CurrentShift />
        </MemoryRouter>
      );
      expect(screen.getByText('currentShift.noActiveTitle')).toBeTruthy();
      expect(screen.getByTestId('current-shift-list-error')).toBeTruthy();
      expect(screen.queryByTestId('shift-list')).toBeNull();
    } finally {
      state.visits.push(...saved);
      consoleError.mockRestore();
    }
  });

  it('replaces only the shift form with its fallback for ?qaCurrentShiftCrash=form', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      render(
        <MemoryRouter
          initialEntries={[
            '/current-shift?visitId=aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee&qaCurrentShiftCrash=form'
          ]}
        >
          <CurrentShift />
        </MemoryRouter>
      );
      expect(screen.getByTestId('current-shift-form-error')).toBeTruthy();
      expect(screen.queryByTestId('selected-visit')).toBeNull();
      expect(screen.getByRole('button', { name: 'Client A' })).toBeTruthy();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('throws from the page for ?qaCurrentShiftCrash=page so the route boundary shows', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      render(
        <TestBoundary>
          <MemoryRouter
            initialEntries={['/current-shift?qaCurrentShiftCrash=page']}
          >
            <CurrentShift />
          </MemoryRouter>
        </TestBoundary>
      );
      expect(screen.getByTestId('route-fallback').textContent).toMatch(
        /qaCurrentShiftCrash=page/
      );
      expect(screen.queryByText('currentShift.noActiveTitle')).toBeNull();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('renders the page normally without the switch', () => {
    const saved = state.visits.splice(0, state.visits.length);
    try {
      render(
        <MemoryRouter initialEntries={['/current-shift']}>
          <CurrentShift />
        </MemoryRouter>
      );
      expect(screen.getByTestId('shift-list')).toBeTruthy();
      expect(screen.queryByTestId('current-shift-list-error')).toBeNull();
    } finally {
      state.visits.push(...saved);
    }
  });

  it('shows the real page again once the switch is removed from the URL (#1114)', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const saved = state.visits.splice(0, state.visits.length);
    const DropSwitch = () => {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate('/current-shift')}>
          drop switch
        </button>
      );
    };
    try {
      render(
        <MemoryRouter
          initialEntries={['/current-shift?qaCurrentShiftCrash=page']}
        >
          <DropSwitch />
          <RouteErrorBoundary>
            <CurrentShift />
          </RouteErrorBoundary>
        </MemoryRouter>
      );
      expect(screen.getByTestId('route-error-screen')).toBeTruthy();
      expect(screen.queryByTestId('shift-list')).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'drop switch' }));

      expect(screen.queryByTestId('route-error-screen')).toBeNull();
      expect(screen.getByText('currentShift.noActiveTitle')).toBeTruthy();
      expect(screen.getByTestId('shift-list')).toBeTruthy();
    } finally {
      state.visits.push(...saved);
      consoleError.mockRestore();
    }
  });
});

vi.mock('../MyShift/components/MyShiftPrimitives', () => ({
  DashboardCard: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  )
}));
