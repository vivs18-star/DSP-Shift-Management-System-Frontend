import { useEffect, useRef, useState, type DragEvent } from 'react';

import { useExtractClientFromDocument } from '@api/patient';
import {
  CLIENT_DOCUMENT_ERROR_CODES,
  type ClientDocumentPrefillResult
} from '@api/types/clientDocumentPrefill.dto';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { isAxiosError } from 'axios';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatFileSize } from '@/helper';

import {
  CLIENT_DOCUMENT_ACCEPT,
  validateClientDocumentFile
} from '../utils/clientDocumentPrefill';

type CreateClientFromDocumentModalProps = {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the extraction result; the caller opens the prefilled form. */
  onExtracted: (result: ClientDocumentPrefillResult, fileName: string) => void;
  /** Continue to the regular blank create-client form. */
  onContinueBlank: () => void;
};

const UNREADABLE_CODES = new Set<string>([
  CLIENT_DOCUMENT_ERROR_CODES.UNREADABLE,
  CLIENT_DOCUMENT_ERROR_CODES.INVALID_RESPONSE
]);

const CreateClientFromDocumentModal = ({
  isOpen,
  onClose,
  onExtracted,
  onContinueBlank
}: CreateClientFromDocumentModalProps) => {
  const { t } = useTranslation('clients');
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { mutateAsync: extract, isPending } = useExtractClientFromDocument();

  useEffect(() => {
    if (!isOpen) return;
    setFile(null);
    setIsDragging(false);
    setErrorMessage(null);
  }, [isOpen]);

  const pickFile = (next: File | null | undefined) => {
    if (!next || isPending) return;
    const validationError = validateClientDocumentFile(next);
    if (validationError) {
      setFile(null);
      setErrorMessage(t(`fromDocument.fileErrors.${validationError}`));
      return;
    }
    setFile(next);
    setErrorMessage(null);
  };

  const describeError = (error: unknown): string => {
    if (isAxiosError(error)) {
      const data = error.response?.data as
        | { code?: unknown; message?: unknown }
        | undefined;
      const code = typeof data?.code === 'string' ? data.code : '';
      const message =
        typeof data?.message === 'string' && data.message.trim()
          ? data.message.trim()
          : '';
      if (code === CLIENT_DOCUMENT_ERROR_CODES.UNSUPPORTED) {
        return message || t('fromDocument.fileErrors.unsupported');
      }
      if (UNREADABLE_CODES.has(code)) {
        return message || t('fromDocument.errors.unreadable');
      }
      if (
        code === CLIENT_DOCUMENT_ERROR_CODES.UNCONFIGURED ||
        code === CLIENT_DOCUMENT_ERROR_CODES.UNAVAILABLE ||
        code === CLIENT_DOCUMENT_ERROR_CODES.TIMEOUT
      ) {
        return t('fromDocument.errors.unavailable');
      }
      if (error.response?.status === 413) {
        return t('fromDocument.fileErrors.tooLarge');
      }
      if (message) return message;
    }
    return t('fromDocument.errors.generic');
  };

  const handleExtract = async () => {
    if (!file || isPending) return;
    setErrorMessage(null);
    try {
      const result = await extract(file);
      if (!result?.fields) {
        setErrorMessage(t('fromDocument.errors.unreadable'));
        return;
      }
      onExtracted(result, file.name);
    } catch (error) {
      setErrorMessage(describeError(error));
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    pickFile(event.dataTransfer.files?.[0]);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isPending) onClose();
      }}
      title={t('fromDocument.title')}
      width="sm"
      contentClassName="p-4 sm:p-6"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            title={t('fromDocument.continueBlank')}
            onClick={onContinueBlank}
            isDisabled={isPending}
            className="rounded-xl"
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              title={t('fromDocument.cancel')}
              onClick={onClose}
              isDisabled={isPending}
              className="rounded-xl"
            />
            <Button
              type="button"
              variant="filled"
              title={
                errorMessage && file
                  ? t('fromDocument.retry')
                  : t('fromDocument.extract')
              }
              onClick={() => void handleExtract()}
              isLoading={isPending}
              isDisabled={!file || isPending}
              className="rounded-xl"
            />
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          {t('fromDocument.description')}
        </p>
        <div
          role="button"
          tabIndex={0}
          aria-label={t('fromDocument.dropzoneLabel')}
          data-testid="client-document-dropzone"
          onClick={() => !isPending && inputRef.current?.click()}
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') && !isPending) {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!isPending) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={clsx(
            'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors',
            isPending ? 'cursor-wait opacity-70' : 'cursor-pointer',
            isDragging
              ? 'border-primary bg-primary/10'
              : errorMessage
                ? 'border-red-500/60 bg-red-500/5'
                : 'border-primary/35 bg-primary/5 hover:bg-primary/10'
          )}
        >
          <Icon name="upload" className="icon-wrapper size-6 text-primary" />
          <p className="text-sm font-medium text-foreground">
            {t('fromDocument.dropzoneTitle')}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('fromDocument.dropzoneHint')}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept={CLIENT_DOCUMENT_ACCEPT}
            className="hidden"
            data-testid="client-document-input"
            onChange={(event) => {
              pickFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>

        {file ? (
          <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2">
            <Icon
              name="filetext"
              className="icon-wrapper size-5 shrink-0 text-primary"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {file.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatFileSize(file.size)}
              </p>
            </div>
          </div>
        ) : null}

        {isPending ? (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t('fromDocument.extracting')}
          </p>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-500/5 px-3 py-2 text-sm text-red-600 dark:text-red-400"
          >
            <p className="font-medium">{t('fromDocument.errorTitle')}</p>
            <p>{errorMessage}</p>
          </div>
        ) : null}

        <p className="text-xs text-muted-foreground">
          {t('fromDocument.privacyNote')}
        </p>
      </div>
    </Modal>
  );
};

export default CreateClientFromDocumentModal;
