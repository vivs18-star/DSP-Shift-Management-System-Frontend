import * as Sentry from '@sentry/react';
import {
  type DefaultError,
  type InfiniteData,
  type QueryFunction,
  type QueryFunctionContext,
  type QueryKey,
  type MutationFunctionContext,
  type UseMutationOptions,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult as UseQueryResultRQ,
  type UseInfiniteQueryOptions,
  type UseInfiniteQueryResult as UseInfiniteQueryResultRQ,
  useMutation as useMutationRQ,
  useQuery as useQueryRQ,
  useInfiniteQuery as useInfiniteQueryRQ
} from '@tanstack/react-query';
import axios, { AxiosError } from 'axios';

import { showToast as showToastHelper } from '@/helper';

interface CustomBackendError {
  success: false;
  message: string | string[] | { message?: string };
}

/** Reads a `message` off an arbitrary response payload without assuming its shape. */
const readResponseMessage = (value: unknown): string | undefined => {
  if (value && typeof value === 'object' && 'message' in value) {
    const { message } = value as { message?: unknown };
    if (typeof message === 'string' && message.trim()) return message;
  }
  return undefined;
};

export type UseQueryResult<
  TData = unknown,
  TError = AxiosError | DefaultError
> = UseQueryResultRQ<TData, TError>;

export type UseQueryRestParamsType = {
  showToast?: boolean;
};

/**
 * What a `queryFn` passed to the wrappers below actually resolves to. The
 * wrapper unwraps `.data` before handing the value to React Query, so callers
 * declare the *unwrapped* payload as `TQueryFnData` while their `queryFn`
 * still returns the full envelope.
 */
export type QueryEnvelope<T> = {
  data: T;
  message?: string;
  success?: boolean;
};

export type CustomUseQueryOptions<
  TQueryFnData = unknown,
  TError = AxiosError,
  TData = TQueryFnData,
  TQueryKeyType extends QueryKey = QueryKey
> = Omit<
  UseQueryOptions<TQueryFnData, TError, TData, TQueryKeyType>,
  'queryFn'
> & {
  queryFn?: QueryFunction<QueryEnvelope<TQueryFnData>, TQueryKeyType>;
  cacheTime?: number;
  staleTime?: number;
  showToast?: boolean;
};

export type CustomUseMutationOptions<
  TData = unknown,
  TError = AxiosError,
  TVariables = void,
  TContext = unknown
> = UseMutationOptions<TData, TError, TVariables, TContext> & {
  showToast?: boolean;
};

export const useMutation = <
  TData = unknown,
  TError = AxiosError | DefaultError,
  TVariables = void,
  TContext = unknown
>(
  options: CustomUseMutationOptions<TData, TError, TVariables, TContext>
): UseMutationResult<TData, TError, TVariables, TContext> => {
  // Error toasts fire once from MutationCache.onError (honours meta.showToast).
  const { mutationFn, showToast = true, meta, ...rest } = options;
  return useMutationRQ({
    ...rest,
    meta: { ...meta, showToast },
    ...(mutationFn && {
      mutationFn: async (
        variables: TVariables,
        context: MutationFunctionContext
      ): Promise<TData> => {
        try {
          const res = await mutationFn(variables, context);
          // Skip empty success toasts (many mutations return data without `message`).
          const successMessage = readResponseMessage(res);
          if (showToast && successMessage) {
            showToastHelper(successMessage, 'SUCCESS');
          }
          return res;
        } catch (error) {
          if (axios.isCancel(error)) throw error;

          const axiosError = error as AxiosError;
          const responseData = axiosError.response?.data as CustomBackendError;
          const status = axiosError.response?.status;

          const isCustomError =
            typeof responseData === 'object' &&
            responseData?.success === false &&
            typeof responseData?.message === 'string';

          // ✅ Log only non-custom (skip 401/403 auth noise)
          if (
            !isCustomError &&
            axiosError instanceof AxiosError &&
            status !== 401 &&
            status !== 403
          ) {
            Sentry.captureException(axiosError, {
              tags: {
                error_type: 'react_query_mutation',
                http_status: status,
                http_method: axiosError.config?.method?.toUpperCase()
              },
              contexts: {
                mutation: {
                  url: axiosError.config?.url,
                  method: axiosError.config?.method
                },
                response: {
                  status
                }
              },
              level: 'error'
            });
          }

          throw error;
        }
      }
    })
  } as UseMutationOptions<TData, TError, TVariables, TContext>);
};

export const useQuery = <
  TQueryFnData = unknown,
  TError = AxiosError | DefaultError,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey
