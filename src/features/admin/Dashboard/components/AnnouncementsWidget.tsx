import { useState } from 'react';

import { useGetAnnouncementsDashboardSummary } from '@api/announcements';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import AnnouncementEngagementModal from '../../Announcements/components/AnnouncementEngagementModal';
import {
  ANNOUNCEMENT_PRIORITY_TITLE_CLASS,
  getAnnouncementReactionEmoji
} from '../../Announcements/utils/announcementTokens';

import type { AnnouncementEngagementBucket } from '@api/types/announcement.dto';

type EngagementTarget = {
  announcementId: string;
  announcementTitle: string;
  bucket: AnnouncementEngagementBucket;
};

const AnnouncementsWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const perm = usePermission('ANNOUNCEMENTS');
  const { data, isLoading } = useGetAnnouncementsDashboardSummary(
    5,
    perm.canView
  );
  const [engagementTarget, setEngagementTarget] =
    useState<EngagementTarget | null>(null);

  if (!perm.canView) return null;

  const rows = data?.rows ?? [];
  if (!isLoading && rows.length === 0) return null;

  const openEngagement = (
    announcementId: string,
    announcementTitle: string,
    bucket: AnnouncementEngagementBucket
  ) => {
    setEngagementTarget({ announcementId, announcementTitle, bucket });
  };

  return (
    <>
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              📣
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('announcements.title')}
              </h3>
              <span className="text-xs text-muted-foreground">
                {t('announcements.subtitle')}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(ROUTES.ADMIN_ANNOUNCEMENTS.path)}
            className="cursor-pointer text-xs font-medium text-primary hover:underline"
          >
            {t('announcements.viewAll')}
          </button>
        </div>

        {isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t('loading')}
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <div key={row.id} className="rounded-lg border border-border p-3">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className={clsx(
                        'truncate text-sm font-semibold',
                        ANNOUNCEMENT_PRIORITY_TITLE_CLASS[row.priority]
                      )}
                    >
                      {row.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime12Hour(row.createdAt)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {t('announcements.targeted', { count: row.targetedCount })}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {row.reactionBreakdown.map((reaction) => (
                    <button
                      key={reaction.emoji}
                      type="button"
                      onClick={() =>
                        openEngagement(row.id, row.title, reaction.emoji)
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1 text-xs hover:bg-muted/80"
                    >
                      <span>
                        {getAnnouncementReactionEmoji(reaction.emoji)}
                      </span>
                      <span className="font-semibold text-foreground">
                        {reaction.count}
                      </span>
                    </button>
                  ))}

                  {row.noResponseCount > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        openEngagement(row.id, row.title, 'NO_RESPONSE')
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1 text-xs hover:bg-muted/80"
                    >
                      <span>{t('announcements.noResponse')}</span>
                      <span className="font-semibold text-foreground">
                        {row.noResponseCount}
                      </span>
                    </button>
                  ) : null}

                  {row.notOpenedCount > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        openEngagement(row.id, row.title, 'NOT_OPENED')
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1 text-xs hover:bg-muted/80"
                    >
                      <span>{t('announcements.notOpened')}</span>
                      <span className="font-semibold text-foreground">
                        {row.notOpenedCount}
                      </span>
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AnnouncementEngagementModal
        isOpen={Boolean(engagementTarget)}
        onClose={() => setEngagementTarget(null)}
        announcementId={engagementTarget?.announcementId ?? null}
        announcementTitle={engagementTarget?.announcementTitle}
        initialBucket={engagementTarget?.bucket ?? null}
      />
    </>
  );
};

export default AnnouncementsWidget;
