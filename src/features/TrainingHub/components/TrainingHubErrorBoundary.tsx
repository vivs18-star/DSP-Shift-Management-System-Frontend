import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';

import * as Sentry from '@sentry/react';
import { useTranslation } from 'react-i18next';

type FallbackProps = { onRetry: () => void };

export const TrainingHubErrorFallback = ({ onRetry }: FallbackProps) => {
  const { t } = useTranslation('trainingHubLearner');
  return (
    <section
      role="alert"
      data-testid="training-hub-error"
      className="flex w-full flex-col items-start gap-3 rounded-2xl border border-border bg-dsp-hub-panel p-5"
    >
      <h2 className="text-lg font-semibold text-foreground">
        {t('loadError.title', { defaultValue: 'Training Hub could not load' })}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t('loadError.body', {
          defaultValue:
            'Something went wrong while showing your training. Try again, or contact support if it keeps happening.'
        })}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-primarybtn px-4 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {t('actions.retry', { defaultValue: 'Try again' })}
      </button>
    </section>
  );
};

type Props = { children: ReactNode };
type State = { hasError: boolean; attempt: number };

/**
 * Keeps a failure inside the Training Hub content area (#1057): the sidebar
 * and header stay on screen and the learner gets a retry instead of a blank
 * page. "Try again" remounts the page.
 */
class TrainingHubErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    Sentry.captureException(error, {
      tags: { area: 'training-hub' },
      extra: { componentStack: info.componentStack }
    });
  }

  private retry = () => {
    this.setState((prev) => ({ hasError: false, attempt: prev.attempt + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return <TrainingHubErrorFallback onRetry={this.retry} />;
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}

export default TrainingHubErrorBoundary;
