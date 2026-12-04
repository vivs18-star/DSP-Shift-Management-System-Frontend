import { describe, expect, it } from 'vitest';

import { isAccountDeletionTicket, SOURCE_LABELS } from './display';

describe('isAccountDeletionTicket', () => {
  it('flags account deletion tickets', () => {
    expect(isAccountDeletionTicket({ source: 'ACCOUNT_DELETION' })).toBe(true);
    expect(SOURCE_LABELS.ACCOUNT_DELETION).toBe('Account deletion');
  });

  it('ignores other sources', () => {
    expect(isAccountDeletionTicket({ source: 'MANUAL' })).toBe(false);
    expect(isAccountDeletionTicket({ source: 'HELP_CHAT_ESCALATION' })).toBe(
      false
    );
    expect(isAccountDeletionTicket(null)).toBe(false);
  });
});
