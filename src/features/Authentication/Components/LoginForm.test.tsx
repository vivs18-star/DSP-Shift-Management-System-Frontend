// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const loginMock = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  options: undefined as unknown
}));

vi.mock('@api/auth', () => ({
  useLogin: (options?: unknown) => {
    loginMock.options = options;
    return { mutateAsync: loginMock.mutateAsync, isPending: false };
  }
}));

vi.mock('@api/QueryProvider', () => ({
  queryClient: { clear: vi.fn() }
}));

vi.mock('@api/tokenStorage', () => ({
  tokenStorage: {
    clearTokens: vi.fn(),
    setTokens: vi.fn(),
    setRefreshToken: vi.fn()
  }
}));

vi.mock('@components/PrivacyPolicyLink', () => ({
  default: () => <span>privacy</span>
}));

vi.mock('@config/defaultRoutes', () => ({
  getDefaultRouteByRole: () => '/home'
}));

vi.mock('@constant/authFlow', () => ({
  setForgotPasswordEmail: vi.fn(),
  setLoginOtpChallenge: vi.fn(),
  setPostAuthLoginPath: vi.fn()
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: {
    LOGIN: { path: '/login' },
    FORGET_PASSWORD: { path: '/forget-password' },
    VERIFICATION_CODE: { path: '/verification' }
  }
}));

vi.mock('@redux/dispatch/user.dispatch', () => ({
  dispatchSetUser: vi.fn()
}));

vi.mock('@redux/ducks/user', () => ({
  currentUser: (state: unknown) => state
}));

vi.mock('react-redux', () => ({
  useSelector: () => ({})
}));

vi.mock('@router/utils/postLoginRoute', () => ({
  consumeSafePostLoginRedirect: () => null
}));

vi.mock('@/db', () => ({
  claimOfflineStoreForUser: vi.fn()
}));

vi.mock('@/socket/socketTokenBus', () => ({
  socketTokenBus: { emit: vi.fn() }
}));

vi.mock('@lib/Common/Icon', () => ({
  default: () => <span />,
  Icon: () => <span />
}));

vi.mock('@lib/Common/Modal', () => ({
  default: () => null
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

import LoginForm from './LoginForm';

const refusal = (message: unknown, status = 401) => {
  const error = new AxiosError('Request failed');
  error.response = {
    data: { success: false, message },
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() }
  };
  return error;
};

const renderForm = () =>
  render(
    <MemoryRouter>
      <LoginForm setIsVerifying={() => undefined} />
    </MemoryRouter>
  );

const fillAndSubmit = (email: string, password: string) => {
  const emailInput = document.querySelector(
    'input[name="email"]'
  ) as HTMLInputElement;
  const passwordInput = document.querySelector(
    'input[name="password"]'
  ) as HTMLInputElement;
  fireEvent.change(emailInput, { target: { value: email } });
  fireEvent.change(passwordInput, { target: { value: password } });
  fireEvent.submit(emailInput.closest('form') as HTMLFormElement);
  return { emailInput, passwordInput };
};

beforeEach(() => {
  loginMock.mutateAsync.mockReset();
});

afterEach(cleanup);

describe('LoginForm sign-in refusal', () => {
  it('shows the API refusal inline and keeps what was typed', async () => {
    loginMock.mutateAsync.mockRejectedValue(
      refusal('Invalid email or password')
    );
    renderForm();

    const { emailInput, passwordInput } = fillAndSubmit(
      'qa-probe@unitydsp.invalid',
      'not-a-real-password'
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Invalid email or password');
    expect(loginMock.mutateAsync).toHaveBeenCalledWith({
      email: 'qa-probe@unitydsp.invalid',
      password: 'not-a-real-password'
    });
    expect(emailInput.value).toBe('qa-probe@unitydsp.invalid');
    expect(passwordInput.value).toBe('not-a-real-password');
  });

  it('falls back to a generic refusal when the API gives no message', async () => {
    loginMock.mutateAsync.mockRejectedValue(refusal(undefined, 401));
    renderForm();

    fillAndSubmit('qa-probe@unitydsp.invalid', 'not-a-real-password');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Invalid email or password.');
  });

  it('shows the refusal when the API answers success: false', async () => {
    loginMock.mutateAsync.mockResolvedValue({
      success: false,
      message: 'Account not found'
    });
    renderForm();

    fillAndSubmit('qa-probe@unitydsp.invalid', 'not-a-real-password');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Account not found');
  });

  it('keeps the message until the next attempt, then replaces it', async () => {
    loginMock.mutateAsync.mockRejectedValueOnce(refusal('First refusal'));
    renderForm();

    fillAndSubmit('qa-probe@unitydsp.invalid', 'not-a-real-password');
    expect((await screen.findByRole('alert')).textContent).toBe(
      'First refusal'
    );

    let resolveSecond: (value: unknown) => void = () => undefined;
    loginMock.mutateAsync.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSecond = resolve;
        })
    );
    fillAndSubmit('qa-probe@unitydsp.invalid', 'another-password');

    // The new attempt clears the old message while it is in flight.
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());

    resolveSecond({ success: false, message: 'Second refusal' });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Second refusal'
    );
  });

  it('clears the old refusal when a new attempt is stopped by field validation', async () => {
    loginMock.mutateAsync.mockRejectedValueOnce(
      refusal('Invalid email or password')
    );
    renderForm();

    fillAndSubmit('qa-probe@unitydsp.invalid', 'not-a-real-password');
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Invalid email or password'
    );

    fillAndSubmit('', 'not-a-real-password');

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(loginMock.mutateAsync).toHaveBeenCalledTimes(1);
  });

  it('sends a sign-in that is not an email address and shows its refusal', async () => {
    loginMock.mutateAsync.mockRejectedValue(
      refusal('Invalid email or password')
    );
    renderForm();

    const { emailInput } = fillAndSubmit(
      'Made Up Client',
      'not-a-real-password'
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Invalid email or password');
    expect(loginMock.mutateAsync).toHaveBeenCalledWith({
      email: 'Made Up Client',
      password: 'not-a-real-password'
    });
    expect(emailInput.value).toBe('Made Up Client');
    expect(screen.queryByText(/Invalid .* address/)).toBeNull();
  });

  it('turns off the hook error toast, since the refusal is shown inline', () => {
    renderForm();
    const options = loginMock.options as { onError?: unknown } | undefined;
    expect(typeof options?.onError).toBe('function');
  });
});
