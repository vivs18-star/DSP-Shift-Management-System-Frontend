// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const repo = vi.hoisted(() => ({
  peek: vi.fn(),
  respond: vi.fn()
}));

vi.mock('@api/repositories/dspMatchOffer', () => ({
  dspMatchOfferRepository: repo
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

import DspMatchOfferPage from './DspMatchOfferPage';

const renderPage = (client: QueryClient) =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dsp-match-offer/tok-1']}>
        <Routes>
          <Route path="/dsp-match-offer/:token" element={<DspMatchOfferPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  repo.peek.mockResolvedValue({ data: { matchCount: 2 } });
});

describe('DspMatchOfferPage', () => {
  it('confirms accepting new clients and refreshes cached care profiles', async () => {
    repo.respond.mockResolvedValue({ data: { accepted: true } });
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    renderPage(client);

    await screen.findByText(/You had 2 potential matches yesterday/);
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));

    await screen.findByText('You are now accepting new clients');
    expect(repo.respond).toHaveBeenCalledWith('tok-1', 'yes');
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['care-availability']
    });
    expect(screen.getByRole('link', { name: 'Go to the app' })).toBeTruthy();
  });

  it('confirms alerts snoozed for 3 months on no', async () => {
    repo.respond.mockResolvedValue({ data: { accepted: false } });
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    renderPage(client);

    await screen.findByText(/You had 2 potential matches yesterday/);
    fireEvent.click(screen.getByRole('button', { name: 'No' }));

    await screen.findByText('Alerts paused for 3 months');
    expect(repo.respond).toHaveBeenCalledWith('tok-1', 'no');
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('shows an error for an invalid or used link', async () => {
    repo.peek.mockRejectedValue(new Error('gone'));
    renderPage(new QueryClient());

    await waitFor(() =>
      expect(
        screen.getByText(
          'This offer link is not valid or has already been used.'
        )
      ).toBeTruthy()
    );
    expect(screen.queryByRole('button', { name: 'Yes' })).toBeNull();
  });
});
