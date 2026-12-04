import type { PropsWithChildren } from 'react';

import {
  getErrorToastMessage,
  shouldToastBackgroundQueryError,
  shouldToastQueryError
} from '@api/utils/shouldToastQueryError';
import { toErrorToastText } from '@helper/errorToastText';
import { showCustomToast } from '@lib/Common/Toast';
import * as Sentry from '@sentry/react';
import {
  MutationCache,
  QueryCache,
  QueryClient,
  type QueryClientConfig,
  QueryClientProvider,
  onlineManager
} from '@tanstack/react-query';
import { AxiosError } from 'axios';

import { getNetworkOnline, onNetworkChange } from '@/platform';

// onlineManager assumes online until an `offline` event fires, so a PWA
// launched offline would keep firing (and toasting) every polling query.
if (typeof navigator !== 'undefined') {
  onlineManager.setOnline(navigator.onLine);
  onlineManager.setEventListener((setOnline) => {
    void getNetworkOnline().then(setOnline);
    return onNetworkChange(setOnline);
  });
}

interface QueryProviderProps extends PropsWithChildren {
  config?: QueryClientConfig;
  idbValidKey?: string;
  maxAge?: number;
}

type ToastMeta = { showToast?: boolean };

const toastError = (error: unknown) =>
  showCustomToast(
    toErrorToastText(getErrorToastMessage(error), 'Something went wrong'),
    'ERROR'
  );

export const queryClient = new QueryClient({
  // Toast once after the final retry — queryFn/mutationFn must not toast per attempt.
  queryCache: new QueryCache({
    onError: (error, query) => {
      const meta = query.meta as ToastMeta | undefined;
      if (meta?.showToast !== true) return;
      if (!shouldToastBackgroundQueryError(error)) return;
      toastError(error);
    }
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      const meta = mutation.meta as ToastMeta | undefined;
      // Opt-in only: the @api useMutation wrapper sets meta.showToast (default
      // true). Raw TanStack useMutation hooks carry no meta and handle their own errors.
      if (meta?.showToast !== true) return;
      if (!shouldToastQueryError(error)) return;
      toastError(error);
    }
  }),
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error instanceof AxiosError && error.response?.status === 401) {
          return false;
        }
        return failureCount < 1;
      },
      staleTime: 30_000,
      gcTime: 1000 * 60 * 30,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchOnMount: true
    },
    mutations: {
      onError: (error) => {
        if (
          error instanceof AxiosError &&
          error.response?.status !== 401 &&
          error.response?.status !== 403
        ) {
          Sentry.captureException(error, {
            tags: {
              error_type: 'react_query_global_mutation',
              http_status: error.response?.status
            },
            level: 'error'
          });
        }
      }
    }
  }
});

export const QueryProvider: React.FC<QueryProviderProps> = ({ children }) => {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

export default QueryProvider;
