// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    encrypt: vi.fn(async (value: unknown) => JSON.stringify(value)),
    decrypt: vi.fn(async (value: string) => JSON.parse(value))
  }
}));

const { developerPortalTokenStorage } = await import(
  './developerPortalTokenStorage'
);

describe('developerPortalTokenStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('stores the portal token apart from the DSP/Admin access token', async () => {
    await developerPortalTokenStorage.setAccessToken('portal-token', 3600);

    expect(developerPortalTokenStorage.hasToken()).toBe(true);
    expect(await developerPortalTokenStorage.getAccessToken()).toBe(
      'portal-token'
    );
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(sessionStorage.getItem('accessToken')).toBeNull();
  });

  it('drops an expired token', async () => {
    localStorage.setItem(
      'devPortalAccessToken',
      JSON.stringify({ token: 'old', expiresAt: Date.now() - 1000 })
    );

    expect(await developerPortalTokenStorage.getAccessToken()).toBeNull();
    expect(developerPortalTokenStorage.hasToken()).toBe(false);
  });

  it('clear removes the token', async () => {
    await developerPortalTokenStorage.setAccessToken('portal-token', 3600);
    developerPortalTokenStorage.clear();
    expect(await developerPortalTokenStorage.getAccessToken()).toBeNull();
  });
});
