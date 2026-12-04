// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const patientQuery = vi.hoisted(() => ({
  useGetPatientListOffline: vi.fn()
}));
const offlineSync = vi.hoisted(() => ({
  useOfflineSync: vi.fn()
}));

vi.mock('@api/patient', () => patientQuery);
vi.mock('@hooks/useOfflineFormSync', () => offlineSync);

vi.mock('@api/types/user.dto', () => ({
  USER_ROLE: { ADMIN: 'ADMIN', DSP: 'DSP' }
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: {
    CLIENTS: { path: '/dsp/my-clients', headerName: 'My Clients' },
    ADMIN_DASHBOARD: { path: '/dsp/main' }
  }
}));

vi.mock('@redux/ducks/user', () => ({
  currentUser: (state: unknown) => state
}));

vi.mock('react-redux', () => ({
  useSelector: () => ({ role: { slug: 'DSP' } })
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

/**
 * When set, `setSearchParams` is swallowed: the URL keeps its old `?view=`
 * value, like a router navigation that is still pending or never applied.
 */
const routerControl = vi.hoisted(() => ({
  dropSearchParamUpdates: false,
  /** When set, `setSearchParams` calls queue here until the test flushes them. */
  deferSearchParamUpdates: false,
  deferred: [] as Array<() => void>
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useSearchParams: () => {
      const [params, setParams] = actual.useSearchParams();
      const set: typeof setParams = (...args) => {
        if (routerControl.dropSearchParamUpdates) return;
        if (routerControl.deferSearchParamUpdates) {
          routerControl.deferred.push(() => setParams(...args));
          return;
        }
        setParams(...args);
      };
      return [params, set] as ReturnType<typeof actual.useSearchParams>;
    }
  };
});

vi.mock('@hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobileLayout: false })
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

vi.mock('@lib/Common/Input', () => ({
  default: ({
    value,
    onChange,
    onClear
  }: {
    value?: string;
    onChange?: React.ChangeEventHandler<HTMLInputElement>;
    onClear?: () => void;
  }) => (
    <>
      <input aria-label="search" value={value ?? ''} onChange={onChange} />
      {value ? (
        <button type="button" aria-label="Clear search" onClick={onClear} />
      ) : null}
    </>
  )
}));

vi.mock('@lib/Common/Skeleton', () => ({
  ClientGridSkeleton: ({ columnsClassName }: { columnsClassName?: string }) => (
    <div data-testid="clients-skeleton" className={columnsClassName} />
  )
}));

vi.mock('./ClientCard', () => ({
  default: ({
    client,
    layout
  }: {
    client: { firstName: string };
    layout?: string;
  }) => <div data-testid={`client-${layout}`}>{client.firstName}</div>
}));

import Clients from './index';

const CLIENTS = [
  {
    id: '1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    address: '1 Main St',
    createdAt: '2026-01-01T00:00:00Z'
  },
  {
    id: '2',
    firstName: 'Alan',
    lastName: 'Turing',
    address: '2 Main St',
    createdAt: '2026-02-01T00:00:00Z'
  }
];

const syncState = (overrides: Record<string, unknown> = {}) => ({
  isSyncing: false,
  initialSyncSettled: true,
  ...overrides
});

const queryState = (overrides: Record<string, unknown> = {}) => ({
  data: CLIENTS,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
  ...overrides
});

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
};

const renderPage = (entry = '/dsp/my-clients') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Clients />
      <LocationProbe />
    </MemoryRouter>
  );

afterEach(cleanup);

describe('DSP My Clients page', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    routerControl.dropSearchParamUpdates = false;
    routerControl.deferSearchParamUpdates = false;
    routerControl.deferred = [];
    patientQuery.useGetPatientListOffline.mockReset();
    offlineSync.useOfflineSync.mockReset();
    offlineSync.useOfflineSync.mockReturnValue(syncState());
    patientQuery.useGetPatientListOffline.mockReturnValue(queryState());
  });

  it('keeps showing cached clients while a background sync runs', () => {
    offlineSync.useOfflineSync.mockReturnValue(
      syncState({ isSyncing: true, initialSyncSettled: false })
    );

    renderPage();

    expect(screen.queryByTestId('clients-skeleton')).toBeNull();
    expect(screen.getByText('Ada')).toBeTruthy();
    expect(screen.getByText('Alan')).toBeTruthy();
  });

  it('shows placeholders only until the first sync settles when nothing is cached', () => {
    patientQuery.useGetPatientListOffline.mockReturnValue(
      queryState({ data: [] })
    );
    offlineSync.useOfflineSync.mockReturnValue(
      syncState({ isSyncing: true, initialSyncSettled: false })
    );
    const { rerender } = renderPage();
    expect(screen.getByTestId('clients-skeleton')).toBeTruthy();

    offlineSync.useOfflineSync.mockReturnValue(
      syncState({ isSyncing: true, initialSyncSettled: true })
    );
    rerender(
      <MemoryRouter initialEntries={['/dsp/my-clients']}>
        <Clients />
      </MemoryRouter>
    );
    expect(screen.queryByTestId('clients-skeleton')).toBeNull();
    expect(screen.getByText('clients.noClients')).toBeTruthy();
  });

  it('shows an error with a retry instead of placeholders when the read fails', () => {
    const refetch = vi.fn();
    patientQuery.useGetPatientListOffline.mockReturnValue(
      queryState({ data: undefined, isError: true, refetch })
    );
    offlineSync.useOfflineSync.mockReturnValue(
      syncState({ isSyncing: true, initialSyncSettled: false })
    );

    renderPage();

    expect(screen.queryByTestId('clients-skeleton')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByText('clients.retry'));
    expect(refetch).toHaveBeenCalled();
  });

  it('switches between the grid and the list layout', () => {
    renderPage();

    const list = screen.getByTestId('clients-list');
    expect(list.getAttribute('data-layout')).toBe('grid');
    expect(screen.getAllByTestId('client-grid')).toHaveLength(2);

    const gridButton = screen.getByLabelText('viewMode.gridView');
    const listButton = screen.getByLabelText('viewMode.listView');
    expect(gridButton.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(listButton);

    expect(
      screen.getByTestId('clients-list').getAttribute('data-layout')
    ).toBe('list');
    expect(screen.getAllByTestId('client-list')).toHaveLength(2);
    expect(listButton.getAttribute('aria-pressed')).toBe('true');
    expect(gridButton.getAttribute('aria-pressed')).toBe('false');
    expect(window.sessionStorage.getItem('dsp-my-clients-view-mode')).toBe(
      'list'
    );
    expect(screen.getByTestId('location-search').textContent).toBe(
      '?view=list'
    );

    fireEvent.click(screen.getByLabelText('viewMode.gridView'));
    expect(
      screen.getByTestId('clients-list').getAttribute('data-layout')
    ).toBe('grid');
    expect(
      screen
        .getByLabelText('viewMode.gridView')
        .getAttribute('aria-pressed')
    ).toBe('true');
    expect(screen.getByTestId('location-search').textContent).toBe(
      '?view=grid'
    );
  });

  it('switches layout on click even while the URL still says the old mode', () => {
    routerControl.dropSearchParamUpdates = true;
    renderPage('/dsp/my-clients?view=grid');

    expect(
      screen.getByTestId('clients-list').getAttribute('data-layout')
    ).toBe('grid');

    fireEvent.click(screen.getByLabelText('viewMode.listView'));

    expect(
      screen.getByTestId('clients-list').getAttribute('data-layout')
    ).toBe('list');
    expect(screen.getAllByTestId('client-list')).toHaveLength(2);
    expect(
      screen.getByLabelText('viewMode.listView').getAttribute('aria-pressed')
    ).toBe('true');
    expect(
      screen.getByLabelText('viewMode.gridView').getAttribute('aria-pressed')
    ).toBe('false');
    expect(window.sessionStorage.getItem('dsp-my-clients-view-mode')).toBe(
      'list'
    );

    fireEvent.click(screen.getByLabelText('viewMode.gridView'));
    expect(
      screen.getByTestId('clients-list').getAttribute('data-layout')
    ).toBe('grid');
    expect(
      screen.getByLabelText('viewMode.gridView').getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('keeps the last picked mode when earlier URL writes land late', () => {
    routerControl.deferSearchParamUpdates = true;
    renderPage('/dsp/my-clients?view=grid');

    // Quick clicks: List, Grid, List. The router applies the URL writes later.
    fireEvent.click(screen.getByLabelText('viewMode.listView'));
    fireEvent.click(screen.getByLabelText('viewMode.gridView'));
    fireEvent.click(screen.getByLabelText('viewMode.listView'));

    const expectList = () => {
      expect(
        screen.getByTestId('clients-list').getAttribute('data-layout')
      ).toBe('list');
      expect(
        screen
          .getByLabelText('viewMode.listView')
          .getAttribute('aria-pressed')
      ).toBe('true');
      expect(
        screen
          .getByLabelText('viewMode.gridView')
          .getAttribute('aria-pressed')
      ).toBe('false');
    };
    expectList();

    const queued = routerControl.deferred.splice(0);
    expect(queued).toHaveLength(3);
    for (const apply of queued) {
      act(() => apply());
      expectList();
    }
    expect(screen.getByTestId('location-search').textContent).toBe(
      '?view=list'
    );
  });

  it('opens in the list layout when the URL asks for it', () => {
    renderPage('/dsp/my-clients?view=list');

    expect(
      screen.getByTestId('clients-list').getAttribute('data-layout')
    ).toBe('list');
    expect(screen.getAllByTestId('client-list')).toHaveLength(2);
    expect(
      screen.getByLabelText('viewMode.listView').getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('keeps the list layout after the page remounts', () => {
    const first = renderPage();
    fireEvent.click(screen.getByLabelText('viewMode.listView'));
    first.unmount();

    renderPage();
    expect(
      screen.getByTestId('clients-list').getAttribute('data-layout')
    ).toBe('list');
  });

  it('restores the full client list when the search is cleared', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('search'), {
      target: { value: 'zzqqxx' }
    });
    expect(screen.getByText('clients.noClients')).toBeTruthy();
    expect(screen.queryByText('Ada')).toBeNull();

    fireEvent.click(screen.getByLabelText('Clear search'));

    expect(
      (screen.getByLabelText('search') as HTMLInputElement).value
    ).toBe('');
    expect(screen.queryByText('clients.noClients')).toBeNull();
    expect(screen.getByText('Ada')).toBeTruthy();
    expect(screen.getByText('Alan')).toBeTruthy();
  });

  it('offers a "Clear search" action in the empty state that restores the list', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('search'), {
      target: { value: 'zzqqxx' }
    });
    expect(screen.getByText('clients.noClients')).toBeTruthy();

    fireEvent.click(screen.getByTestId('clients-clear-search'));

    expect(
      (screen.getByLabelText('search') as HTMLInputElement).value
    ).toBe('');
    expect(screen.queryByText('clients.noClients')).toBeNull();
    expect(screen.queryByTestId('clients-clear-search')).toBeNull();
    expect(screen.getByText('Ada')).toBeTruthy();
    expect(screen.getByText('Alan')).toBeTruthy();
  });

  it('does not offer "Clear search" when there are no clients and no search', () => {
    patientQuery.useGetPatientListOffline.mockReturnValue(
      queryState({ data: [] })
    );
    renderPage();

    expect(screen.getByText('clients.noClients')).toBeTruthy();
    expect(screen.queryByTestId('clients-clear-search')).toBeNull();
  });

  it('uses the list layout for placeholders while in list mode', () => {
    patientQuery.useGetPatientListOffline.mockReturnValue(
      queryState({ data: undefined, isLoading: true })
    );
    renderPage('/dsp/my-clients?view=list');

    expect(screen.getByTestId('clients-skeleton').className).toBe(
      'grid-cols-1'
    );
  });
});
