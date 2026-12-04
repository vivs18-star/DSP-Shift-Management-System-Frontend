import { describe, expect, it } from 'vitest';

import { parseInviteEmailCsv } from './parseInviteEmailCsv';

describe('parseInviteEmailCsv', () => {
  it('parses one email per line', () => {
    expect(parseInviteEmailCsv('one@example.com\nTwo@Example.com\n')).toEqual([
      'one@example.com',
      'two@example.com'
    ]);
  });

  it('skips optional header row', () => {
    expect(parseInviteEmailCsv('email\na@example.com')).toEqual([
      'a@example.com'
    ]);
  });

  it('rejects invalid addresses', () => {
    expect(() => parseInviteEmailCsv('not-an-email')).toThrow(/Invalid email/);
  });
});
