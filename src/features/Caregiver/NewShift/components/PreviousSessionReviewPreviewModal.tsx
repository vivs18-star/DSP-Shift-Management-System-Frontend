import { formatDateTime } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { ShiftHandoffModalSkeleton } from '@lib/Common/Skeleton';
import { useTranslation } from 'react-i18next';

import type { PreviousSessionReviewDTO } from '@api/types/previousSessionReview.dto';

type PreviousSessionReviewPreviewModalProps = {
  isOpen: boolean;
  review: PreviousSessionReviewDTO | null | undefined;
  isLoading?: boolean;
  isApplying?: boolean;
  hasError?: boolean;
  onClose: () => void;
  onAutoFill?: () => void;
  onRetry?: () => void;
};

const PreviousSessionReviewPreviewModal = ({
  isOpen,
  review,
  isLoading = false,
  isApplying = false,
  hasError = false,
  onClose,
  onAutoFill,
  onRetry
}: PreviousSessionReviewPreviewModalProps) => {
  const { t } = useTranslation(['dsp', 'common']);
  const dspName = review
    ? `${review.sourceDsp.firstName} ${review.sourceDsp.lastName}`.trim()
    : '';
  const completedItems = review?.completedItems ?? [];
  const summaryNotes = review?.summaryNotes?.trim();
  const canAutoFill = Boolean(review?.canAutofill && onAutoFill);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('newShift.previousSessionReview.previewTitle')}
      width="lg"
      footer={
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {hasError && onRetry ? (
            <Button
              variant="outline"
              title={t('newShift.previousSessionReview.retry')}
              onClick={onRetry}
              className="w-full rounded-10px font-semibold! sm:w-auto"
            />
          ) : null}
          {canAutoFill ? (
            <Button
              variant="filled"
              title={
                isApplying
                  ? t('newShift.previousSessionReview.applying')
                  : t('newShift.previousSessionReview.autoFill')
              }
              onClick={onAutoFill}
              isLoading={isApplying}
              isDisabled={isLoading || isApplying || !review}
              className="w-full rounded-10px font-semibold! sm:w-auto"
            />
          ) : null}
          <Button
            variant={canAutoFill ? 'outline' : 'filled'}
            title={t('newShift.previousSessionReview.close')}
            onClick={onClose}
            isDisabled={isLoading || isApplying}
            className="w-full rounded-10px font-semibold! sm:w-auto"
          />
        </div>
      }
    >
      {isLoading ? (
        <ShiftHandoffModalSkeleton />
      ) : hasError ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Icon
            name="alerttriangle"
            className="icon-wrapper h-10 w-10 text-warning"
          />
          <p className="text-sm text-foreground">
            {t('newShift.previousSessionReview.loadFailed')}
          </p>
        </div>
      ) : !review ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {t('newShift.previousSessionReview.noReview')}
        </p>
      ) : (
        <div className="max-h-[70vh] overflow-y-auto pr-1">
          <div className="flex flex-col gap-5">
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <p className="text-sm font-semibold text-foreground">
                {t('newShift.previousSessionReview.fromDsp', {
                  name:
                    dspName || t('newShift.previousSessionReview.dspFallback')
                })}
              </p>
              <div className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-3">
                {review.endedAt ? (
                  <span>
                    {t('newShift.previousSessionReview.endedAt', {
                      time: formatDateTime(review.endedAt)
                    })}
                  </span>
                ) : null}
                {review.submittedAt ? (
                  <span>
                    {t('newShift.previousSessionReview.submittedAt', {
                      time: formatDateTime(review.submittedAt)
                    })}
                  </span>
                ) : null}
              </div>
            </div>

            <section>
              <h3 className="mb-2 text-sm font-semibold text-foreground">
                {t('newShift.previousSessionReview.completedItems')}
              </h3>
              {completedItems.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {t('newShift.previousSessionReview.noCompletedItems')}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {completedItems.map((item) => (
                    <li
                      key={item.sourceLabelKey}
                      className="rounded-lg border border-border px-3 py-2"
                    >
                      <p className="text-sm font-medium text-foreground">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {item.comment?.trim() ||
                          t('newShift.previousSessionReview.itemCommentEmpty')}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold text-foreground">
                {t('newShift.previousSessionReview.summaryNotes')}
              </h3>
              <div className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground">
                {summaryNotes ? (
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {summaryNotes}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {t('newShift.previousSessionReview.noSummaryNotes')}
                  </p>
                )}
              </div>
            </section>

            {!review.canAutofill ? (
              <p className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                {t('newShift.previousSessionReview.autoFillUnavailable')}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </Modal>
  );
};

export default PreviousSessionReviewPreviewModal;
