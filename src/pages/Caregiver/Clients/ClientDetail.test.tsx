// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const CLIENT_ID = '3f1c2a4e-9b7d-4c1e-8a2f-1234567890ab';

const mocks = vi.hoisted(() => ({
  useGetClientById: vi.fn(),
  navigate: vi.fn(),
  params: {} as { id?: string }
}));

vi.mock('@api/patient', () => ({
  useGetClientById: mocks.useGetClientById
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: { CLIENTS: { path: '/dsp/my-clients' } }
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useParams: () => mocks.params
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

vi.mock('@features/admin/Clients/components/ClientFormTabBar', () => ({
  default: ({
    tabs,
    onChange
  }: {
    tabs: { id: string; label: string }[];
    onChange: (id: string) => void;
  }) => (
    <div>
      {tabs.map((tab) => (
        <button key={tab.id} type="button" onClick={() => onChange(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  )
}));

vi.mock('@features/Caregiver/Clients/ClientChecklistTab', () => ({
  default: ({ clientId }: { clientId: string }) => (
    <div data-testid="checklist-tab">{clientId}</div>
  )
}));

vi.mock('@features/Caregiver/Clients/ClientDetail', () => ({
  default: ({ client }: { client: { firstName: string } }) => (
    <div data-testid="client-info">{client.firstName}</div>
  )
}));

vi.mock('@features/Caregiver/HomeVisits', () => ({
  default: () => <div data-testid="client-visits" />
}));

vi.mock('@lib/Common/Icon', () => ({ default: () => null }));

vi.mock('@lib/Common/Skeleton', () => ({
  DspClientDetailPageSkeleton: () => <div data-testid="detail-skeleton" />
}));

import ClientDetailPage from './ClientDetail';

afterEach(cleanup);

describe('DSP client detail page (/dsp/my-clients/:id)', () => {
  beforeEach(() => {
    mocks.useGetClientById.mockReset();
    mocks.navigate.mockReset();
    mocks.params = { id: CLIENT_ID };
  });

  it('loads the client from the URL id and shows its detail and Checklist tab', () => {
    mocks.useGetClientById.mockReturnValue({
      data: { id: CLIENT_ID, firstName: 'Isabella' },
      isLoading: false
    });

    render(<ClientDetailPage />);

    expect(mocks.useGetClientById).toHaveBeenCalledWith(CLIENT_ID, true);
    expect(screen.getByText('clientDetail.title')).toBeTruthy();
    expect(screen.getByTestId('client-info').textContent).toBe('Isabella');

    fireEvent.click(screen.getByText('clientDetail.tabs.checklist'));
    expect(screen.getByTestId('checklist-tab').textContent).toBe(CLIENT_ID);
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('renders the client from the API envelope ({ success, message, data }) (#1003)', () => {
    mocks.useGetClientById.mockReturnValue({
      data: {
        success: true,
        message: 'Success',
        data: { id: CLIENT_ID, firstName: 'Isabella' }
      },
      isLoading: false,
      isError: false
    });

    render(<ClientDetailPage />);

    expect(screen.getByTestId('client-info').textContent).toBe('Isabella');
    expect(screen.getByTestId('client-visits')).toBeTruthy();
    expect(screen.queryByTestId('detail-skeleton')).toBeNull();
    expect(screen.queryByTestId('dsp-client-not-found')).toBeNull();
  });

  it('offers a way back to My Clients from the not-found state', () => {
    mocks.params = { id: '1' };
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false
    });

    render(<ClientDetailPage />);

    fireEvent.click(screen.getByTestId('dsp-client-not-found-back'));
    expect(mocks.navigate).toHaveBeenCalledWith('/dsp/my-clients');
  });

  it('shows not found at once (no skeleton, no request) for an id that is not a client id (#1003)', () => {
    mocks.params = { id: '1' };
    // A disabled query with no data stays `pending`; v5 reports isLoading
    // false then, but the page must not depend on that.
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false
    });

    render(<ClientDetailPage />);

    expect(mocks.useGetClientById).toHaveBeenCalledWith('1', false);
    expect(screen.queryByTestId('detail-skeleton')).toBeNull();
    expect(screen.getByTestId('dsp-client-not-found')).toBeTruthy();
    expect(screen.getByText('clientDetail.title')).toBeTruthy();
    expect(screen.getByText('clientDetail.tabs.checklist')).toBeTruthy();
  });

  it('shows not found for a malformed id without requesting it (#1011)', () => {
    mocks.params = { id: '1' };
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn()
    });

    render(<ClientDetailPage />);

    expect(mocks.useGetClientById).toHaveBeenCalledWith('1', false);
    expect(screen.getByTestId('dsp-client-not-found')).toBeTruthy();
    expect(screen.queryByTestId('dsp-client-load-error')).toBeNull();
    expect(screen.queryByTestId('detail-skeleton')).toBeNull();
    expect(screen.getByText('clientDetail.tabs.information')).toBeTruthy();
  });

  it('shows not found for a large numeric id such as 999999 without requesting it (#1011)', () => {
    mocks.params = { id: '999999' };
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn()
    });

    render(<ClientDetailPage />);

    expect(mocks.useGetClientById).toHaveBeenCalledWith('999999', false);
    expect(screen.getByTestId('dsp-client-not-found')).toBeTruthy();
    expect(screen.queryByTestId('dsp-client-load-error')).toBeNull();
  });

  it('keeps showing not found (never the load error card) on repeat visits to /dsp/my-clients/1 (#1011)', () => {
    mocks.params = { id: '1' };
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn()
    });

    const first = render(<ClientDetailPage />);
    expect(screen.getByTestId('dsp-client-not-found')).toBeTruthy();
    first.unmount();

    // Even if a stale failed query (e.g. a CORS / network error from an
    // earlier build) were still cached, a non-client id must not show it.
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network Error'),
      isFetching: false,
      refetch: vi.fn()
    });
    render(<ClientDetailPage />);

    expect(mocks.useGetClientById).toHaveBeenLastCalledWith('1', false);
    expect(screen.getByTestId('dsp-client-not-found')).toBeTruthy();
    expect(screen.queryByTestId('dsp-client-load-error')).toBeNull();
  });

  it('shows not found (not a load error) when the API rejects the id with 400', () => {
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, null, {
        status: 400,
        statusText: 'Bad Request',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() }
      }),
      isFetching: false,
      refetch: vi.fn()
    });

    render(<ClientDetailPage />);

    expect(screen.getByTestId('dsp-client-not-found')).toBeTruthy();
    expect(screen.queryByTestId('dsp-client-load-error')).toBeNull();
  });

  it('keeps the detail page (header and tabs) with a not-found state for an unknown client', () => {
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false
    });

    render(<ClientDetailPage />);

    expect(screen.getByTestId('dsp-client-not-found')).toBeTruthy();
    expect(screen.getByText('clientDetail.notFound.title')).toBeTruthy();
    expect(screen.getByText('clientDetail.title')).toBeTruthy();
    expect(screen.getByText('clientDetail.tabs.information')).toBeTruthy();
    expect(screen.getByText('clientDetail.tabs.checklist')).toBeTruthy();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('shows the skeleton while the client loads', () => {
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: true
    });

    render(<ClientDetailPage />);

    expect(screen.getByTestId('detail-skeleton')).toBeTruthy();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('leaves the skeleton for an error with retry when the client cannot be loaded', () => {
    const refetch = vi.fn();
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('timeout of 15000ms exceeded'),
      isFetching: false,
      refetch
    });

    render(<ClientDetailPage />);

    expect(screen.queryByTestId('detail-skeleton')).toBeNull();
    expect(screen.queryByTestId('dsp-client-not-found')).toBeNull();
    expect(screen.getByTestId('dsp-client-load-error')).toBeTruthy();
    expect(screen.getByText('clientDetail.title')).toBeTruthy();

    fireEvent.click(screen.getByText('clientDetail.loadError.retry'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows not found (not a load error) when the API answers 404', () => {
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new AxiosError('Not Found', 'ERR_BAD_REQUEST', undefined, null, {
        status: 404,
        statusText: 'Not Found',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() }
      }),
      isFetching: false,
      refetch: vi.fn()
    });

    render(<ClientDetailPage />);

    expect(screen.getByTestId('dsp-client-not-found')).toBeTruthy();
    expect(screen.queryByTestId('dsp-client-load-error')).toBeNull();
  });

  it('goes back to My Clients only when the back button is pressed', () => {
    mocks.useGetClientById.mockReturnValue({
      data: undefined,
      isLoading: false
    });

    render(<ClientDetailPage />);
    fireEvent.click(screen.getByText('clientDetail.title'));
    expect(mocks.navigate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('clientDetail.backToClients'));
    expect(mocks.navigate).toHaveBeenCalledWith('/dsp/my-clients');
  });
});
