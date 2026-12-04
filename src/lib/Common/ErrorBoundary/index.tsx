import { Component, type ReactNode } from 'react';

import Error from '@lib/Common/ErrorBoundary/Error';
import * as Sentry from '@sentry/react';

import { isChunkLoadError } from '@/lib/cache/chunkLoadError';

// Define the types for the state
interface ErrorBoundaryState {
  hasError: boolean;
  errorInfo: string | null;
}

// Define the types for the props (children is the only prop, and it's of type ReactNode)
interface ErrorBoundaryProps {
  children: ReactNode;
  path?: string;
  /**
   * Clears a caught error when it changes. The route boundary passes the
   * pathname plus query string, so dropping a query parameter that made the
   * page throw (e.g. `?qaCurrentShiftCrash=page`) shows the real page again
   * instead of keeping the error screen on the same path (#1114).
   */
  resetKey?: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Return a new state to render the fallback UI
    return { hasError: true, errorInfo: error.message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const path = this.props.path ?? 'app';
    console.error(`[ErrorBoundary] ${path} failed to render`, error);

    // A lazy route whose chunk vanished after a deploy lands here, not in the
    // global unhandledrejection listener: reload once onto the current build
    // instead of leaving the user on the error screen (#1071). Sentry ignores
    // these errors, so there is nothing to report.
    if (isChunkLoadError(error)) {
      void import('@/lib/cache/appCacheBootstrap')
        .then(({ recoverFromStaleAssets }) => recoverFromStaleAssets())
        .catch(() => undefined);
      return;
    }

    // Tag the route so the failing page is identifiable in Sentry (#1071).
    Sentry.captureException(error, {
      tags: { area: 'route-error-boundary', path },
      extra: { componentStack: info.componentStack }
    });
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    // Reset error state when the path changes (user navigates to a different route)
    // or the reset key changes (same page, different query string).
    if (
      this.state.hasError &&
      (prevProps.path !== this.props.path ||
        prevProps.resetKey !== this.props.resetKey)
    ) {
      this.setState({ hasError: false, errorInfo: null });
    }
  }

  render() {
    if (this.state.hasError) {
      // Fallback UI if an error is caught
      return (
        <Error path={this.props.path} errorMessage={this.state.errorInfo} />
      );
    }

    // Render the children if no error
    return this.props.children;
  }
}

export default ErrorBoundary;
export * from './ErrorElement';
export * from './Error';
