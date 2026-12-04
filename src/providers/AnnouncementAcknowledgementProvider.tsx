import { useEffect, useState } from 'react';

import {
  useAcknowledgeAnnouncement,
  useGetPendingAcknowledgements
} from '@api/announcements';
import { USER_ROLE } from '@api/types/user.dto';
import { CAPTIVE_ACK_MODAL_Z_CLASS } from '@constant/index';
import { useAnnouncementImageUrl } from '@features/admin/Announcements/hooks/useAnnouncementImageUrl';
import {
  ANNOUNCEMENT_PRIORITY_PILL_CLASS,
  ANNOUNCEMENT_PRIORITY_TITLE_CLASS
} from '@features/admin/Announcements/utils/announcementTokens';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

/**
 * Global provider for DSP require-ack announcements.
 * Shows one captive modal at a time (highest priority first).
 */
const AnnouncementAcknowledgementProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const authUser = useAppSelector(currentUser);
  const isDsp = authUser?.role?.slug === USER_ROLE.DSP;
  const { t } = useTranslation(['dsp', 'announcements']);
  const { data: pending = [], refetch } = useGetPendingAcknowledgements(isDsp);
  const current = pending[0];
  const { mutate: acknowledge, isPending } = useAcknowledgeAnnouncement();
  const [isOpen, setIsOpen] = useState(false);

  const { url: imageUrl, isLoading: isImageLoading } = useAnnouncementImageUrl(
    current?.imageUrl,
    Boolean(current?.imageFileId)
  );

  useEffect(() => {
    setIsOpen(Boolean(current));
  }, [current?.id]);

  const handleAcknowledge = () => {
    if (!current) return;
    acknowledge(current.id, {
      onSuccess: () => {
        void refetch();
      }
    });
  };

  return (
    <>
      {children}
      {current ? (
        <Modal
          isOpen={isOpen}
          onClose={() => undefined}
          hideCloseButton
          width="sm"
          parentClassName={CAPTIVE_ACK_MODAL_Z_CLASS}
          className="!rounded-2xl"
          modalBodyRGClassName="!p-6 sm:!p-8"
          footerClassName="!px-6 sm:!px-8"
          footerInnerClassName="!py-4 sm:!py-5 gap-3 w-full !justify-stretch"
          title={
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold text-foreground">
                {t('main.announcementsAcknowledgementTitle', {
                  defaultValue: 'Announcement'
                })}
              </span>
              <span
                className={clsx(
                  'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider',
                  ANNOUNCEMENT_PRIORITY_PILL_CLASS[current.priority]
                )}
              >
                {t(`announcements:priority.${current.priority}`, {
                  defaultValue: current.priority
                })}
              </span>
            </div>
          }
          footer={
            <Button
              variant="filled"
              title={t('main.announcementsAcknowledge', {
                defaultValue: 'Acknowledge'
              })}
              onClick={handleAcknowledge}
              isDisabled={isPending}
              className="w-full rounded-10px font-semibold!"
              parentClassName="min-w-0 flex-1"
            />
          }
        >
          <div className="flex flex-col gap-4">
            <h3
              className={clsx(
                'text-lg font-semibold',
                ANNOUNCEMENT_PRIORITY_TITLE_CLASS[current.priority]
              )}
            >
              {current.title}
            </h3>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
              {current.body}
            </p>
            {current.imageFileId ? (
              <div className="mt-1">
                {isImageLoading ? (
                  <div className="flex h-32 w-full items-center justify-center rounded-xl border border-border bg-muted/40 text-xs text-muted-foreground">
                    {t('announcements:form.imageLoading', {
                      defaultValue: 'Loading image preview…'
                    })}
                  </div>
                ) : imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={t('announcements:form.imagePreviewAlt', {
                      defaultValue: 'Announcement image preview'
                    })}
                    className="max-h-48 w-full rounded-xl border border-border object-cover"
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </>
  );
};

export default AnnouncementAcknowledgementProvider;
