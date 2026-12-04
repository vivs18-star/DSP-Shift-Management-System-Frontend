import type { SupportTicketAttachment } from '@api/types/supportTickets.dto';

export const guessMimeFromFilename = (filename: string): string | null => {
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

export const resolveAttachmentMimeType = (
  attachment: SupportTicketAttachment
): string | null =>
  attachment.mimeType ??
  guessMimeFromFilename(attachment.originalFilename ?? '');

export const isImageAttachment = (
  attachment: SupportTicketAttachment
): boolean =>
  resolveAttachmentMimeType(attachment)?.startsWith('image/') ?? false;

export const isPdfAttachment = (attachment: SupportTicketAttachment): boolean =>
  resolveAttachmentMimeType(attachment) === 'application/pdf';

export const getPdfPreviewSrc = (blobUrl: string) =>
  `${blobUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`;