>(
  options: CustomUseQueryOptions<TQueryFnData, TError, TData, TQueryKey>
): UseQueryResult<TData, TError> => {
  // Error toasts fire once from QueryCache.onError after retries (meta.showToast).
  const { queryFn, showToast = false, meta, ...rest } = options;
  return useQueryRQ({
    ...rest,
    meta: { ...meta, showToast },
    ...(queryFn &&
      typeof queryFn == 'function' && {
        queryFn: async (context: QueryFunctionContext<TQueryKey>) => {
          try {
            const res = await queryFn(context);
            const successMessage = readResponseMessage(res);
            if (showToast && successMessage) {
              showToastHelper(successMessage, 'SUCCESS');
            }
            return res?.data;
          } catch (error) {
            if (axios.isCancel(error)) throw error;

            const axiosError = error as AxiosError;
            const responseData = axiosError.response
              ?.data as CustomBackendError;
            const status = axiosError.response?.status;

            const isCustomError =
              typeof responseData === 'object' &&
              responseData?.success === false &&
              typeof responseData?.message === 'string';

            // ✅ Log only non-custom (skip 403/401 — expected auth/RBAC noise on background queries)
            if (
              !isCustomError &&
              axiosError instanceof AxiosError &&
              status !== 403 &&
              status !== 401
            ) {
              Sentry.captureException(axiosError, {
                tags: {
                  error_type: 'react_query_query',
                  http_status: status,
                  http_method: axiosError.config?.method?.toUpperCase()
                },
                contexts: {
                  query: {
                    url: axiosError.config?.url,
                    method: axiosError.config?.method
                  },
                  response: {
                    status
                  }
                },
                level: 'error'
              });
            }

            throw error;
          }
        }
      })
  });
};

export type UseInfiniteQueryResult<
  TData = unknown,
  TError = AxiosError | DefaultError
> = UseInfiniteQueryResultRQ<TData, TError>;

export type CustomUseInfiniteQueryOptions<
  TQueryFnData = unknown,
  TError = AxiosError,
  TData = InfiniteData<TQueryFnData>,
  TQueryKeyType extends QueryKey = QueryKey,
  TPageParam = number
> = Omit<
  UseInfiniteQueryOptions<
    TQueryFnData,
    TError,
    TData,
    TQueryKeyType,
    TPageParam
  >,
  'queryFn'
> & {
  queryFn?: QueryFunction<TQueryFnData, TQueryKeyType, TPageParam>;
  showToast?: boolean;
};

export const useInfiniteQuery = <
  TQueryFnData = unknown,
  TError = AxiosError | DefaultError,
  TData = InfiniteData<TQueryFnData>,
  TQueryKeyType extends QueryKey = QueryKey,
  TPageParam = number
>(
  options: CustomUseInfiniteQueryOptions<
    TQueryFnData,
    TError,
    TData,
    TQueryKeyType,
    TPageParam
  >
): UseInfiniteQueryResult<TData, TError> => {
  // Error toasts fire once from QueryCache.onError after retries (meta.showToast).
  const { queryFn, showToast = false, meta, ...rest } = options;

  return useInfiniteQueryRQ({
    ...rest,
    meta: { ...meta, showToast },
    ...(queryFn &&
      typeof queryFn == 'function' && {
        queryFn: async (
          context: QueryFunctionContext<TQueryKeyType, TPageParam>
        ) => {
          try {
            const res = await queryFn(context);
            const successMessage = readResponseMessage(res);
            if (showToast && successMessage) {
              showToastHelper(successMessage, 'SUCCESS');
            }
            return res;
          } catch (error) {
            if (axios.isCancel(error)) throw error;

            const axiosError = error as AxiosError;
            const responseData = axiosError.response
              ?.data as CustomBackendError;
            const status = axiosError.response?.status;

            const isCustomError =
              typeof responseData === 'object' &&
              responseData?.success === false &&
              typeof responseData?.message === 'string';

            // ✅ Log only non-custom (skip 403/401 — expected auth/RBAC noise)
            if (
              !isCustomError &&
              axiosError instanceof AxiosError &&
              status !== 403 &&
              status !== 401
            ) {
              Sentry.captureException(axiosError, {
                tags: {
                  error_type: 'react_query_infinite_query',
                  http_status: status,
                  http_method: axiosError.config?.method?.toUpperCase()
                },
                contexts: {
                  query: {
                    url: axiosError.config?.url,
                    method: axiosError.config?.method
                  },
                  response: {
                    status
                  }
                },
                level: 'error'
              });
            }

            throw error;
          }
        }
      })
  });
};
