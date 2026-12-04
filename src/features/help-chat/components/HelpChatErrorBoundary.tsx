import { Component, type ErrorInfo, type ReactNode } from 'react';

import * as Sentry from '@sentry/react';

type Props = {
  children: ReactNode;
};

type State = { hasError: boolean };

/**
 * The Help Chat widget floats over every authenticated page. A render failure
 * in the drawer must not replace the page underneath with the app's
 * "Something went wrong" screen (#1071): hide the widget and report instead.
 */
export class HelpChatErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[HelpChat] widget failed to render', error);
    Sentry.captureException(error, {
      tags: { area: 'help-chat-widget' },
      extra: { componentStack: info.componentStack }
    });
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export default HelpChatErrorBoundary;
