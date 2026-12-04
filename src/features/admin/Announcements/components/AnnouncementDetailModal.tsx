import { useState } from 'react';

import {
  useAddAnnouncementComment,
  useGetAnnouncementById,
  useGetAnnouncementComments,
  useGetAnnouncementReactions,
  useGetAnnouncementViewers
} from '@api/announcements';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import { useAnnouncementImageUrl } from '../hooks/useAnnouncementImageUrl';
import {
  ANNOUNCEMENT_PRIORITY_PILL_CLASS,
  ANNOUNCEMENT_PRIORITY_TITLE_CLASS,
  getAnnouncementReactionEmoji
} from '../utils/announcementTokens';

import AnnouncementEngagementModal from './AnnouncementEngagementModal';
import AnnouncementStatusPill from './AnnouncementStatusPill';

import type {
  AnnouncementEngagementBucket,
  AnnouncementReactionEmoji
} from '@api/types/announcement.dto';

interface AnnouncementDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  announcementId: string | null;
}

type DetailTab = 'overview' | 'viewers' | 'comments';

const AnnouncementDetailModal: React.FC<AnnouncementDetailModalProps> = ({
  isOpen,
  onClose,
  announcementId
}) => {
  const { t } = useTranslation(['announcements', 'common']);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [commentDraft, setCommentDraft] = useState('');
  const [selectedEmoji, setSelectedEmoji] =
    useState<AnnouncementReactionEmoji | null>(null);
  const [engagementBucket, setEngagementBucket] =
    useState<AnnouncementEngagementBucket | null>(null);

  const id = announcementId || '';
  const { data: detail, isLoading: isLoadingDetail } = useGetAnnouncementById(
    id,
    isOpen
  );
  const { url: imageUrl, isLoading: isImageLoading } = useAnnouncementImageUrl(
    detail?.imageUrl,
    Boolean(detail?.imageFileId)
  );
  const { data: viewers, isLoading: isLoadingViewers } =
    useGetAnnouncementViewers(id, isOpen && activeTab === 'viewers');
  const { data: reactionLists, isLoading: isLoadingReactions } =
    useGetAnnouncementReactions(
      id,
      isOpen && activeTab === 'overview' && Boolean(selectedEmoji)
    );
  const { data: comments, isLoading: isLoadingComments } =
    useGetAnnouncementComments(id, isOpen && activeTab === 'comments');
  const { mutateAsync: addComment, isPending: isAddingComment } =
    useAddAnnouncementComment(id);

  const handleClose = () => {
    setActiveTab('overview');
    setCommentDraft('');
    setSelectedEmoji(null);
    setEngagementBucket(null);
    onClose();
  };

  const reactionBreakdown = detail?.reactionBreakdown ?? [];
  const requiresAck = Boolean(detail?.requireAcknowledgement);
  const viewersRequireAck = Boolean(viewers?.requireAcknowledgement);
  const openedLabel = requiresAck
    ? t('detail.acknowledged')
    : t('detail.opened');
  const pendingLabel = requiresAck
    ? t('detail.pendingAcknowledgement')
    : t('detail.pending');
  const viewersTabLabel = requiresAck
    ? t('detail.tabViewersAck')
    : t('detail.tabViewers');
  const selectedReactionGroup = selectedEmoji
    ? reactionLists?.groups.find((group) => group.emoji === selectedEmoji)
    : undefined;

  const handleAddComment = async () => {
    const body = commentDraft.trim();
    if (!body) return;
    try {
      await addComment(body);
      setCommentDraft('');
    } catch (error) {
      console.error('Error adding comment:', error);
    }
  };

  const tabs: { key: DetailTab; label: string }[] = [
    { key: 'overview', label: t('detail.tabOverview') },
    { key: 'viewers', label: viewersTabLabel },
    { key: 'comments', label: t('detail.tabComments') }
  ];

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        title={t('detail.title')}
        width="md"
        className="rounded-20px"
      >
        {isLoadingDetail || !detail ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            {t('common:loading', { defaultValue: 'Loading...' })}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={clsx(
                    'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider',
                    ANNOUNCEMENT_PRIORITY_PILL_CLASS[detail.priority]
                  )}
                >
                  {t(`priority.${detail.priority}`, {
                    defaultValue: detail.priority
                  })}
                </span>
                <AnnouncementStatusPill expiresAt={detail.expiresAt} />
                {requiresAck ? (
                  <span className="text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider bg-primary/10 text-primary border border-primary/30">
                    {t('detail.requireAcknowledgementBadge')}
                  </span>
                ) : null}
              </div>
              <h3
                className={clsx(
                  'text-lg font-semibold mt-2',
                  ANNOUNCEMENT_PRIORITY_TITLE_CLASS[detail.priority]
                )}
              >
                {detail.title}
              </h3>
              <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">
                {detail.body}
              </p>
              {detail.imageFileId ? (
                <div className="mt-3">
                  {isImageLoading ? (
                    <div className="flex h-20 w-1/2 items-center justify-center rounded-xl border border-border bg-muted/40 text-xs text-muted-foreground">
                      {t('form.imageLoading', {
                        defaultValue: 'Loading image preview…'
                      })}
                    </div>
                  ) : imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={t('form.imagePreviewAlt', {
                        defaultValue: 'Announcement image preview'
                      })}
                      className="h-auto max-h-40 w-1/2 rounded-xl border border-border object-cover"
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {t('form.existingImageLoadFailed', {
                        defaultValue:
                          'Image is attached but preview could not be loaded.'
                      })}
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-0 border-b border-border">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={clsx(
                    'px-4 py-2 text-sm font-medium cursor-pointer border-b-2 -mb-px transition-colors',
                    activeTab === tab.key
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'overview' && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border p-3 text-center">
                    <p className="text-xl font-semibold text-foreground">
                      {detail.targetedCount}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {t('detail.targeted')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border p-3 text-center">
                    <p className="text-xl font-semibold text-green-600 dark:text-green-400">
                      {detail.openedCount}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {openedLabel}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border p-3 text-center">
                    <button
                      type="button"
                      onClick={() => setEngagementBucket('NOT_OPENED')}
                      className="w-full"
                    >
                      <p className="text-xl font-semibold text-orange-500">
                        {detail.pendingCount}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {pendingLabel}
                      </p>
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold text-foreground mb-2">
                    {t('detail.reactions')}
                  </p>
                  {reactionBreakdown.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t('detail.noReactions')}
                    </p>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground mb-2">
                        {t('detail.clickReactionToSeeWho')}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {reactionBreakdown.map((r) => {
                          const isSelected = selectedEmoji === r.emoji;
                          return (
                            <button
                              key={r.emoji}
                              type="button"
                              aria-pressed={isSelected}
                              aria-label={t('detail.viewReactorsFor', {
                                emoji: getAnnouncementReactionEmoji(r.emoji),
                                count: r.count
                              })}
                              onClick={() =>
                                setSelectedEmoji(isSelected ? null : r.emoji)
                              }
                              className={clsx(
                                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm',
                                'border transition-colors cursor-pointer',
                                isSelected
                                  ? 'border-primary bg-primary/10 text-foreground'
                                  : 'border-transparent bg-muted hover:bg-muted/80'
                              )}
                            >
                              <span>
                                {getAnnouncementReactionEmoji(r.emoji)}
                              </span>
                              <span className="font-medium text-foreground">
                                {r.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {selectedEmoji ? (
                        <div className="scrollbar-dsp mt-3 flex max-h-48 flex-col gap-2 overflow-y-auto pr-1">
                          <p className="text-sm font-medium text-foreground sticky top-0 bg-card">
                            {t('detail.reactedWith', {
                              emoji:
                                getAnnouncementReactionEmoji(selectedEmoji),
                              count: selectedReactionGroup?.count ?? 0
                            })}
                          </p>
                          {isLoadingReactions ? (
                            <p className="text-sm text-muted-foreground">
                              {t('common:loading', {
                                defaultValue: 'Loading...'
                              })}
                            </p>
                          ) : selectedReactionGroup?.users.length ? (
                            selectedReactionGroup.users.map((u) => (
                              <div
                                key={u.id}
                                className="rounded-lg border border-border p-2.5"
                              >
                                <p className="text-sm font-medium text-foreground">
                                  {u.firstName} {u.lastName}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {u.email}
                                  {u.reactedAt
                                    ? ` · ${formatDateTime12Hour(u.reactedAt)}`
                                    : ''}
                                </p>
                              </div>
                            ))
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              {t('detail.noneYet')}
                            </p>
                          )}
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'viewers' && (
              <div className="grid grid-cols-2 gap-4 max-h-80">
                <div className="scrollbar-dsp flex flex-col gap-2 overflow-y-auto pr-1">
                  <p className="text-sm font-semibold text-green-600 dark:text-green-400 sticky top-0 bg-card">
                    {viewersRequireAck
                      ? t('detail.acknowledged')
                      : t('detail.opened')}{' '}
                    ({viewers?.opened?.length ?? 0})
                  </p>
                  {isLoadingViewers ? (
                    <p className="text-sm text-muted-foreground">
                      {t('common:loading', { defaultValue: 'Loading...' })}
                    </p>
                  ) : viewers?.opened?.length ? (
                    viewers.opened.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-lg border border-border p-2.5"
                      >
                        <p className="text-sm font-medium text-foreground">
                          {u.firstName} {u.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {u.email}
                          {(viewersRequireAck ? u.acknowledgedAt : u.openedAt)
                            ? ` · ${formatDateTime12Hour(
                                (viewersRequireAck
                                  ? u.acknowledgedAt
                                  : u.openedAt) as string
                              )}`
                            : ''}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t('detail.noneYet')}
                    </p>
                  )}
                </div>
                <div className="scrollbar-dsp flex flex-col gap-2 overflow-y-auto pr-1">
                  <p className="text-sm font-semibold text-orange-500 sticky top-0 bg-card">
                    {viewersRequireAck
                      ? t('detail.pendingAcknowledgement')
                      : t('detail.pending')}{' '}
                    ({viewers?.pending?.length ?? 0})
                  </p>
                  {isLoadingViewers ? (
                    <p className="text-sm text-muted-foreground">
                      {t('common:loading', { defaultValue: 'Loading...' })}
                    </p>
                  ) : viewers?.pending?.length ? (
                    viewers.pending.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-lg border border-border p-2.5"
                      >
                        <p className="text-sm font-medium text-foreground">
                          {u.firstName} {u.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {u.email}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t('detail.noneYet')}
                    </p>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'comments' && (
              <div className="flex flex-col gap-4">
                <div className="scrollbar-dsp flex flex-col gap-3 max-h-64 overflow-y-auto pr-1">
                  {isLoadingComments ? (
                    <p className="text-sm text-muted-foreground">
                      {t('common:loading', { defaultValue: 'Loading...' })}
                    </p>
                  ) : comments?.length ? (
                    comments.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-border p-3"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-foreground">
                            {c.author
                              ? `${c.author.firstName} ${c.author.lastName}`
                              : t('detail.unknownAuthor')}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime12Hour(c.createdAt)}
                          </p>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">
                          {c.body}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t('detail.noComments')}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <TextArea
                    placeholder={t('detail.addCommentPlaceholder')}
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    rows={2}
                  />
                  <Button
                    variant="filled"
                    title={t('detail.postComment')}
                    isLoading={isAddingComment}
                    isDisabled={isAddingComment || !commentDraft.trim()}
                    onClick={handleAddComment}
                    className="self-end rounded-xl font-bold! px-6!"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <AnnouncementEngagementModal
        isOpen={Boolean(engagementBucket && announcementId)}
        onClose={() => setEngagementBucket(null)}
        announcementId={announcementId}
        announcementTitle={detail?.title}
        initialBucket={engagementBucket}
      />
    </>
  );
};

export default AnnouncementDetailModal;
