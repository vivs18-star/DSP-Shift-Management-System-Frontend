import { useEffect, useRef, useState } from 'react';

import { supportTicketsRepository } from '@api/repositories/supportTickets';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatFileSize } from '@/helper';

import {
  getPdfPreviewSrc,
  isImageAttachment,
  isPdfAttachment,
  resolveAttachmentMimeType
} from '../utils/attachmentMime';
import {
  supportTicketAccent,
  supportTicketAttachmentTileClass,
  supportTicketIconButtonClass,
  supportTicketText,
  supportTicketTextMuted
} from '../utils/ui';

import type { SupportTicketAttachment } from '@api/types/supportTickets.dto';

type SupportTicketDescriptionAttachmentsProps = {
  ticketId: string;
  attachments: SupportTicketAttachment[];
  canRemove: (attachment: SupportTicketAttachment) => boolean;
  onPreview: (attachment: SupportTicketAttachment) => void;
  onDownload: (attachment: SupportTicketAttachment) => void;
  onRemove: (attachment: SupportTicketAttachment) => void;
};

/**
 * GitHub-style attachment gallery under the Description tab: images and PDFs
 * render as full inline previews; other files fall back to a file card.
 */
export const SupportTicketDescriptionAttachments = ({
  ticketId,
  attachments,
  canRemove,
  onPreview,
  onDownload,
  onRemove
}: SupportTicketDescriptionAttachmentsProps) => {
  const { t } = useTranslation('supportTickets');

  if (attachments.length === 0) return null;

  return (
    <div className="mt-0 border-t border-border pt-4 dark:border-border/80">
      <h3 className={`mb-3 text-sm font-semibold ${supportTicketText}`}>
        {t('detail.attachments')}
        <span className={`ml-2 font-normal ${supportTicketTextMuted}`}>
          ({attachments.length})
        </span>
      </h3>
      <ul className="space-y-4">
        {attachments.map((attachment) => (
          <li key={attachment.id}>
            <DescriptionAttachmentItem
              ticketId={ticketId}
              attachment={attachment}
              canRemove={canRemove(attachment)}
              onPreview={() => onPreview(attachment)}
              onDownload={() => onDownload(attachment)}
              onRemove={() => onRemove(attachment)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};

type DescriptionAttachmentItemProps = {
  ticketId: string;
  attachment: SupportTicketAttachment;
  canRemove: boolean;
  onPreview: () => void;
  onDownload: () => void;
  onRemove: () => void;
};

const DescriptionAttachmentItem = ({
  ticketId,
  attachment,
  canRemove,
  onPreview,
  onDownload,
  onRemove
}: DescriptionAttachmentItemProps) => {
  const { t } = useTranslation('supportTickets');
  const isImage = isImageAttachment(attachment);
  const isPdf = isPdfAttachment(attachment);
  const filename = attachment.originalFilename ?? attachment.fileId;
  const mimeType = resolveAttachmentMimeType(attachment);

  return (
    <figure
      className={clsx(
        'overflow-hidden rounded-xl border border-border/70 bg-card dark:border-border/60 dark:bg-card/60',
        (isImage || isPdf) && 'shadow-sm'
      )}
    >
      <figcaption className="flex items-center gap-2 border-b border-border/60 px-3 py-2 dark:border-border/50">
        <span className={`${supportTicketAttachmentTileClass} h-7 w-7`}>
          <Icon
            name="paperclip"
            className="icon-wrapper h-3.5 w-3.5 text-current"
          />
        </span>
        <button
          type="button"
          className={`min-w-0 flex-1 truncate text-left text-sm font-medium hover:underline ${supportTicketAccent}`}
          onClick={onPreview}
          title={filename}
        >
          {filename}
        </button>
        {attachment.byteSize != null ? (
          <span className={`shrink-0 text-xs ${supportTicketTextMuted}`}>
            {formatFileSize(attachment.byteSize)}
          </span>
        ) : null}
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="none"
            className={supportTicketIconButtonClass}
            tooltip={t('detail.viewAttachment')}
            onClick={onPreview}
            icon={
              <Icon name="eye" className="icon-wrapper h-4 w-4 text-current" />
            }
          >
            <span className="sr-only">{t('detail.viewAttachment')}</span>
          </Button>
          <Button
            type="button"
            variant="none"
            className={supportTicketIconButtonClass}
            tooltip={t('detail.downloadAttachment')}
            onClick={onDownload}
            icon={
              <Icon
                name="download"
                className="icon-wrapper h-4 w-4 text-current"
              />
            }
          >
            <span className="sr-only">{t('detail.downloadAttachment')}</span>
          </Button>
          {canRemove ? (
            <Button
              type="button"
              variant="none"
              className="min-w-0 cursor-pointer rounded-lg p-1.5! text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive dark:text-foreground/70"
              tooltip={t('detail.removeAttachment')}
              onClick={onRemove}
              icon={
                <Icon
                  name="trash2"
                  className="icon-wrapper h-4 w-4 text-current"
                />
              }
            >
              <span className="sr-only">{t('detail.removeAttachment')}</span>
            </Button>
          ) : null}
        </div>
      </figcaption>

      {isImage || isPdf ? (
        <InlinePreview
          ticketId={ticketId}
          attachmentId={attachment.id}
          mimeType={mimeType}
          filename={filename}
          isImage={isImage}
          isPdf={isPdf}
          onExpand={onPreview}
        />
      ) : (
        <button
          type="button"
          className={`flex w-full cursor-pointer items-center gap-2 px-4 py-6 text-sm ${supportTicketTextMuted} hover:bg-muted/40`}
          onClick={onPreview}
        >
          <Icon name="paperclip" className="icon-wrapper h-4 w-4" />
          {t('detail.previewInModal')}
        </button>
      )}
    </figure>
  );
};

type InlinePreviewProps = {
  ticketId: string;
  attachmentId: string;
  mimeType: string | null;
  filename: string;
  isImage: boolean;
  isPdf: boolean;
  onExpand: () => void;
};

const InlinePreview = ({
  ticketId,
  attachmentId,
  mimeType,
  filename,
  isImage,
  isPdf,
  onExpand
}: InlinePreviewProps) => {
  const { t } = useTranslation(['supportTickets', 'files']);
  const objectUrlRef = useRef<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const revoke = () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };

    setLoading(true);
    setError(false);
    setUrl(null);
    revoke();

    supportTicketsRepository
      .downloadAttachmentToBlob(ticketId, attachmentId)
      .then(({ blob }) => {
        if (cancelled) return;
        const typed =
          mimeType === 'application/pdf' && blob.type !== 'application/pdf'
            ? new Blob([blob], { type: 'application/pdf' })
            : blob;
        const objectUrl = URL.createObjectURL(typed);
        objectUrlRef.current = objectUrl;
        setUrl(objectUrl);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
      revoke();
    };
  }, [attachmentId, mimeType, ticketId]);

  if (loading) {
    return (
      <div className="flex min-h-48 items-center justify-center bg-muted/20">
        <SectionLoader />
      </div>
    );
  }

  if (error || !url) {
    return (
      <button
        type="button"
        className={`flex w-full cursor-pointer items-center justify-center gap-2 px-4 py-8 text-sm ${supportTicketTextMuted} hover:bg-muted/40`}
        onClick={onExpand}
      >
        {t('files:detailModal.previewNotAvailable')}
      </button>
    );
  }

  if (isImage) {
    return (
      <button
        type="button"
        className="block w-full cursor-pointer bg-muted/10 p-2 text-left hover:bg-muted/20"
        onClick={onExpand}
        aria-label={t('detail.viewAttachment')}
      >
        <img
          src={url}
          alt={filename}
          className="mx-auto max-h-[min(70vh,560px)] w-auto max-w-full rounded-lg object-contain"
        />
      </button>
    );
  }

  if (isPdf) {
    return (
      <div className="bg-muted/10 p-2">
        <iframe
          title={filename}
          src={getPdfPreviewSrc(url)}
          className="h-[min(70vh,560px)] w-full rounded-lg border border-border/50 bg-white"
        />
      </div>
    );
  }

  return null;
};
