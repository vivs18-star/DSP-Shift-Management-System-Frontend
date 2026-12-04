import type { ReactNode } from 'react';

import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';

import {
  supportTicketOutlineButtonClass,
  supportTicketTextMuted
} from '../utils/ui';

import { SupportTicketSectionBoundary } from './SupportTicketSectionBoundary';

type Props = {
  /** Changing this (new ticket id or a retry) clears a previous error. */
  resetKey: unknown;
  onBack: () => void;
  onRetry: () => void;
  children: ReactNode;
};

/**
 * Last line of defence for the ticket detail page (#1071). The sections inside
 * the page have their own boundaries; anything still thrown by the page body
 * (hooks, tab bar, layout) lands here instead of the route's generic
 * "Something went wrong" screen, so the user keeps a way back to their tickets
 * and can retry without a full reload. Reported to Sentry as section "page".
 */
export const SupportTicketDetailPageBoundary = ({
  resetKey,
  onBack,
  onRetry,
  children
}: Props) => {
  const { t } = useTranslation(['supportTickets', 'common']);

  return (
    <SupportTicketSectionBoundary
      section="page"
      resetKey={resetKey}
      fallback={
        <div
          role="alert"
          className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center"
        >
          <p className={supportTicketTextMuted}>{t('detail.pageError')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="outline"
              title={t('detail.backToQueue')}
              onClick={onBack}
              className={supportTicketOutlineButtonClass}
            />
            <Button
              variant="filled"
              title={t('detail.retry')}
              onClick={onRetry}
              className="rounded-xl"
            />
          </div>
        </div>
      }
    >
      {children}
    </SupportTicketSectionBoundary>
  );
};

export default SupportTicketDetailPageBoundary;
