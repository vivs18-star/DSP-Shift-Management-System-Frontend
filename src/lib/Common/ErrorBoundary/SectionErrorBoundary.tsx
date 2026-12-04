import { Component, type ErrorInfo, type ReactNode } from 'react';

import * as Sentry from '@sentry/react';

type Props = {
  /** Section name, reported with the error so the failing part is known. */
  section: string;
  /** Rendered instead of the section when it throws. */
  fallback: ReactNode;
  children: ReactNode;
};

type State = { hasError: boolean };

/**
 * Keeps a render failure inside one part of a screen (#1076): the rest of the
 * page, the sidebar and the header stay on screen instead of the whole view
 * going blank when one section throws.
 */
export class SectionErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[${this.props.section}] failed to render`, error);
    Sentry.captureException(error, {
      tags: { area: 'section', section: this.props.section },
      extra: { componentStack: info.componentStack }
    });
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default SectionErrorBoundary;
