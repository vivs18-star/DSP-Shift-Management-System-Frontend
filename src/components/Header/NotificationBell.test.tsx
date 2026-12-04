// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import NotificationBell from './NotificationBell';

const popoverProps = vi.fn();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const labels: Record<string, string> = {
        title: 'Notifications'
      };
      return labels[key] ?? key;
    }
  })
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name, className }: { name: string; className?: string }) => (
    <span data-testid={`icon-${name}`} className={className} />
  )
}));

vi.mock('@features/shared/Notification/NotificationPopover', () => ({
  default: (props: {
    open: boolean;
    onClose: () => void;
    anchorRef: { current: HTMLButtonElement | null };
  }) => {
    popoverProps(props);
    if (!props.open) return null;
    return (
      <div role="dialog" aria-label="Notifications">
        <button type="button" onClick={props.onClose}>
          Close notifications
        </button>
      </div>
    );
  }
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NotificationBell', () => {
  it('shows the unread badge when there are unread notifications and the popover is closed', () => {
    const { container } = render(<NotificationBell hasUnread />);

    expect(container.querySelector('.bg-destructive')).toBeTruthy();
    expect(popoverProps).toHaveBeenCalledWith(
      expect.objectContaining({ open: false })
    );
  });

  it('does not show the unread badge when there are no unread notifications', () => {
    const { container } = render(<NotificationBell hasUnread={false} />);

    expect(container.querySelector('.bg-destructive')).toBeNull();
  });

  it('opens the popover on bell click instead of navigating away', () => {
    render(<NotificationBell hasUnread />);

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeTruthy();
    expect(popoverProps).toHaveBeenLastCalledWith(
      expect.objectContaining({ open: true })
    );
  });

  it('hides the unread badge while the popover is open', () => {
    const { container } = render(<NotificationBell hasUnread />);

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    expect(container.querySelector('.bg-destructive')).toBeNull();
  });

  it('closes the popover when the popover requests close', () => {
    render(<NotificationBell hasUnread />);

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Close notifications' })
    );

    expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull();
    expect(popoverProps).toHaveBeenLastCalledWith(
      expect.objectContaining({ open: false })
    );
  });

  it('toggles closed when the bell is clicked again', () => {
    render(<NotificationBell hasUnread={false} />);

    const bell = screen.getByRole('button', { name: 'Notifications' });
    fireEvent.click(bell);
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeTruthy();

    fireEvent.click(bell);
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull();
  });
});
