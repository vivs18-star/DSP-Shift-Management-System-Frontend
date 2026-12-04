// @vitest-environment jsdom
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  SUPPORT_TICKET_COLUMN_CLASSES,
  supportTicketQueueCellPaddingClass,
  supportTicketQueueContainerClass,
  supportTicketQueueTableClass
} from '../utils/ui';

import { SupportTicketUserChip } from './SupportTicketUserChip';
import { useSupportTicketColumns } from './useSupportTicketColumns';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}));

vi.mock('@helper/dateUtils', () => ({
  formatDate: (value: string) => value,
  formatDateTime12Hour: (value: string) => value,
  formatTime12Hour: (value: string) => value
}));

vi.mock('@lib/Common/Button', () => ({
  default: () => <button type="button" />
}));

vi.mock('@lib/Common/Icon', () => ({
  Icon: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />,
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

afterEach(() => {
  cleanup();
});

const cellClassOf = (
  columns: ReturnType<typeof useSupportTicketColumns>,
  id: string
): string => {
  const column = columns.find(
    (col) =>
      (col as { id?: string }).id === id ||
      (col as { accessorKey?: string }).accessorKey === id
  );
  return column?.meta?.cellClassName ?? '';
};

describe('support ticket queue columns fit their card (#1052)', () => {
  it('keeps every column, including Created and Actions', () => {
    const { result } = renderHook(() =>
      useSupportTicketColumns({ onViewTicket: vi.fn() })
    );

    const ids = result.current.map(
      (col) =>
        (col as { id?: string }).id ??
        (col as { accessorKey?: string }).accessorKey
    );
    expect(ids).toEqual([
      'ticketNumber',
      'subject',
      'status',
      'priority',
      'issueCategory',
      'routedTeam',
      'requester',
      'assignedTo',
      'createdAt',
      'actions'
    ]);
  });

  it('lets long text columns wrap instead of widening the table', () => {
    const { result } = renderHook(() =>
      useSupportTicketColumns({ onViewTicket: vi.fn() })
    );

    expect(cellClassOf(result.current, 'subject')).toContain(
      'whitespace-normal!'
    );
    expect(cellClassOf(result.current, 'issueCategory')).toContain(
      'whitespace-normal!'
    );
    expect(cellClassOf(result.current, 'routedTeam')).toContain(
      'whitespace-normal!'
    );
  });

  it('lets the queue table shrink to its card instead of min-w-max', () => {
    expect(supportTicketQueueTableClass).toContain('min-w-0!');
    expect(supportTicketQueueCellPaddingClass).toContain('px-3!');
    expect(supportTicketQueueContainerClass).toContain('scrollbar-dsp');
  });

  it('caps user chips so long names truncate with a tooltip', () => {
    render(
      <SupportTicketUserChip
        name="Uriel Montgomery-Fitzgerald"
        title="Uriel Montgomery-Fitzgerald"
        className={SUPPORT_TICKET_COLUMN_CLASSES.userChip}
      />
    );

    const name = screen.getByText('Uriel Montgomery-Fitzgerald');
    expect(name.className).toContain('truncate');
    expect(name.className).toContain('min-w-0');

    const chip = name.parentElement as HTMLElement;
    expect(chip.className).toContain('min-w-0');
    expect(chip.className).toContain(SUPPORT_TICKET_COLUMN_CLASSES.userChip);
    expect(chip.getAttribute('title')).toBe('Uriel Montgomery-Fitzgerald');
  });
});
