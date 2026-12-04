import { Component, type ErrorInfo, type ReactNode } from 'react';

import * as Sentry from '@sentry/react';

type Props = {
  /** Section name, reported with the error so the failing part is known. */
  section: string;
  /** Rendered instead of the section when it throws. */
  fallback: ReactNode;
  children: ReactNode;
  /** Changing this value clears a previous error (e.g. new ticket data). */
  resetKey?: unknown;
};

type State = { hasError: boolean };

/**
 * Keeps a render failure inside one part of the ticket detail page (#1071),
 * so the summary, conversation and activity stay on screen instead of the
 * whole route dropping to the "Something went wrong" error screen.
 */
export class SupportTicketSectionBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      `[SupportTicketDetail] "${this.props.section}" failed to render`,
      error
    );
    Sentry.captureException(error, {
      tags: { area: 'support-ticket-detail', section: this.props.section },
      extra: { componentStack: info.componentStack }
    });
  }

  componentDidUpdate(prevProps: Props): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default SupportTicketSectionBoundary;
