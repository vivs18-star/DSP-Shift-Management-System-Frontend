import { describe, expect, it } from 'vitest';

import { buildAssigneeOptions } from './assignee';

import type { SupportTicketAssignee } from '@api/types/supportTickets.dto';

describe('buildAssigneeOptions (ticket detail crash, #1071)', () => {
  it('returns no options when the assignee payload is not a list', () => {
    expect(
      buildAssigneeOptions(null as unknown as SupportTicketAssignee[])
    ).toEqual([]);
    expect(
      buildAssigneeOptions({} as unknown as SupportTicketAssignee[])
    ).toEqual([]);
  });

  it('skips null entries and tolerates missing names', () => {
    const options = buildAssigneeOptions(
      [
        null,
        { id: 'u1', firstName: null, lastName: null, email: null, role: null },
        {
          id: 'u2',
          firstName: 'Ada',
          lastName: 'Admin',
          email: 'ada@example.com',
          role: { id: 'r1', name: 'Admin', slug: 'ADMIN' }
        }
      ] as unknown as SupportTicketAssignee[],
      { currentUserId: 'u2', currentUserLabel: 'You' }
    );

    expect(options.map((option) => option.value)).toEqual(['u2', 'u1']);
    expect(options[0].label).toBe('Ada Admin (You)');
    expect(options[1].label).toBe('u1');
  });
});
