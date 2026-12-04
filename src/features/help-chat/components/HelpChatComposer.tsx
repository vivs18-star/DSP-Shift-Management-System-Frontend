import { FormEvent, KeyboardEvent, useCallback, useRef, useState } from 'react';

import Icon from '@lib/Common/Icon';
import { showCustomToast } from '@lib/Common/Toast';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type HelpChatComposerProps = {
  onSend: (message: string, files?: File[]) => Promise<void>;
  onRequestLiveSupport?: (message?: string, files?: File[]) => Promise<void>;
  showLiveSupport?: boolean;
  disabled?: boolean;
  isSending?: boolean;
  placeholder?: string;
};

/** Above the drawer portal (z-[10001]) so tooltips are not covered by it. */
const TOOLTIP_Z_INDEX = 10002;

const HelpChatSpinner = () => (
  <span
    className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-text-secondary/25 border-t-text-secondary"
    aria-hidden
  />
);

const HelpChatComposer = ({
  onSend,
  onRequestLiveSupport,
  showLiveSupport = false,
  disabled = false,
  isSending = false,
  placeholder
}: HelpChatComposerProps) => {
  const { t } = useTranslation('helpChat');
  const [message, setMessage] = useState('');
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const submitMessage = useCallback(async () => {
    const trimmed = message.trim();
    const files = pendingFiles;
    if ((!trimmed && files.length === 0) || disabled || isSending) {
      return;
    }

    setMessage('');
    setPendingFiles([]);

    try {
      await onSend(trimmed, files);
    } catch (error) {
      // Put the attachments back so a failure does not force a re-pick. The
      // help chat mutations opt out of toasts, so surface the failure here.
      setPendingFiles(files);
      setMessage(trimmed);
      showCustomToast(t('sendError'), 'ERROR');
      console.error('[HelpChat] Failed to send message', error);
    }
  }, [disabled, isSending, message, onSend, pendingFiles, t]);

  const handleLiveSupport = useCallback(async () => {
    if (!onRequestLiveSupport || disabled || isSending) {
      return;
    }

    const trimmed = message.trim();
    const files = pendingFiles;
    setMessage('');
    setPendingFiles([]);

    try {
      await onRequestLiveSupport(
        trimmed || t('liveSupportDefaultMessage'),
        files
      );
    } catch (error) {
      setPendingFiles(files);
      setMessage(trimmed);
      showCustomToast(t('liveSupportError'), 'ERROR');
      console.error('[HelpChat] Failed to request live support', error);
    }
  }, [disabled, isSending, message, onRequestLiveSupport, pendingFiles, t]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitMessage();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submitMessage();
    }
  };

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList?.length) return;
    setPendingFiles((current) =>
      [...current, ...Array.from(fileList)].slice(0, 10)
    );
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const canSend =
    (Boolean(message.trim()) || pendingFiles.length > 0) &&
    !disabled &&
    !isSending;
  const canRequestLiveSupport =
    showLiveSupport && Boolean(onRequestLiveSupport) && !disabled && !isSending;
  // Available in live mode too, where files attach to the existing ticket.
  const canAttach = !disabled && !isSending;

  return (
    <form onSubmit={handleSubmit}>
      {pendingFiles.length > 0 ? (
        <ul className="mb-2 flex flex-wrap gap-1.5 px-1">
          {pendingFiles.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-surface-secondary px-2.5 py-1 text-xs text-text"
            >
              <span className="truncate">{file.name}</span>
              <button
                type="button"
                className="shrink-0 text-text-secondary hover:text-text"
                aria-label={t('removeAttachment')}
                onClick={() =>
                  setPendingFiles((current) =>
                    current.filter((_, i) => i !== index)
                  )
                }
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div
        className={clsx(
          'flex items-center gap-2 rounded-2xl border border-border px-3 py-2 transition-colors',
          isSending ? 'bg-surface-secondary' : 'bg-card'
        )}
      >
        {isSending ? (
          <div className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 px-1 text-sm text-text-secondary">
            <HelpChatSpinner />
            <span className="font-medium">{t('responding')}</span>
          </div>
        ) : (
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder ?? t('composerPlaceholder')}
            rows={1}
            disabled={disabled}
            className="max-h-24 min-h-10 min-w-0 flex-1 resize-none border-0 bg-transparent py-2 text-sm leading-5 text-text placeholder:text-text-secondary focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
          />
        )}

        {canAttach ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.png,.jpg,.jpeg,.webp,.gif"
              multiple
              className="hidden"
              onChange={(event) => handleFilesSelected(event.target.files)}
            />
            <Tooltip
              content={<>{t('attachFiles')}</>}
              placement="top"
              zIndex={TOOLTIP_Z_INDEX}
            >
              <span className="inline-flex shrink-0">
                <button
                  type="button"
                  aria-label={t('attachFiles')}
                  disabled={!canAttach}
                  onClick={() => fileInputRef.current?.click()}
                  className={clsx(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors',
                    canAttach
                      ? 'cursor-pointer text-text-secondary hover:bg-muted hover:text-text'
                      : 'cursor-not-allowed text-muted-foreground'
                  )}
                >
                  <Icon name="paperclip" className="h-4 w-4" />
                </button>
              </span>
            </Tooltip>
          </>
        ) : null}

        {showLiveSupport && (
          <Tooltip
            content={<>{t('liveSupport')}</>}
            placement="top"
            zIndex={TOOLTIP_Z_INDEX}
          >
            <span className="inline-flex shrink-0">
              <button
                type="button"
                aria-label={t('liveSupportAriaLabel')}
                disabled={!canRequestLiveSupport}
                onClick={() => {
                  void handleLiveSupport();
                }}
                className={clsx(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors',
                  canRequestLiveSupport
                    ? 'cursor-pointer text-primary hover:bg-primary/10 dark:text-success700 dark:hover:bg-success700/20'
                    : 'cursor-not-allowed text-muted-foreground'
                )}
              >
                <Icon name="supportticket" className="h-4 w-4" />
              </button>
            </span>
          </Tooltip>
        )}

        <button
          type="submit"
          aria-label={t('sendMessage')}
          disabled={!canSend}
          className={clsx(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors',
            canSend
              ? 'cursor-pointer bg-primary text-white hover:bg-primary/90 dark:bg-success700'
              : 'cursor-not-allowed bg-muted text-muted-foreground'
          )}
        >
          <Icon name="sendplane" className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
};

export default HelpChatComposer;
