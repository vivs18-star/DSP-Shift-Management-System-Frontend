// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactNode } from 'react';

type DetailState = {
  data?: unknown;
  isError: boolean;
  isLoading: boolean;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
};

const mocks = vi.hoisted(() => ({
  detail: {} as DetailState,
  refetch: vi.fn(),
  openDrawer: vi.fn()
}));

vi.mock('@api/trainingHub', () => ({
  trainingPositionIndex: (id: string) => (/^\d+$/.test(id) ? 0 : null),
  trainingMediaLookupId: (item?: { id?: string } | null) =>
    item?.id ? String(item.id) : '',
  useGetTrainingHubDetail: () => mocks.detail,
  useGetTrainingHubMedia: () => ({ data: undefined })
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: { TRAINING_HUB: { path: '/training' } }
}));

vi.mock('@features/help-chat/HelpChatProvider', () => ({
  useHelpChat: () => ({ openDrawer: mocks.openDrawer })
}));

vi.mock('@redux/ducks/user', () => ({ currentUser: () => ({ id: 'u1' }) }));

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) => selector({})
}));

vi.mock('react-router-dom', () => ({
  useParams: () => ({ id: '1' }),
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  )
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      ({
        'support.unavailableTitle': 'Content unavailable',
        'support.unavailableBody': 'This training item is not available.',
        'actions.backToHub': 'Back to Training Hub',
        'actions.retry': 'Try again',
        'actions.openSupport': 'Open Help Chat'
      })[key] ?? key
  })
}));

vi.mock('./components/TrainingVideoView', () => ({
  default: ({ data }: { data: { title: string } }) => {
    if (data.title === 'crash') throw new Error('render failed');
    return <h1>{data.title}</h1>;
  }
}));

vi.mock('@sentry/react', () => ({ captureException: vi.fn() }));

import TrainingVideoPage, {
  TRAINING_VIDEO_LOADING_DEADLINE_MS
} from './TrainingVideoPage';

const setDetail = (state: Partial<DetailState>) => {
  mocks.detail = {
    data: undefined,
    isError: false,
    isLoading: false,
    isFetching: false,
    refetch: mocks.refetch,
    ...state
  };
};

describe('TrainingVideoPage (#1077)', () => {
  beforeEach(() => {
    mocks.refetch.mockReset();
    mocks.openDrawer.mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('leaves "Loading…" for the unavailable state when the lookup never settles', () => {
    setDetail({ isLoading: true, isFetching: true });
    render(<TrainingVideoPage />);
    expect(screen.getByRole('status').textContent).toContain('Loading');

    act(() => {
      vi.advanceTimersByTime(TRAINING_VIDEO_LOADING_DEADLINE_MS);
    });

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Content unavailable')).toBeTruthy();
    expect(screen.getByText('Back to Training Hub')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Help Chat' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    // Try again starts a new attempt with its own loading state.
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('shows the unavailable state with recovery actions on an error', () => {
    setDetail({ isError: true });
    render(<TrainingVideoPage />);

    expect(screen.getByText('Content unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open Help Chat' }));
    expect(mocks.openDrawer).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the unavailable state, not a spinner, for a paused lookup', () => {
    setDetail({ isLoading: false, isFetching: false });
    render(<TrainingVideoPage />);
    expect(screen.getByText('Content unavailable')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('renders the video once the detail arrives', () => {
    setDetail({ data: { id: 'v1', title: 'First video' } });
    render(<TrainingVideoPage />);
    expect(screen.getByText('First video')).toBeTruthy();
    expect(screen.queryByText('Content unavailable')).toBeNull();
  });
});

describe('TrainingVideoPage never renders blank (#1108)', () => {
  afterEach(cleanup);

  it('renders the title of a payload whose fields have unexpected types', () => {
    setDetail({
      data: {
        id: 'd108cc14-e867-4a84-856a-1950532f806f',
        title: 'Rever Grand intro',
        contentUpdatedAt: 1731628800000,
        category: null,
        mediaUrl: { url: 'x' }
      }
    });
    render(<TrainingVideoPage />);
    expect(screen.getByText('Rever Grand intro')).toBeTruthy();
  });

  it('shows the unavailable state for a payload that is not a content row', () => {
    for (const data of [null, 'oops', [], { title: 'no id' }]) {
      setDetail({ data });
      render(<TrainingVideoPage />);
      expect(screen.getByText('Content unavailable')).toBeTruthy();
      cleanup();
    }
  });

  it('keeps a crashing player inside an error state with Try again', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    setDetail({ data: { id: 'v1', title: 'crash' } });
    const { container } = render(<TrainingVideoPage />);
    expect(screen.getByTestId('training-hub-error')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(container.textContent?.trim()).not.toBe('');
    consoleError.mockRestore();
  });
});
