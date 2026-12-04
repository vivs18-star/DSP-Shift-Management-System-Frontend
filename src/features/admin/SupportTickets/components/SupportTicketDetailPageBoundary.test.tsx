// @vitest-environment jsdom
import { useState } from 'react';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { captureException } = vi.hoisted(() => ({
  captureException: vi.fn()
}));

vi.mock('@sentry/react', () => ({ captureException }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

vi.mock('@lib/Common/Button', () => ({
  default: ({ title, onClick }: { title: string; onClick: () => void }) => (
    <button type="button" onClick={onClick}>
      {title}
    </button>
  )
}));

import { SupportTicketDetailPageBoundary } from './SupportTicketDetailPageBoundary';

afterEach(cleanup);

beforeEach(() => {
  captureException.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

let shouldThrow = true;
const TicketBody = () => {
  if (shouldThrow) {
    throw new TypeError("Cannot read properties of undefined (reading 'map')");
  }
  return <p>Ticket RG-46</p>;
};

const Harness = ({ onBack }: { onBack: () => void }) => {
  const [retry, setRetry] = useState(0);
  return (
    <div>
      <nav>My Tickets sidebar</nav>
      <SupportTicketDetailPageBoundary
        resetKey={`ticket-1:${retry}`}
        onBack={onBack}
        onRetry={() => setRetry((count) => count + 1)}
      >
        <TicketBody key={retry} />
      </SupportTicketDetailPageBoundary>
    </div>
  );
};

describe('SupportTicketDetailPageBoundary (#1071)', () => {
  it('keeps a crash on the ticket page instead of the route error screen', () => {
    shouldThrow = true;
    const onBack = vi.fn();
    render(<Harness onBack={onBack} />);

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('detail.pageError')).toBeTruthy();
    expect(screen.getByText('My Tickets sidebar')).toBeTruthy();
    expect(captureException).toHaveBeenCalledWith(
      expect.any(TypeError),
      expect.objectContaining({
        tags: expect.objectContaining({
          area: 'support-ticket-detail',
          section: 'page'
        })
      })
    );

    fireEvent.click(screen.getByText('detail.backToQueue'));
    expect(onBack).toHaveBeenCalled();
  });

  it('renders the ticket again after Retry once the error is gone', () => {
    shouldThrow = true;
    render(<Harness onBack={vi.fn()} />);
    expect(screen.getByText('detail.pageError')).toBeTruthy();

    shouldThrow = false;
    fireEvent.click(screen.getByText('detail.retry'));

    expect(screen.getByText('Ticket RG-46')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
