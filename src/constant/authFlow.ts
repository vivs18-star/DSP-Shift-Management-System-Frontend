import { touchSessionActivity } from './sessionIdleGate';

/** Session key: where to send the user after password reset / set-password success (login screen). */
export const POST_AUTH_LOGIN_PATH_KEY = 'postAuthLoginPath';

/** Persists email across refresh on the verification step after forgot-password. */
export const FORGOT_PASSWORD_EMAIL_KEY = 'forgotPasswordEmail';
export const LOGIN_OTP_CHALLENGE_KEY = 'loginOtpChallenge';
export const LOGIN_OTP_REMEMBER_ME_KEY = 'loginOtpRememberMe';

export function setPostAuthLoginPath(path: string): void {
  try {
    sessionStorage.setItem(POST_AUTH_LOGIN_PATH_KEY, path);
  } catch {
    /* ignore */
  }
}

export function getPostAuthLoginPath(): string | null {
  try {
    return sessionStorage.getItem(POST_AUTH_LOGIN_PATH_KEY);
  } catch {
    return null;
  }
}

export function clearPostAuthLoginPath(): void {
  try {
    sessionStorage.removeItem(POST_AUTH_LOGIN_PATH_KEY);
  } catch {
    /* ignore */
  }
}

export function setForgotPasswordEmail(email: string): void {
  try {
    sessionStorage.setItem(FORGOT_PASSWORD_EMAIL_KEY, email);
  } catch {
    /* ignore */
  }
}

export function getForgotPasswordEmail(): string | null {
  try {
    return sessionStorage.getItem(FORGOT_PASSWORD_EMAIL_KEY);
  } catch {
    return null;
  }
}

export function clearForgotPasswordEmail(): void {
  try {
    sessionStorage.removeItem(FORGOT_PASSWORD_EMAIL_KEY);
  } catch {
    /* ignore */
  }
}

export function setLoginOtpChallenge(
  challengeId: string,
  rememberMe: boolean
): void {
  try {
    sessionStorage.setItem(LOGIN_OTP_CHALLENGE_KEY, challengeId);
    sessionStorage.setItem(LOGIN_OTP_REMEMBER_ME_KEY, String(rememberMe));
  } catch {
    /* ignore */
  }
}

export function getLoginOtpChallenge(): {
  challengeId: string;
  rememberMe: boolean;
} | null {
  try {
    const challengeId = sessionStorage.getItem(LOGIN_OTP_CHALLENGE_KEY);
    if (!challengeId) return null;
    return {
      challengeId,
      rememberMe: sessionStorage.getItem(LOGIN_OTP_REMEMBER_ME_KEY) === 'true'
    };
  } catch {
    return null;
  }
}

export function clearLoginOtpChallenge(): void {
  try {
    sessionStorage.removeItem(LOGIN_OTP_CHALLENGE_KEY);
    sessionStorage.removeItem(LOGIN_OTP_REMEMBER_ME_KEY);
  } catch {
    /* ignore */
  }
}

/** Where to send the user after a successful login (e.g. pasted deep link). */
export const POST_LOGIN_REDIRECT_KEY = 'postLoginRedirect';

/**
 * Set while an intentional logout is in progress so AuthenticateRoute does not
 * re-record the page the previous user was on as a post-login redirect.
 * Must be written *after* `sessionStorage.clear()` in logout.
 */
export const INTENTIONAL_LOGOUT_KEY = 'intentionalLogout';

export function markIntentionalLogout(): void {
  try {
    sessionStorage.setItem(INTENTIONAL_LOGOUT_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function consumeIntentionalLogout(): boolean {
  try {
    const marked = sessionStorage.getItem(INTENTIONAL_LOGOUT_KEY) === '1';
    sessionStorage.removeItem(INTENTIONAL_LOGOUT_KEY);
    return marked;
  } catch {
    return false;
  }
}

export function clearIntentionalLogout(): void {
  try {
    sessionStorage.removeItem(INTENTIONAL_LOGOUT_KEY);
  } catch {
    /* ignore */
  }
}

export function setPostLoginRedirect(path: string): void {
  try {
    sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, path);
  } catch {
    /* ignore */
  }
}

export function consumePostLoginRedirect(): string | null {
  try {
    const path = sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY);
    sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
    return path;
  } catch {
    return null;
  }
}

export function getPostLoginRedirect(): string | null {
  try {
    return sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY);
  } catch {
    return null;
  }
}

/** Call from login success handlers to reset the idle timer. */
export function recordSessionLogin(): void {
  touchSessionActivity();
}
