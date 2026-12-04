import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';

import megaphoneAnnouncementIcon from '@assets/svg/MegaphoneAnnouncement.png';
import * as Sentry from '@sentry/react';
import { useTranslation } from 'react-i18next';

/** Same test id as the card itself, so QA checks find the fallback too. */
const CARD_TEST_ID = 'dsp-announcements-card';

/**
 * What the announcements card shows when something inside it crashed while
 * rendering: the titled section with the regular error message and Retry,
 * `data-state="error"`. Retry remounts the card (#1070).
 */
export function AnnouncementsCardCrashFallback({
  className,
  onRetry
}: {
  className: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation('dsp');
  return (
    <section
      className={className}
      data-testid={CARD_TEST_ID}
      data-state="error"
    >
      <div className="mb-1 flex items-center gap-2.5">
        <img
          src={megaphoneAnnouncementIcon}
          alt=""
          aria-hidden
          className="size-10 shrink-0 rounded-[10px] bg-dsp-hub-accent-surface object-cover"
        />
        <h2 className="text-[18px] font-bold text-foreground">
          {t('main.announcementsTitle')}
        </h2>
      </div>
      <div className="flex flex-wrap items-center gap-3 pl-[50px]">
        <p role="alert" className="text-[13px] text-muted-foreground">
          {t('main.announcementsError', {
            defaultValue: 'Could not load announcements.'
          })}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer text-[13px] font-semibold text-dsp-hub-link hover:underline"
        >
          {t('main.announcementsCommentsRetry', { defaultValue: 'Retry' })}
        </button>
      </div>
    </section>
  );
}

type Props = { children: ReactNode; fallbackClassName: string };
type State = { hasError: boolean; attempt: number };

/**
 * Keeps a failure inside the announcements card from taking down `/dsp/main`
 * (#1070): Clock In and the hero stay on screen, and the card settles into
 * its error state with Retry instead of a blank page.
 */
export class AnnouncementsCardBoundary extends Component<Props, State> {
  state: State = { hasError: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    try {
      Sentry.captureException(error, {
        tags: { area: 'dsp-announcements-card' },
        extra: { componentStack: info.componentStack }
      });
    } catch {
      // Reporting must never break the fallback.
    }
  }

  private retry = () => {
    this.setState((prev) => ({ hasError: false, attempt: prev.attempt + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <AnnouncementsCardCrashFallback
          className={this.props.fallbackClassName}
          onRetry={this.retry}
        />
      );
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}

export default AnnouncementsCardBoundary;
