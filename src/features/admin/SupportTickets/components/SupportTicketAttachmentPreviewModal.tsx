import { useEffect, useRef, useState } from 'react';

import { supportTicketsRepository } from '@api/repositories/supportTickets';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatFileSize } from '@/helper';

import { supportTicketOutlineButtonClass } from '../utils/ui';

import type { SupportTicketAttachment } from '@api/types/supportTickets.dto';

type SupportTicketAttachmentPreviewModalProps = {
  ticketId: string;
  attachment: SupportTicketAttachment | null;
  isOpen: boolean;
  onClose: () => void;
};

const triggerBrowserDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
};

const guessMimeFromFilename = (filename: string): string | null => {
  const ext = filename.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'gif':
      return 'image/gif';
    case 'webp':
      return 'image/webp';
    default:
      return null;
  }
};

const resolveMimeType = (attachment: SupportTicketAttachment): string | null =>
  attachment.mimeType ??
  guessMimeFromFilename(attachment.originalFilename ?? '');

const getPdfPreviewSrc = (blobUrl: string) =>
  `${blobUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`;

export const SupportTicketAttachmentPreviewModal = ({
  ticketId,
  attachment,
  isOpen,
  onClose
}: SupportTicketAttachmentPreviewModalProps) => {
  const { t } = useTranslation(['supportTickets', 'files', 'common']);
  const previewObjectUrlRef = useRef<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const filename = attachment?.originalFilename ?? attachment?.fileId ?? '';
  const mimeType = attachment ? resolveMimeType(attachment) : null;
  const isImageMime = mimeType?.startsWith('image/') ?? false;
  const isPdfMime = mimeType === 'application/pdf';
  const shouldShowInlinePreview = isImageMime || isPdfMime;
  const isPreviewReady =
    shouldShowInlinePreview &&
    !previewLoading &&
    !previewError &&
    Boolean(previewUrl);

  useEffect(() => {
    const attachmentId = attachment?.id ?? null;
    const shouldFetch =
      Boolean(isOpen && ticketId && attachmentId) &&
      (mimeType?.startsWith('image/') || mimeType === 'application/pdf');

    const revoke = () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
        previewObjectUrlRef.current = null;
      }
    };

    if (!shouldFetch) {
      revoke();
      setPreviewUrl(null);
      setPreviewLoading(false);
      setPreviewError(false);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(false);
    revoke();
    setPreviewUrl(null);

    supportTicketsRepository
      .downloadAttachmentToBlob(ticketId, attachmentId!)
      .then(({ blob }) => {
        if (cancelled) return;
        const typed =
          mimeType === 'application/pdf' && blob.type !== 'application/pdf'
            ? new Blob([blob], { type: 'application/pdf' })
            : blob;
        const url = URL.createObjectURL(typed);
        previewObjectUrlRef.current = url;
        setPreviewUrl(url);
        setPreviewLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setPreviewError(true);
        setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
      revoke();
    };
  }, [attachment?.id, isOpen, mimeType, ticketId]);

  useEffect(() => {
    if (!isOpen) {
      setIsDownloading(false);
    }
  }, [isOpen]);

  const handleDownload = async () => {
    if (!attachment) return;
    setIsDownloading(true);
    try {
      const { blob, filename: headerFilename } =
        await supportTicketsRepository.downloadAttachmentToBlob(
          ticketId,
          attachment.id
        );
      triggerBrowserDownload(
        blob,
        headerFilename !== 'download'
          ? headerFilename
          : (attachment.originalFilename ?? 'attachment')
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const footer = (
    <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
      <Button
        variant="outline"
        title={t('common:buttons.close')}
        onClick={onClose}
        isDisabled={isDownloading}
        className={supportTicketOutlineButtonClass}
      />
      <Button
        variant="filled"
        title={t('detail.downloadAttachment')}
        onClick={() => void handleDownload()}
        icon={
          <Icon
            name="download"
            strokeWidth="2"
            className="icon-wrapper h-4 w-4 text-white"
          />
        }
        isIconFirst
        isLoading={isDownloading}
        isDisabled={!attachment || isDownloading}
        className="cursor-pointer rounded-xl"
      />
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={filename || t('detail.viewAttachment')}
      width={isPdfMime ? 'xl' : 'lg'}
      footer={footer}
      modalBodyRGClassName={clsx(
        '!p-5 md:!p-6',
        isPdfMime && isPreviewReady && '!pb-4'
      )}
    >
      {attachment ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {attachment.byteSize != null ? (
                <span>{formatFileSize(attachment.byteSize)}</span>
              ) : null}
              {attachment.uploadedBy?.name ? (
                <span>
                  {t('detail.uploadedBy', {
                    name: attachment.uploadedBy.name
                  })}
                </span>
              ) : null}
            </div>
            {isPdfMime && previewUrl ? (
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-sm text-foreground transition-colors hover:bg-muted"
                onClick={() =>
                  window.open(
                    getPdfPreviewSrc(previewUrl),
                    '_blank',
                    'noopener,noreferrer'
                  )
                }
              >
                <Icon name="eye" className="icon-wrapper h-3.5 w-3.5" />
                {t('detail.openInNewTab')}
              </button>
            ) : null}
          </div>

          <div
            className={clsx(
              'overflow-hidden rounded-lg',
              isPdfMime && isPreviewReady
                ? 'border border-border bg-card shadow-sm'
                : 'border-2 border-dashed border-border bg-muted',
              !shouldShowInlinePreview ||
                previewLoading ||
                previewError ||
                !previewUrl
                ? 'px-6 py-12 text-center'
                : isPdfMime
                  ? 'p-0'
                  : 'p-3 sm:p-4'
            )}
          >
            {!shouldShowInlinePreview && (
              <>
                <Icon
                  name="doc"
                  className="icon-wrapper mx-auto mb-3 h-16 w-16 text-muted-foreground opacity-60"
                />
                <p className="mb-1 text-sm text-muted-foreground">
                  {t('files:detailModal.previewNotAvailable')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('files:detailModal.downloadToView')}
                </p>
              </>
            )}
            {shouldShowInlinePreview && previewLoading && (
              <div className="flex justify-center py-6">
                <SectionLoader />
              </div>
            )}
            {shouldShowInlinePreview && previewError && (
              <>
                <Icon
                  name="doc"
                  className="icon-wrapper mx-auto mb-3 h-16 w-16 text-muted-foreground opacity-60"
                />
                <p className="mb-1 text-sm text-muted-foreground">
                  {t('files:detailModal.couldNotLoadPreview')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('files:detailModal.downloadToView')}
                </p>
              </>
            )}
            {shouldShowInlinePreview &&
              !previewLoading &&
              !previewError &&
              previewUrl &&
              isImageMime && (
                <div className="max-h-[min(78vh,880px)] overflow-y-auto">
                  <img
                    src={previewUrl}
                    alt={filename}
                    className="mx-auto w-full rounded-md object-contain"
                  />
                </div>
              )}
            {shouldShowInlinePreview &&
              !previewLoading &&
              !previewError &&
              previewUrl &&
              isPdfMime && (
                <div className="h-[min(78vh,880px)] w-full overflow-hidden bg-muted/20">
                  <iframe
                    title={t('files:detailModal.previewTitle', { filename })}
                    src={getPdfPreviewSrc(previewUrl)}
                    className="h-full w-full border-0 bg-card"
                  />
                </div>
              )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
};
