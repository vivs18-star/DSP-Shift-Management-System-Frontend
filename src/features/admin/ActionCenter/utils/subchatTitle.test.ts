import { describe, expect, it } from 'vitest';

import { subchatTitleFromFirstMessage } from './subchatTitle';

describe('subchatTitleFromFirstMessage', () => {
  it('truncates long first messages with ellipsis', () => {
    const long = 'a'.repeat(60);
    expect(subchatTitleFromFirstMessage(long)).toBe(`${'a'.repeat(48)}...`);
  });

  it('keeps short messages unchanged', () => {
    expect(subchatTitleFromFirstMessage('Hello team')).toBe('Hello team');
  });
});
