// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { captureException, recoverFromStaleAssets } = vi.hoisted(() => ({
  captureException: vi.fn(),
  recoverFromStaleAssets: vi.fn(() => Promise.resolve())
}));

vi.mock('@sentry/react', () => ({ captureException }));
vi.mock('@/lib/cache/appCacheBootstrap', () => ({ recoverFromStaleAssets }));
vi.mock('@lib/Common/ErrorBoundary/Error', () => ({
  default: () => 'Something went wrong',
  Error: () => 'Something went wrong'
}));

import { ErrorBoundary } from './index';

let thrown: Error = new Error('boom');
const Thrower = () => {
  throw thrown;
};

afterEach(cleanup);

beforeEach(() => {
  captureException.mockClear();
  recoverFromStaleAssets.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('ErrorBoundary (#1071)', () => {
  it('reports render errors to Sentry tagged with the route path', () => {
    thrown = new Error('boom');
    render(
      <ErrorBoundary path="/dsp/my-tickets/abc">
        <Thrower />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(captureException).toHaveBeenCalledWith(
      thrown,
      expect.objectContaining({
        tags: expect.objectContaining({ path: '/dsp/my-tickets/abc' })
      })
    );
    expect(recoverFromStaleAssets).not.toHaveBeenCalled();
  });

  it('clears the error screen when the query string changes on the same path (#1114)', () => {
    let shouldThrow = true;
    const MaybeThrower = () => {
      if (shouldThrow) throw new Error('qa crash');
      return <p>real page</p>;
    };
    const { rerender } = render(
      <ErrorBoundary
        path="/dsp/current-shift"
        resetKey="?qaCurrentShiftCrash=page"
      >
        <MaybeThrower />
      </ErrorBoundary>
    );
    expect(screen.getByText('Something went wrong')).toBeTruthy();

    shouldThrow = false;
    rerender(
      <ErrorBoundary path="/dsp/current-shift" resetKey="">
        <MaybeThrower />
      </ErrorBoundary>
    );
    expect(screen.getByText('real page')).toBeTruthy();
    expect(screen.queryByText('Something went wrong')).toBeNull();
  });

  it('reloads onto the current build when a lazy route chunk is gone', async () => {
    thrown = new TypeError(
      'Failed to fetch dynamically imported module: /assets/MyTicketDetailPage-abc.js'
    );
    render(
      <ErrorBoundary path="/dsp/my-tickets/abc">
        <Thrower />
      </ErrorBoundary>
    );

    await waitFor(() => expect(recoverFromStaleAssets).toHaveBeenCalled());
    expect(captureException).not.toHaveBeenCalled();
  });

  it('reloads onto the current build when a route stylesheet is gone', async () => {
    thrown = new Error(
      'Unable to preload CSS for /assets/MyTicketDetailPage-abc.css'
    );
    render(
      <ErrorBoundary path="/dsp/my-tickets/abc">
        <Thrower />
      </ErrorBoundary>
    );

    await waitFor(() => expect(recoverFromStaleAssets).toHaveBeenCalled());
    expect(captureException).not.toHaveBeenCalled();
  });
});
