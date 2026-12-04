import { describe, expect, it } from 'vitest';

import { formatRoleDisplayName } from './roleDisplayName';

describe('formatRoleDisplayName', () => {
  it('maps legacy Responsible Party label and slug to Designated Representative', () => {
    expect(
      formatRoleDisplayName('Responsible Party', 'RESPONSIBLE_PARTY')
    ).toBe('Designated Representative');
    expect(formatRoleDisplayName('Responsible Party', undefined)).toBe(
      'Designated Representative'
    );
    expect(formatRoleDisplayName(undefined, 'RESPONSIBLE_PARTY')).toBe(
      'Designated Representative'
    );
  });
});
