import { queryClient } from '@api/QueryProvider';
import { sessionInvalidatedRedirectToLogin } from '@api/sessionInvalidation';
import { tokenStorage } from '@api/tokenStorage';
import { summarizeError } from '@api/utils/safeErrorLog';
import {
  TOKEN_REFRESH_TIMEOUT_MS,
  isTokenRefreshTimeout
} from '@api/utils/tokenRefreshTimeout';
import { withTimeout } from '@api/utils/withTimeout';
import { BASE_URL } from '@constant/index';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { store } from '@redux/store';
import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosError,
  AxiosResponse
} from 'axios';

import { normalizePreferredLanguage } from '@/constants/preferredLanguage';
import { reloadForNewVersion } from '@/lib/cache/appCacheBootstrap';
import { socketTokenBus } from '@/socket/socketTokenBus';

export const PERMISSION_QUERY_KEYS_NAME = {
  GET_USER_PERMISSION: 'permissions'
};

export const PERMISSION_ERROR =
  'You do not have permission to perform this action';

/** Upper bound for decrypting the stored access token before a request. */
const ACCESS_TOKEN_READ_TIMEOUT_MS = 10_000;

interface QueuedRequest {
  resolve: (value?: string | null) => void;
  reject: (reason?: AxiosError) => void;
}

export class BaseApiClient {
  protected axiosInstance: AxiosInstance;
  private isRefreshing = false;
  private failedQueue: QueuedRequest[] = [];

  /** First `X-App-Version` value seen in this session. */
  private knownApiVersion: string | null = null;

  constructor(baseURL: string = `${BASE_URL}/api`) {
    this.axiosInstance = axios.create({ baseURL });
    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    this.setupRequestInterceptor();
    this.setupResponseInterceptor();
  }

  private setupRequestInterceptor(): void {
    this.axiosInstance.interceptors.request.use(
      async (request) => {
        // Allow requests to opt-out of auth headers (e.g. for external 3rd party APIs)
        if (
          (request as AxiosRequestConfig & { _skipAuth?: boolean })._skipAuth
        ) {
          return request;
        }

        const isAuthEndpoint =
          request.url?.includes('/auth/login') ||
          request.url?.includes('/auth/forgot-password') ||
          request.url?.includes('/auth/reset-password') ||
          request.url?.includes('/auth/refresh-token') ||
          request.url?.includes('/auth/verify-otp') ||
          request.url?.includes('/auth/verify-login-otp') ||
          request.url?.includes('/auth/validate-token') ||
          request.url?.includes('/auth/validate-invite-token') ||
          request.url?.includes('/auth/set-password') ||
          request.url?.includes('/dsp-match-offer');

        try {
          // Token decrypt goes through IndexedDB + WebCrypto; if that hangs,
          // every request (and every page waiting on one) would hang with it.
          const accessToken = await withTimeout(
            tokenStorage.getAccessToken(),
            ACCESS_TOKEN_READ_TIMEOUT_MS,
            'Reading access token'
          );
          if (accessToken) {
            request.headers['Authorization'] = `Bearer ${accessToken}`;
            const preferredLanguage = normalizePreferredLanguage(
              store.getState().user.preferredLanguage
            );
            request.headers['Accept-Language'] = preferredLanguage;
          } else if (!isAuthEndpoint) {
            return Promise.reject(new axios.Cancel('No active session'));
          }
        } catch (error) {
          console.error(
            'Failed to retrieve access token from IndexedDB:',
            summarizeError(error)
          );
          if (!isAuthEndpoint) {
            return Promise.reject(new axios.Cancel('No active session'));
          }
        }
        return request;
      },
      (error) => Promise.reject(error)
    );
  }

