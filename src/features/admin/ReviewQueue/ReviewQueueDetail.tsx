import { useState } from 'react';

import { useReviewQueueItem } from '@api/reviewQueue';
import { isReviewQueueItemFinal } from '@api/types/reviewQueue.dto';
import { ROUTES } from '@constant/routesPath';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { type ReviewDecisionAction } from '@schema/reviewQueueSchema';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { ReviewDecisionModal } from './components/ReviewDecisionModal';
import { ReviewStatusBadge } from './components/ReviewStatusBadge';
import { humanizeItemType, reviewerName } from './utils';

const SectionCard = ({
  title,
  children
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 shadow-sm">
    <h3 className="border-b border-border pb-3 font-outfit text-lg font-bold text-foreground">
      {title}
    </h3>
    <div className="flex flex-col gap-3">{children}</div>
  </div>
);

const DetailItem = ({
  label,
  value
}: {
  label: string;
  value: React.ReactNode;
}) => (
  <div className="flex items-start justify-between gap-4">
    <span className="min-w-[120px] whitespace-nowrap font-medium text-muted-foreground">
      {label}
    </span>
    <span className="break-words text-right font-medium text-foreground">
      {value || '-'}
    </span>
  </div>
);

export const ReviewQueueDetail = () => {
  const { t } = useTranslation('reviewQueue');
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [action, setAction] = useState<ReviewDecisionAction | null>(null);

  const { data: item, isLoading, isError } = useReviewQueueItem(id || null);

  const goBack = () => navigate(ROUTES.REVIEW_QUEUE.path);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Icon name="logo" className="h-10 w-10 animate-spin opacity-20" />
      </div>
    );
  }

  if (isError || !item) {
    return (
      <div className="flex flex-col items-center gap-4 p-10 text-center text-muted-foreground">
        <p>{t('detail.notFound')}</p>
        <Button variant="outline" onClick={goBack} title={t('detail.back')} />
      </div>
    );
  }

  const isFinal = isReviewQueueItemFinal(item.status);
  const history = item.history ?? [];
  const hasPayload = item.payload && Object.keys(item.payload).length > 0;

  return (
    <div className="flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div
          className="group flex cursor-pointer items-center gap-3"
          onClick={goBack}
        >
          <div className="rounded-full border border-border bg-card p-2 transition-all group-hover:border-primarybtn group-hover:bg-primarybtn group-hover:text-white">
            <Icon name="backarrow" className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <h2 className="font-outfit text-xl font-bold text-foreground">
              {item.title || t('untitled')}
            </h2>
            <span className="text-xs text-muted-foreground">
              {t('detail.back')}
            </span>
          </div>
        </div>
        <ReviewStatusBadge status={item.status} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <SectionCard title={t('detail.overview')}>
            {item.summary && (
              <p className="whitespace-pre-wrap text-sm text-foreground">
                {item.summary}
              </p>
            )}
            <DetailItem
              label={t('detail.type')}
              value={humanizeItemType(item.itemType)}
            />
            <DetailItem
              label={t('detail.status')}
              value={<ReviewStatusBadge status={item.status} />}
            />
            {item.priority && (
              <DetailItem
                label={t('detail.priority')}
                value={humanizeItemType(item.priority)}
              />
            )}
            <DetailItem
              label={t('detail.assignee')}
              value={reviewerName(item.assignee) ?? t('unassigned')}
            />
            <DetailItem
              label={t('detail.submittedBy')}
              value={reviewerName(item.submittedBy)}
            />
            <DetailItem
              label={t('detail.createdAt')}
              value={formatDateTime12Hour(item.createdAt)}
            />
            {item.updatedAt && (
              <DetailItem
                label={t('detail.updatedAt')}
                value={formatDateTime12Hour(item.updatedAt)}
              />
            )}
            {item.decidedBy && (
              <DetailItem
                label={t('detail.decidedBy')}
                value={reviewerName(item.decidedBy)}
              />
            )}
            {item.decidedAt && (
              <DetailItem
                label={t('detail.decidedAt')}
                value={formatDateTime12Hour(item.decidedAt)}
              />
            )}
            {item.decisionNotes && (
              <DetailItem
                label={t('detail.decisionNotes')}
                value={item.decisionNotes}
              />
            )}
          </SectionCard>

          <SectionCard title={t('detail.payload')}>
            {hasPayload ? (
              <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/40 p-4 font-mono text-xs text-foreground">
                {JSON.stringify(item.payload, null, 2)}
              </pre>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t('detail.noPayload')}
              </p>
            )}
          </SectionCard>
        </div>

        <div className="flex flex-col gap-6">
          <SectionCard title={t('actions.title')}>
            {isFinal ? (
              <p className="text-sm text-muted-foreground">
                {t('detail.finalNotice')}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <Button
                  variant="filled"
                  onClick={() => setAction('approve')}
                  title={t('actions.approve')}
                />
                <Button
                  variant="danger"
                  onClick={() => setAction('reject')}
                  title={t('actions.reject')}
                />
                <Button
                  variant="outline"
                  onClick={() => setAction('assign')}
                  title={t('actions.assign')}
                />
              </div>
            )}
          </SectionCard>

          <SectionCard title={t('detail.history')}>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('detail.noHistory')}
              </p>
            ) : (
              <ol className="flex flex-col gap-3">
                {history.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1 rounded-md border border-border p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {t(
                          `actions.${
                            entry.decision === 'APPROVED'
                              ? 'approve'
                              : entry.decision === 'REJECTED'
                                ? 'reject'
                                : 'assign'
                          }`
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime12Hour(entry.createdAt)}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {reviewerName(entry.decidedBy) ?? '-'}
                      {entry.assignee
                        ? ` → ${reviewerName(entry.assignee) ?? ''}`
                        : ''}
                    </span>
                    {entry.decisionNotes && (
                      <p className="whitespace-pre-wrap text-foreground">
                        {entry.decisionNotes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>
        </div>
      </div>

      <ReviewDecisionModal
        itemId={item.id}
        action={action}
        onClose={() => setAction(null)}
      />
    </div>
  );
};

export default ReviewQueueDetail;
