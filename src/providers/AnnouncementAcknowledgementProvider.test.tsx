// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AnnouncementAcknowledgementProvider from './AnnouncementAcknowledgementProvider';

const acknowledge = vi.fn();
const refetch = vi.fn();
let pendingItems: Array<{
  id: string;
  title: string;
  body: string;
  priority: 'IMPORTANT';
  imageFileId?: string | null;
  createdAt: string;
}> = [];
let isDsp = true;

vi.mock('@api/announcements', () => ({
  useGetPendingAcknowledgements: () => ({
    data: pendingItems,
    refetch
  }),
  useAcknowledgeAnnouncement: () => ({
    mutate: acknowledge,
    isPending: false
  })
}));

vi.mock('@redux/hooks', () => ({
  useAppSelector: () =>
    isDsp ? { id: 'dsp-1', role: { slug: 'dsp' } } : { role: { slug: 'admin' } }
}));

vi.mock('@redux/ducks/user', () => ({
  currentUser: vi.fn()
}));

vi.mock('@features/admin/Announcements/hooks/useAnnouncementImageUrl', () => ({
  useAnnouncementImageUrl: () => ({ url: null, isLoading: false })
}));

vi.mock('@lib/Common/Modal', () => ({
  default: ({
    isOpen,
    title,
    children,
    footer
  }: {
    isOpen: boolean;
    title: React.ReactNode;
    children: React.ReactNode;
    footer?: React.ReactElement;
  }) =>
    isOpen ? (
      <div role="dialog">
        <div>{title}</div>
        {children}
        {footer}
      </div>
    ) : null
}));

afterEach(cleanup);

beforeEach(() => {
  isDsp = true;
  pendingItems = [];
  acknowledge.mockReset();
  refetch.mockReset();
});

describe('AnnouncementAcknowledgementProvider', () => {
  it('shows captive modal for the first pending acknowledgement', () => {
    pendingItems = [
      {
        id: 'ann-1',
        title: 'Safety update',
        body: 'Please review the new policy.',
        priority: 'IMPORTANT',
        createdAt: '2026-01-01T00:00:00.000Z'
      }
    ];

    render(
      <AnnouncementAcknowledgementProvider>
        <div>child</div>
      </AnnouncementAcknowledgementProvider>
    );

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Safety update')).toBeTruthy();
    expect(screen.getByText('Please review the new policy.')).toBeTruthy();
  });

  it('calls acknowledge mutation when the user confirms', () => {
    pendingItems = [
      {
        id: 'ann-1',
        title: 'Safety update',
        body: 'Please review the new policy.',
        priority: 'IMPORTANT',
        createdAt: '2026-01-01T00:00:00.000Z'
      }
    ];

    render(
      <AnnouncementAcknowledgementProvider>
        <div>child</div>
      </AnnouncementAcknowledgementProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /acknowledge/i }));
    expect(acknowledge).toHaveBeenCalledWith(
      'ann-1',
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('does not render modal when there are no pending items', () => {
    render(
      <AnnouncementAcknowledgementProvider>
        <div>child</div>
      </AnnouncementAcknowledgementProvider>
    );

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
