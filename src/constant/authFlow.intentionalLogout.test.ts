import {
  INTENTIONAL_LOGOUT_KEY,
  POST_LOGIN_REDIRECT_KEY,
  clearIntentionalLogout,
  consumeIntentionalLogout,
  markIntentionalLogout,
  setPostLoginRedirect
} from '@constant/authFlow';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sessionStore = new Map<string, string>();
vi.stubGlobal('sessionStorage', {
  getItem: (key: string) => sessionStore.get(key) ?? null,
  setItem: (key: string, value: string) => void sessionStore.set(key, value),
  removeItem: (key: string) => void sessionStore.delete(key),
  clear: () => sessionStore.clear()
});

describe('intentional logout session flag', () => {
  beforeEach(() => {
    sessionStore.clear();
  });

  it('survives a sessionStorage.clear when remounted after clear', () => {
    setPostLoginRedirect('/admin/dashboard');
    sessionStorage.clear();
    markIntentionalLogout();

    expect(sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY)).toBeNull();
    expect(sessionStorage.getItem(INTENTIONAL_LOGOUT_KEY)).toBe('1');
    expect(consumeIntentionalLogout()).toBe(true);
    expect(consumeIntentionalLogout()).toBe(false);
  });

  it('clearIntentionalLogout removes a leftover flag on the login page', () => {
    markIntentionalLogout();
    clearIntentionalLogout();
    expect(sessionStorage.getItem(INTENTIONAL_LOGOUT_KEY)).toBeNull();
  });
});
