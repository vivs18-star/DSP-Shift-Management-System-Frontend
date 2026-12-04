// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  decrypt: vi.fn(async (value: string) => JSON.parse(value) as unknown),
  encrypt: vi.fn(async (value: unknown) => JSON.stringify(value))
}));

vi.mock('@/db/secureDataBase', () => ({
  secureDB: { encrypt: mocks.encrypt, decrypt: mocks.decrypt }
}));

const { tokenStorage, resetTokenMemoForTests } = await import('./tokenStorage');

describe('tokenStorage decrypt memo (#1122)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetTokenMemoForTests();
    mocks.decrypt.mockClear();
    mocks.encrypt.mockClear();
  });

  it('decrypts a stored access token once, not on every request', async () => {
    sessionStorage.setItem('accessToken', JSON.stringify('token-1'));

    expect(await tokenStorage.getAccessToken()).toBe('token-1');
    expect(await tokenStorage.getAccessToken()).toBe('token-1');
    expect(await tokenStorage.getAccessToken()).toBe('token-1');
    expect(mocks.decrypt).toHaveBeenCalledTimes(1);
  });

  it('serves a token it just stored without decrypting it again', async () => {
    await tokenStorage.setTokens({ accessToken: 'fresh' });
    await tokenStorage.setRefreshToken('refresh-1');

    expect(await tokenStorage.getAccessToken()).toBe('fresh');
    expect(await tokenStorage.getRefreshToken()).toBe('refresh-1');
    expect(mocks.decrypt).not.toHaveBeenCalled();
  });

  it('decrypts again when the stored ciphertext changes (rotation, other tab)', async () => {
    sessionStorage.setItem('accessToken', JSON.stringify('token-1'));
    expect(await tokenStorage.getAccessToken()).toBe('token-1');

    sessionStorage.setItem('accessToken', JSON.stringify('token-2'));
    expect(await tokenStorage.getAccessToken()).toBe('token-2');
    expect(mocks.decrypt).toHaveBeenCalledTimes(2);
  });

  it('never serves a remembered token once the tokens are cleared', async () => {
    await tokenStorage.setTokens({ accessToken: 'fresh' });
    tokenStorage.clearTokens();

    expect(await tokenStorage.getAccessToken()).toBeNull();
    expect(await tokenStorage.getRefreshToken()).toBeNull();
  });

  it('does not remember a token that failed to decrypt', async () => {
    sessionStorage.setItem('accessToken', 'not-json');
    expect(await tokenStorage.getAccessToken()).toBeNull();
    expect(sessionStorage.getItem('accessToken')).toBeNull();
  });
});
