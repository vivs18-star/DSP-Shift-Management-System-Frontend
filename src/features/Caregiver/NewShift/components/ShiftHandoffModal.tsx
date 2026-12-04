import { formatDateTime, formatTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { ShiftHandoffModalSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { HandoffRecapDTO } from '@api/types/handoff.dto';

type ShiftHandoffModalProps = {
  isOpen: boolean;
  mode: 'acknowledge' | 'review';
  recap: HandoffRecapDTO | null | undefined;
  isLoading?: boolean;
  isAcknowledging?: boolean;
  onClose: () => void;
  onAcknowledge: () => void;
  onRetry?: () => void;
  hasError?: boolean;
};

const statusClass = (status: string) => {
  switch (status) {
    case 'COMPLETED':
      return 'bg-success/15 text-success';
    case 'SKIPPED':
      return 'bg-warning/15 text-warning';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

const formatBreakEvent = (event: string) =>
  event
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const ShiftHandoffModal = ({
  isOpen,
  mode,
  recap,
  isLoading = false,
  isAcknowledging = false,
  onClose,
  onAcknowledge,
  onRetry,
  hasError = false
}: ShiftHandoffModalProps) => {
  const { t } = useTranslation(['dsp', 'common']);
  const dspName = recap
    ? `${recap.sourceDsp.firstName} ${recap.sourceDsp.lastName}`.trim()
    : '';

  const isReview = mode === 'review';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('newShift.handoff.title')}
      width="lg"
      footer={
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {hasError && onRetry ? (
            <Button
              variant="outline"
              title={t('newShift.handoff.retry')}
              onClick={onRetry}
              className="rounded-10px font-semibold! w-full sm:w-auto"
            />
          ) : null}
          {isReview ? (
            <Button
              variant="filled"
              title={t('shared.close')}
              onClick={onClose}
              isDisabled={isLoading}
              className="rounded-10px font-semibold! w-full sm:w-auto"
            />
          ) : (
            <Button
              variant="filled"
              title={t('newShift.handoff.gotIt')}
              isLoading={isAcknowledging}
              isDisabled={isLoading || isAcknowledging || !recap}
              onClick={onAcknowledge}
              className="rounded-10px font-semibold! w-full sm:w-auto"
            />
          )}
        </div>
      }
    >
      {isLoading ? (
        <ShiftHandoffModalSkeleton />
      ) : hasError ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Icon
            name="alerttriangle"
            className="icon-wrapper w-10 h-10 text-warning"
          />
          <p className="text-sm text-foreground">
            {t('newShift.handoff.loadFailed')}
          </p>
        </div>
      ) : !recap ? (
        <p className="text-sm text-muted-foreground py-6 text-center">
          {t('newShift.handoff.noRecap')}
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="text-sm font-semibold text-foreground">
              {t('newShift.handoff.handoffFrom', {
                name: dspName || t('newShift.handoff.dspFallback')
              })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {recap.clientName}
              {recap.shiftWindow.startedAt
                ? ` · ${formatDateTime(recap.shiftWindow.startedAt)}`
                : ''}
              {recap.shiftWindow.endedAt
                ? ` – ${formatTime12Hour(recap.shiftWindow.endedAt)}`
                : ` – ${t('newShift.handoff.ongoing')}`}
            </p>
          </div>

          <section>
            <h3 className="text-sm font-semibold text-foreground mb-2">
              {t('newShift.handoff.carePlanChecklist')}
            </h3>
            <div className="flex flex-wrap gap-2 mb-3 text-xs">
              <span className="rounded-full bg-success/15 px-2.5 py-1 text-success">
                {t('newShift.handoff.completedCount', {
                  count: recap.carePlanSummary.completed
                })}
              </span>
              <span className="rounded-full bg-warning/15 px-2.5 py-1 text-warning">
                {t('newShift.handoff.skippedCount', {
                  count: recap.carePlanSummary.skipped
                })}
              </span>
              <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                {t('newShift.handoff.pendingCount', {
                  count: recap.carePlanSummary.pending
                })}
              </span>
            </div>
            {recap.carePlanSummary.items.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {t('newShift.handoff.noChecklistItems')}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {recap.carePlanSummary.items.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg border border-border px-3 py-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-foreground">{item.label}</p>
                      <span
                        className={clsx(
                          'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium',
                          statusClass(item.status)
                        )}
                      >
                        {item.status.toLowerCase()}
                      </span>
                    </div>
                    {item.comment ? (
                      <p className="text-xs text-muted-foreground mt-1">
                        {item.comment}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-foreground mb-2">
              {t('newShift.handoff.notes')}
            </h3>
            {recap.notes.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {t('newShift.handoff.noNotes')}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {recap.notes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
                  >
                    <p>
                      {note.content ||
                        note.transcriptText ||
                        t('newShift.handoff.noteRecorded')}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {formatDateTime(note.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-foreground mb-2">
              {t('newShift.handoff.breaksAndLunch')}
            </h3>
            {recap.breakLog.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {t('newShift.handoff.noBreakEvents')}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {recap.breakLog.map((entry, index) => (
                  <li
                    key={`${entry.event}-${entry.timestamp}-${index}`}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                  >
                    <span className="text-foreground">
                      {formatBreakEvent(entry.event)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatTime12Hour(entry.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
};

export default ShiftHandoffModal;
