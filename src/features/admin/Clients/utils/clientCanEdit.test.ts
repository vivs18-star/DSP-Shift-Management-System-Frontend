import { describe, expect, it } from 'vitest';

import { resolveClientCanEdit } from './clientCanEdit';

describe('resolveClientCanEdit', () => {
  it('reads canEdit from the wrapped GET /patient/:id payload', () => {
    expect(resolveClientCanEdit({ data: { id: 'c1', canEdit: true } })).toBe(
      true
    );
    expect(resolveClientCanEdit({ data: { id: 'c1', canEdit: false } })).toBe(
      false
    );
  });

  it('reads canEdit from an unwrapped client record', () => {
    expect(resolveClientCanEdit({ id: 'c1', canEdit: true })).toBe(true);
    expect(resolveClientCanEdit({ id: 'c1', canEdit: false })).toBe(false);
  });

  it('hides the Edit button when the flag is missing or not a boolean true', () => {
    expect(resolveClientCanEdit({ data: { id: 'c1' } })).toBe(false);
    expect(resolveClientCanEdit({ data: { id: 'c1', canEdit: 'true' } })).toBe(
      false
    );
    expect(resolveClientCanEdit(undefined)).toBe(false);
    expect(resolveClientCanEdit(null)).toBe(false);
  });
});
