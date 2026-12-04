import * as Sentry from '@sentry/react';

const SCRUB_HEADER_KEYS = ['authorization', 'cookie', 'x-auth-token'];

function scrubHeaders(
  headers?: Record<string, string>
): Record<string, string> | undefined {
  if (!headers) return headers;
  const cleaned = { ...headers };
  for (const key of Object.keys(cleaned)) {
    if (SCRUB_HEADER_KEYS.includes(key.toLowerCase())) {
      cleaned[key] = '[Filtered]';
    }
  }
  return cleaned;
}

function tracePropagationTargets(): Array<string | RegExp> {
  const apiUrl = import.meta.env.VITE_BASE_URL;
  return typeof apiUrl === 'string' && apiUrl.length > 0
    ? ['localhost', apiUrl]
    : ['localhost'];
}

const TOKEN_QUERY_PATTERN = /([?&])(token|jwt|code)=[^&]*/gi;

export type ScrubbableEvent = {
  request?: {
    url?: string;
    headers?: Record<string, string>;
    data?: unknown;
  };
  contexts?: Record<string, Record<string, unknown> | undefined>;
  extra?: Record<string, unknown>;
};

/**
 * Strips data that must never reach Sentry (FE-07): auth headers, tokens in
 * URLs, request bodies and any `response.data` payload (API response bodies
 * can carry PII or tokens). Only the HTTP status survives.
 */
export function scrubSentryEvent(event: ScrubbableEvent): ScrubbableEvent {
  if (event.request) {
    if (event.request.headers) {
      event.request.headers = scrubHeaders(event.request.headers);
    }
    if (typeof event.request.url === 'string') {
      event.request.url = event.request.url.replace(
        TOKEN_QUERY_PATTERN,
        '$1$2=[Filtered]'
      );
    }
    if ('data' in event.request) {
      delete event.request.data;
    }
  }

  const response = event.contexts?.response;
  if (response && 'data' in response) {
    delete response.data;
  }

  if (event.extra) {
    for (const key of Object.keys(event.extra)) {
      const value = event.extra[key];
      if (key === 'response' || key === 'responseData') {
        delete event.extra[key];
      } else if (value && typeof value === 'object' && 'data' in value) {
        const nested = value as Record<string, unknown>;
        if ('status' in nested || key.toLowerCase().includes('response')) {
          delete nested.data;
        }
      }
    }
  }

  return event;
}

export function initSentry(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? 'development',
    release: import.meta.env.VITE_SENTRY_RELEASE,
    enabled: import.meta.env.PROD,
    sendDefaultPii: false,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: true,
        maskAllInputs: true,
        blockAllMedia: true,
        networkCaptureBodies: false
      }),
      Sentry.captureConsoleIntegration({ levels: ['warn', 'error'] })
    ],
    tracesSampleRate: 1.0,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    tracePropagationTargets: tracePropagationTargets(),
    maxBreadcrumbs: 50,
    beforeSend(event) {
      scrubSentryEvent(event as unknown as ScrubbableEvent);
      return event;
    },
    beforeBreadcrumb(breadcrumb) {
      if (breadcrumb.category === 'xhr' || breadcrumb.category === 'fetch') {
        if (breadcrumb.data?.url) {
          breadcrumb.data.url = (breadcrumb.data.url as string).replace(
            TOKEN_QUERY_PATTERN,
            '$1$2=[Filtered]'
          );
        }
      }
      return breadcrumb;
    },
    ignoreErrors: [
      'axios.Cancel',
      /Network Error/i,
      /Loading chunk \d+ failed/i,
      /Failed to fetch dynamically imported module/i
    ]
  });
}
