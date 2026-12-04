import { useMemo } from 'react';

import { useShiftCarePlanItemAuditLogs } from '@api/shiftCarePlan';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { AuditLogListSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { ShiftCarePlanItemAuditAction } from '@api/types/shiftCarePlan.dto';

const STATUS_BADGE_STYLES: Record<
  ShiftCarePlanItemAuditAction,
  { bg: string; text: string }
> = {
  SUGGESTION_GENERATED: {
    bg: 'bg-blue-50 dark:bg-blue-950/40 border border-blue-200/50 dark:border-blue-900/30',
    text: 'text-blue-700 dark:text-blue-300'
  },
  ACCEPTED: {
    bg: 'bg-green-50 dark:bg-green-950/40 border border-green-200/50 dark:border-green-900/30',
    text: 'text-green-700 dark:text-green-300'
  },
  REJECTED: {
    bg: 'bg-red-50 dark:bg-red-950/40 border border-red-200/50 dark:border-red-900/30',
    text: 'text-red-700 dark:text-red-300'
  },
  EDITED: {
    bg: 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200/50 dark:border-amber-900/30',
    text: 'text-amber-700 dark:text-amber-300'
  },
  UNRESOLVED: {
    bg: 'bg-orange-50 dark:bg-orange-950/40 border border-orange-200/50 dark:border-orange-900/30',
    text: 'text-orange-700 dark:text-orange-300'
  },
  COMMENT_SAVED: {
    bg: 'bg-muted border border-border',
    text: 'text-muted-foreground'
  }
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  itemId: string | null;
  itemLabel: string;
};

export function CarePlanItemAuditLogsModal({
  isOpen,
  onClose,
  itemId,
  itemLabel
}: Props) {
  const { t } = useTranslation(['dsp', 'common']);
  const statusBadgeLabels = useMemo(
    () => ({
      SUGGESTION_GENERATED: t(
        'newShift.carePlan.auditBadgeSuggestionGenerated'
      ),
      ACCEPTED: t('newShift.carePlan.auditBadgeAccepted'),
      REJECTED: t('newShift.carePlan.auditBadgeRejected'),
      EDITED: t('newShift.carePlan.auditBadgeEdited'),
      UNRESOLVED: t('newShift.carePlan.auditBadgeUnresolved'),
      COMMENT_SAVED: t('newShift.carePlan.auditBadgeCommentSaved')
    }),
    [t]
  );
  const {
    data: logs = [],
    isLoading,
    isError
  } = useShiftCarePlanItemAuditLogs(
    itemId ?? undefined,
    isOpen && Boolean(itemId)
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      width="lg"
      title={t('newShift.carePlan.auditLogsTitle')}
      footer={
        <div className="flex justify-end w-full">
          <Button
            variant="filled"
            title={t('shared.close')}
            onClick={onClose}
            className="rounded-10px font-semibold! px-6 py-2.5!"
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-primary/20 bg-primary/5 dark:bg-primary/10 p-3 sm:p-4 flex items-center gap-3.5 shadow-xs">
          <div className="bg-primary/10 dark:bg-primary/20 text-primary p-2.5 rounded-lg shrink-0">
            <Icon name="doc" className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary/70 dark:text-primary-light/80">
              {t('newShift.carePlan.auditShiftCarePlanItem')}
            </p>
            <p className="text-sm sm:text-base font-semibold text-foreground truncate mt-0.5">
              {itemLabel}
            </p>
          </div>
        </div>

        {isLoading ? <AuditLogListSkeleton count={2} /> : null}

        {isError ? (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
            <Icon name="error" className="w-5 h-5 shrink-0" />
            <span>{t('newShift.carePlan.auditLoadFailed')}</span>
          </div>
        ) : null}

        {!isLoading && !isError && logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 my-4 text-center">
            <Icon
              name="noresultfound"
              className="w-20 h-20 text-muted-foreground/50 mb-3.5"
            />
            <p className="text-sm text-muted-foreground">
              {t('newShift.carePlan.auditNoHistory')}
            </p>
          </div>
        ) : null}

        {!isLoading && !isError && logs.length > 0 ? (
          <div className="flex flex-col gap-3 max-h-[460px] overflow-y-auto pr-1.5 scrollbar-thin-v">
            {logs.map((log) => {
              const badgeStyle =
                STATUS_BADGE_STYLES[log.actionStatus] ??
                STATUS_BADGE_STYLES.COMMENT_SAVED;
              const badgeLabel =
                log.statusLabel ||
                statusBadgeLabels[log.actionStatus] ||
                statusBadgeLabels.COMMENT_SAVED;
              return (
                <div
                  key={log.id}
                  className="rounded-xl border border-border bg-card p-4 dark:transition-all duration-300 shadow-[0_2px_8px_rgba(0,0,0,0.02)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.15)] flex flex-col gap-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border dark:border-border pb-2.5">
                    <span
                      className={clsx(
                        'inline-flex items-center rounded-full px-2.5 py-0.5 text-10px font-semibold uppercase tracking-wide',
                        badgeStyle.bg,
                        badgeStyle.text
                      )}
                    >
                      {badgeLabel}
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5 font-medium">
                      <Icon name="timer" className="w-3.5 h-3.5 opacity-60" />
                      {formatDateTime12Hour(log.createdAt)}
                    </span>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5 rounded-lg bg-muted/20 dark:bg-muted/10 border border-border p-2.5">
                      <span className="text-xs font-semibold text-primary/70 dark:text-primary-light/80 uppercase tracking-wider flex items-center gap-1">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary" />
                        {t('newShift.carePlan.auditAiSuggested')}
                      </span>
                      <p className="text-13px sm:text-sm text-foreground leading-relaxed whitespace-pre-wrap break-words italic">
                        "{log.aiSuggestedText || '—'}"
                      </p>
                    </div>
                    <div className="flex flex-col gap-1.5 rounded-lg bg-muted/40 dark:bg-muted/20 border border-border p-2.5">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-muted-foreground" />
                        {t('newShift.carePlan.auditFinalSaved')}
                      </span>
                      <p className="text-13px sm:text-sm text-foreground font-medium leading-relaxed whitespace-pre-wrap break-words">
                        {log.finalSavedText ? (
                          log.finalSavedText
                        ) : log.actionStatus === 'REJECTED' ? (
                          <span className="text-muted-foreground/80 italic font-normal">
                            {t('newShift.carePlan.auditRejectedNoComment')}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/80 italic font-normal">
                            {t('newShift.carePlan.auditSameAsAi')}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border dark:border-border pt-2.5">
                    <span className="flex items-center gap-2.5">
                      <Icon name="users" className="w-3.5 h-3.5 opacity-60" />
                      <span>
                        {t('newShift.carePlan.auditFinalizedBy')}{' '}
                        <span className="font-semibold text-foreground">
                          {log.actorName || t('newShift.carePlan.auditSystem')}
                        </span>
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
