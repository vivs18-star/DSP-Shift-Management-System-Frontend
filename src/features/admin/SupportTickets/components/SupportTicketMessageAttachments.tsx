import { Icon } from '@lib/Common/Icon';

import {
  supportTicketAttachmentTileClass,
  supportTicketText,
  supportTicketTextMuted
} from '../utils/ui';

import type { SupportTicketAttachment } from '@api/types/supportTickets.dto';

type SupportTicketMessageAttachmentsProps = {
  attachments: SupportTicketAttachment[];
  onPreview: (attachment: SupportTicketAttachment) => void;
};

/** Compact attachment chips under a conversation reply or internal note. */
export const SupportTicketMessageAttachments = ({
  attachments,
  onPreview
}: SupportTicketMessageAttachmentsProps) => {
  if (!attachments.length) return null;

  return (
    <ul className="mt-2.5 flex flex-wrap gap-1.5">
      {attachments.map((attachment) => (
        <li key={attachment.id}>
          <button
            type="button"
            className={`inline-flex max-w-56 cursor-pointer items-center gap-1.5 rounded-lg border border-border/70 bg-card/80 px-2 py-1 text-left text-xs transition-colors hover:border-dsp-cta/35 hover:bg-dsp-cta/5 dark:border-border/60 dark:hover:border-dsp-link/30 dark:hover:bg-dsp-link/8 ${supportTicketText}`}
            onClick={() => onPreview(attachment)}
          >
            <span
              className={`${supportTicketAttachmentTileClass} h-6 w-6 rounded-md`}
            >
              <Icon
                name="paperclip"
                className="icon-wrapper h-3 w-3 text-current"
              />
            </span>
            <span className="truncate">
              {attachment.originalFilename ?? attachment.fileId}
            </span>
            {attachment.byteSize != null ? (
              <span className={`shrink-0 ${supportTicketTextMuted}`}>
                {formatCompactSize(attachment.byteSize)}
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  );
};

const formatCompactSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
