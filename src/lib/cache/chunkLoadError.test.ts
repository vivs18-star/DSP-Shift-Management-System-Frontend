import { describe, expect, it } from 'vitest';

import { isChunkLoadError } from './chunkLoadError';

describe('isChunkLoadError (#1071)', () => {
  it('recognises a missing route JS chunk', () => {
    expect(
      isChunkLoadError(
        new TypeError(
          'Failed to fetch dynamically imported module: /assets/MyTicketDetailPage-abc.js'
        )
      )
    ).toBe(true);
    expect(
      isChunkLoadError(new TypeError('Importing a module script failed.'))
    ).toBe(true);
  });

  it('recognises a missing route stylesheet from the Vite preload helper', () => {
    expect(
      isChunkLoadError(
        new Error(
          'Unable to preload CSS for /assets/SupportTicketDetail-abc.css'
        )
      )
    ).toBe(true);
    expect(isChunkLoadError(new Error('Loading CSS chunk 12 failed.'))).toBe(
      true
    );
  });

  it('does not treat ordinary render errors as stale chunks', () => {
    expect(
      isChunkLoadError(
        new TypeError("Cannot read properties of undefined (reading 'map')")
      )
    ).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });
});
