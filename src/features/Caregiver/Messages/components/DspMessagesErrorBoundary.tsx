import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';

import * as Sentry from '@sentry/react';
import { useTranslation } from 'react-i18next';

export const DSP_MESSAGES_ERROR_TEST_ID = 'dsp-messages-error';

type FallbackProps = { onRetry: () => void };

export const DspMessagesErrorFallback = ({ onRetry }: FallbackProps) => {
  const { t } = useTranslation('dsp');
  return (
    <section
      role="alert"
      data-testid={DSP_MESSAGES_ERROR_TEST_ID}
      className="flex w-full flex-col items-start gap-3 rounded-[12px] border border-mediumDarkBorder bg-white p-5 dark:border-base200 dark:bg-base400"
    >
      <h2 className="text-lg font-semibold text-grey500">
        {t('messages.loadErrorTitle', {
          defaultValue: 'Chat could not load'
        })}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t('messages.loadErrorBody', {
          defaultValue:
            'Something went wrong while showing your conversations. Try again, or contact support if it keeps happening.'
        })}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-dsp-cta px-4 text-sm font-semibold text-on-brand hover:opacity-90"
      >
        {t('messages.loadErrorRetry', { defaultValue: 'Try again' })}
      </button>
    </section>
  );
};

type Props = { children: ReactNode };
type State = { hasError: boolean; attempt: number };

/**
 * Keeps a failure inside the chat content area (#1101): the sidebar, header
 * and footer stay on screen and the user gets a retry instead of a blank
 * `/dsp/chat` page. "Try again" remounts the screen.
 */
class DspMessagesErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[dsp-chat] failed to render', error);
    Sentry.captureException(error, {
      tags: { area: 'section', section: 'dsp-chat' },
      extra: { componentStack: info.componentStack }
    });
  }

  private retry = () => {
    this.setState((prev) => ({ hasError: false, attempt: prev.attempt + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return <DspMessagesErrorFallback onRetry={this.retry} />;
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}

export default DspMessagesErrorBoundary;
