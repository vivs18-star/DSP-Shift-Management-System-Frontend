// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import TwoToOneConfirmationProvider from './TwoToOneConfirmationProvider';

const { handlers, invalidateQueries } = vi.hoisted(() => ({
  handlers: new Map<string, Set<() => void>>(),
  invalidateQueries: vi.fn()
}));

let isDsp = true;

vi.mock('@/socket/index', () => ({
  socket: {
    on: (event: string, handler: () => void) => {
      const set = handlers.get(event) ?? new Set<() => void>();
      set.add(handler);
      handlers.set(event, set);
    },
    off: (event: string, handler: () => void) => {
      handlers.get(event)?.delete(handler);
    }
  }
}));

vi.mock('@api/QueryProvider', () => ({
  queryClient: {
    invalidateQueries: (...args: unknown[]) => invalidateQueries(...args)
  }
}));

vi.mock('@api/careSession', () => ({
  careSessionQueryKey: {
    myConfirmation: () => ['my-care-session-confirmation']
  },
  useGetMyPendingConfirmation: () => ({ data: null }),
  useRespondToConfirmation: () => ({ mutate: vi.fn(), isPending: false })
}));

vi.mock('@redux/hooks', () => ({
  useAppSelector: () =>
    isDsp ? { id: 'dsp-1', role: { slug: 'DSP' } } : { role: { slug: 'ADMIN' } }
}));

vi.mock('@redux/ducks/user', () => ({
  currentUser: vi.fn()
}));

vi.mock('@lib/Common/Button', () => ({
  default: () => null
}));

vi.mock('@lib/Common/Modal', () => ({
  default: () => null
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}));

const emit = (event: string) => {
  handlers.get(event)?.forEach((handler) => handler());
};

afterEach(cleanup);

beforeEach(() => {
  isDsp = true;
  handlers.clear();
  invalidateQueries.mockReset();
});

describe('TwoToOneConfirmationProvider', () => {
  it('refetches the pending confirmation once when the socket connects', () => {
    render(
      <TwoToOneConfirmationProvider>
        <div>child</div>
      </TwoToOneConfirmationProvider>
    );

    emit('connect');

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['my-care-session-confirmation']
    });
  });

  it('does not listen for socket connect when the user is not a DSP', () => {
    isDsp = false;

    render(
      <TwoToOneConfirmationProvider>
        <div>child</div>
      </TwoToOneConfirmationProvider>
    );

    emit('connect');

    expect(invalidateQueries).not.toHaveBeenCalled();
  });
});