  private setupResponseInterceptor(): void {
    this.axiosInstance.interceptors.response.use(
      (response) => {
        this.checkApiVersion(response);
        return response;
      },
      async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & {
          _retry?: boolean;
        };

        // Handle 403 - Forbidden (permission errors)
        if (error.response?.status === 403) {
          if (
            (error.response.data as { message?: string })?.message ===
            PERMISSION_ERROR
          ) {
            queryClient.invalidateQueries({
              queryKey: [PERMISSION_QUERY_KEYS_NAME.GET_USER_PERMISSION]
            });
            // Refetch permissions from server and update Redux
            import('@api/repositories/auth')
              .then(({ authRepository }) => {
                authRepository
                  .getMyPermissions()
                  .then((resp) => {
                    const perms = (
                      resp.data as { data?: Record<string, unknown> }
                    )?.data;
                    if (perms) {
                      dispatchSetUser({
                        permissions: perms as Record<
                          string,
                          {
                            canView: boolean;
                            canCreate: boolean;
                            canEdit: boolean;
                            canDelete: boolean;
                          }
                        >
                      });
                    }
                  })
                  .catch(() => {});
              })
              .catch(() => {});
          }
          return Promise.reject(error);
        }

        // Handle 401 - Unauthorized
        if (error.response?.status === 401) {
          const requestUrl = originalRequest.url || '';
          // Skip token refresh for login and other auth endpoints
          if (
            requestUrl.includes('/auth/login') ||
            requestUrl.includes('/auth/forgot-password') ||
            requestUrl.includes('/auth/reset-password') ||
            requestUrl.includes('/auth/refresh-token') ||
            requestUrl.includes('/auth/verify-otp') ||
            requestUrl.includes('/auth/verify-login-otp') ||
            requestUrl.includes('/auth/validate-token') ||
            requestUrl.includes('/auth/validate-invite-token') ||
            requestUrl.includes('/auth/set-password')
          ) {
            return Promise.reject(error);
          }

          if (originalRequest._retry) {
            sessionInvalidatedRedirectToLogin();
            return Promise.reject(error);
          }

          let refreshToken: string | null = null;
          try {
            refreshToken = await withTimeout(
              tokenStorage.getRefreshToken(),
              ACCESS_TOKEN_READ_TIMEOUT_MS,
              'Reading refresh token'
            );
          } catch (err) {
            console.error(
              'Failed to retrieve refresh token from IndexedDB:',
              summarizeError(err)
            );
            // A hung storage read says nothing about the session: fail this
            // request instead of signing the user out.
            if (!isTokenRefreshTimeout(err)) {
              sessionInvalidatedRedirectToLogin();
            }
            return Promise.reject(err);
          }

          if (!refreshToken) {
            sessionInvalidatedRedirectToLogin();
            return Promise.reject(error);
          }

          // If already refreshing, queue this request
          if (this.isRefreshing) {
            return new Promise((resolve, reject) => {
              this.failedQueue.push({ resolve, reject });
            })
              .then((token) => {
                if (originalRequest.headers) {
                  originalRequest.headers['Authorization'] = `Bearer ${token}`;
                }
                return this.axiosInstance(originalRequest);
              })
              .catch((err) => {
                return Promise.reject(err);
              });
          }

          // Mark this request as retried BEFORE starting refresh
          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            // Bounded: requests queued behind this refresh wait for it, so a
            // hung refresh would leave every one of them pending forever.
            const { accessToken, newRefreshToken } = await withTimeout(
              this.requestTokenRefresh(refreshToken),
              TOKEN_REFRESH_TIMEOUT_MS,
              'Refreshing access token'
            );

            dispatchSetUser({
              token: accessToken,
              refreshToken: newRefreshToken
            });

            // Notify the socket layer so it can re-authenticate with the new token.
            socketTokenBus.emit(accessToken);

            // Process queued requests
            this.processQueue(null, accessToken);
            this.isRefreshing = false;

            // Retry the original request with new token
            if (originalRequest.headers) {
              originalRequest.headers['Authorization'] =
                `Bearer ${accessToken}`;
            }
            return this.axiosInstance(originalRequest);
          } catch (refreshError) {
            console.error(
              'Token refresh failed:',
              summarizeError(refreshError)
            );

            this.processQueue(refreshError as AxiosError, null);
            this.isRefreshing = false;

            // A refresh that only ran out of time is not a rejected session:
            // the waiting requests fail (their screens show an error / retry)
            // and the next 401 tries again, rather than signing the user out.
            if (!isTokenRefreshTimeout(refreshError)) {
              sessionInvalidatedRedirectToLogin();
            }

            return Promise.reject(refreshError);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  /** Calls the refresh endpoint and stores the new token pair. */
  private async requestTokenRefresh(
    refreshToken: string
  ): Promise<{ accessToken: string; newRefreshToken: string }> {
    // Call refresh endpoint using base axios (not intercepted instance)
    const response = await axios.post(
      `${BASE_URL}/api/auth/refresh-token`,
      { refreshToken },
      {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: TOKEN_REFRESH_TIMEOUT_MS
      }
    );

    const { token: accessToken, refreshToken: newRefreshToken } =
      response.data.data;

    // Store new tokens
    await tokenStorage.setTokens({ accessToken });
    await tokenStorage.setRefreshToken(newRefreshToken);

    return { accessToken, newRefreshToken };
  }

  /**
   * Compare the `X-App-Version` header from every API response against the
   * first value seen in this session. A change means the backend was
   * redeployed — purge caches and reload so the user picks up new FE+BE code.
   */
  private checkApiVersion(response: AxiosResponse): void {
    const version = response.headers?.['x-app-version'] as string | undefined;
    if (!version || version === 'dev') return;

    if (this.knownApiVersion === null) {
      this.knownApiVersion = version;
      return;
    }

    if (version !== this.knownApiVersion) {
      this.knownApiVersion = version;
      void reloadForNewVersion();
    }
  }

  private processQueue(
    error: AxiosError | null = null,
    token: string | null = null
  ): void {
    this.failedQueue.forEach((prom) => {
      if (error) {
        prom.reject(error);
      } else {
        prom.resolve(token);
      }
    });

    this.failedQueue = [];
  }

  // ============================================
  // HTTP Methods
  // ============================================

  async get<T = unknown>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<T>> {
    return this.axiosInstance.get<T>(url, config);
  }

  async post<T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<T>> {
    return this.axiosInstance.post<T>(url, data, config);
  }

  async put<T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<T>> {
    return this.axiosInstance.put<T>(url, data, config);
  }

  async patch<T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<T>> {
    return this.axiosInstance.patch<T>(url, data, config);
  }

  async delete<T = unknown>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<T>> {
    return this.axiosInstance.delete<T>(url, config);
  }

  getInstance(): AxiosInstance {
    return this.axiosInstance;
  }
}

// Create singleton instance for backward compatibility
export const apiClient = new BaseApiClient();

// Export default instance
export default apiClient.getInstance();
