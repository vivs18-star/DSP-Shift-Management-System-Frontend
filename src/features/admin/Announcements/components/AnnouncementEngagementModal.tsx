import { useEffect, useMemo, useState } from 'react';

import { useGetAnnouncementEngagement } from '@api/announcements';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import { getAnnouncementReactionEmoji } from '../utils/announcementTokens';

import type {
  AnnouncementEngagementBucket,
  AnnouncementReactionEmoji,
  AnnouncementViewerUserDTO
} from '@api/types/announcement.dto';

type AnnouncementEngagementModalProps = {
  isOpen: boolean;
  onClose: () => void;
  announcementId: string | null;
  announcementTitle?: string;
  initialBucket?: AnnouncementEngagementBucket | null;
};

const isReactionBucket = (
  bucket: AnnouncementEngagementBucket
): bucket is AnnouncementReactionEmoji =>
  bucket !== 'NO_RESPONSE' && bucket !== 'NOT_OPENED';

const AnnouncementEngagementModal = ({
  isOpen,
  onClose,
  announcementId,
  announcementTitle,
  initialBucket = null
}: AnnouncementEngagementModalProps) => {
  const { t } = useTranslation(['announcements', 'dashboard', 'common']);
  const id = announcementId || '';
  const { data: engagement, isLoading } = useGetAnnouncementEngagement(
    id,
    isOpen && Boolean(id)
  );
  const [activeBucket, setActiveBucket] =
    useState<AnnouncementEngagementBucket | null>(initialBucket);

  useEffect(() => {
    if (isOpen) {
      setActiveBucket(initialBucket);
    }
  }, [isOpen, initialBucket, announcementId]);

  const buckets = useMemo(() => {
    if (!engagement) return [];

    const reactionBuckets =
      engagement.reactions?.map((reaction) => ({
        key: reaction.emoji as AnnouncementEngagementBucket,
        count: reaction.count,
        label: getAnnouncementReactionEmoji(reaction.emoji),
        users: reaction.users
      })) ?? [];

    const summaryBuckets = [
      {
        key: 'NO_RESPONSE' as const,
        count: engagement.noResponse.length,
        label: t('dashboard:announcements.noResponse'),
        users: engagement.noResponse
      },
      {
        key: 'NOT_OPENED' as const,
        count: engagement.notOpened.length,
        label: t('dashboard:announcements.notOpened'),
        users: engagement.notOpened
      }
    ];

    return [...reactionBuckets, ...summaryBuckets].filter(
      (bucket) => bucket.count > 0
    );
  }, [engagement, t]);

  useEffect(() => {
    if (!isOpen || !buckets.length) return;
    if (activeBucket && buckets.some((bucket) => bucket.key === activeBucket)) {
      return;
    }
    setActiveBucket(buckets[0]?.key ?? null);
  }, [activeBucket, buckets, isOpen]);

  const activeUsers: AnnouncementViewerUserDTO[] =
    buckets.find((bucket) => bucket.key === activeBucket)?.users ?? [];

  const modalTitle = announcementTitle
    ? t('dashboard:announcements.engagementTitle', {
        title: announcementTitle
      })
    : t('dashboard:announcements.engagementTitleFallback');

  const bucketLabel =
    activeBucket && isReactionBucket(activeBucket)
      ? getAnnouncementReactionEmoji(activeBucket)
      : buckets.find((bucket) => bucket.key === activeBucket)?.label;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      width="md"
      className="rounded-20px"
    >
      {isLoading || !engagement ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          {t('common:loading', { defaultValue: 'Loading...' })}
        </div>
      ) : buckets.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t('dashboard:announcements.noEngagementYet')}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {buckets.map((bucket) => (
              <button
                key={bucket.key}
                type="button"
                onClick={() => setActiveBucket(bucket.key)}
                className={clsx(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors',
                  activeBucket === bucket.key
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-muted text-foreground hover:bg-muted/80'
                )}
              >
                <span>{bucket.label}</span>
                <span className="font-semibold">{bucket.count}</span>
              </button>
            ))}
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-foreground">
              {bucketLabel} ({activeUsers.length})
            </p>
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {activeUsers.map((user) => (
                <div
                  key={user.id}
                  className="rounded-lg border border-border p-2.5"
                >
                  <p className="text-sm font-medium text-foreground">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {user.email}
                    {user.openedAt
                      ? ` · ${formatDateTime12Hour(user.openedAt)}`
                      : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default AnnouncementEngagementModal;
