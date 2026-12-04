import {
  Children,
  cloneElement,
  isValidElement,
  type ChangeEvent,
  type ClipboardEvent,
  type ReactElement,
  type ReactNode,
  useCallback,
  useRef
} from 'react';

import { Icon } from '@lib/Common/Icon';
import Tooltip from '@lib/Common/Tooltip';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import { useSupportTicketFileDrop } from '../hooks/useSupportTicketFileDrop';
import { supportTicketComposerDropClass } from '../utils/ui';

type SupportTicketComposerAttachProps = {
  pendingFiles: File[];
  onFilesSelected: (files: File[] | FileList | null) => void;
  onRemoveFile: (index: number) => void;
  disabled?: boolean;
  /** Where the paperclip sits inside the field. Default: right. */
  attachPlacement?: 'left' | 'right';
  /** Textarea rendered inside the bordered field with the paperclip inset. */
  children: ReactNode;
};

/**
 * Wraps a reply/note textarea so the paperclip sits inside the field.
 * Pending file chips render above the field. Supports click, drag-drop, and paste.
 */
export const SupportTicketComposerAttach = ({
  pendingFiles,
  onFilesSelected,
  onRemoveFile,
  disabled = false,
  attachPlacement = 'right',
  children
}: SupportTicketComposerAttachProps) => {
  const { t } = useTranslation('supportTickets');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = useCallback(
    (files: File[]) => {
      onFilesSelected(files);
    },
    [onFilesSelected]
  );

  const { isDragOver, dropHandlers } = useSupportTicketFileDrop({
    disabled,
    onFiles: handleFiles
  });

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    onFilesSelected(event.target.files);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const child = Children.only(children);
  const field = isValidElement(child)
    ? cloneElement(
        child as ReactElement<{
          onPaste?: (event: ClipboardEvent<HTMLElement>) => void;
        }>,
        {
          onPaste: (event: ClipboardEvent<HTMLElement>) => {
            (
              child.props as {
                onPaste?: (event: ClipboardEvent<HTMLElement>) => void;
              }
            ).onPaste?.(event);
            if (!event.defaultPrevented) {
              dropHandlers.onPaste(event);
            }
          }
        }
      )
    : children;

  const isLeft = attachPlacement === 'left';

  return (
    <div className="space-y-2">
      {pendingFiles.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {pendingFiles.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-muted px-2 py-1 text-xs text-foreground"
            >
              <Icon
                name="paperclip"
                className="icon-wrapper h-3 w-3 shrink-0 text-muted-foreground"
              />
              <span className="truncate">{file.name}</span>
              <button
                type="button"
                className="shrink-0 cursor-pointer rounded p-0.5 text-muted-foreground hover:bg-card hover:text-foreground"
                aria-label={t('detail.removePendingAttachment')}
                disabled={disabled}
                onClick={() => onRemoveFile(index)}
              >
                <Icon name="close" className="icon-wrapper h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div
        className={clsx(
          'relative transition-shadow',
          supportTicketComposerDropClass(isDragOver)
        )}
        {...dropHandlers}
      >
        {/* Extra padding so typed text does not sit under the paperclip. */}
        <div
          className={clsx(
            '[&_textarea]:pb-9',
            isLeft ? '[&_textarea]:pl-11' : '[&_textarea]:pr-11'
          )}
        >
          {field}
        </div>
        {isDragOver ? (
          <div
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-dsp-cta/10 text-sm font-medium text-dsp-cta dark:bg-dsp-link/15 dark:text-dsp-link"
            aria-hidden
          >
            {t('detail.dropToAttach')}
          </div>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          disabled={disabled}
          onChange={handleFileChange}
        />
        <Tooltip content={<>{t('detail.attachFiles')}</>} placement="top">
          <span
            className={clsx(
              'absolute bottom-2 z-20 inline-flex',
              isLeft ? 'left-2' : 'right-2'
            )}
          >
            <button
              type="button"
              className={clsx(
                'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                disabled && 'pointer-events-none opacity-50'
              )}
              aria-label={t('detail.attachFiles')}
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <Icon name="paperclip" className="icon-wrapper h-4 w-4" />
            </button>
          </span>
        </Tooltip>
      </div>
    </div>
  );
};
