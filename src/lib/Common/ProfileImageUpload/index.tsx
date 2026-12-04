import { useRef, useState, type ChangeEventHandler } from 'react';

import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type ProfileImageUploadCardProps = {
  title?: string;
  description?: string;
  footerNote?: string;
  previewUrl?: string | null;
  isLoading?: boolean;
  isRemoveLoading?: boolean;
  initials: string;
  uploadLabel?: string;
  changeLabel?: string;
  onSelect: ChangeEventHandler<HTMLInputElement>;
  onRemove?: () => void | Promise<void>;
  showRemove?: boolean;
  className?: string;
  accept?: string;
  removeConfirmTitle?: string;
  removeConfirmDescription?: string;
  confirmModalClassName?: string;
  fillHeight?: boolean;
  suppressTitle?: boolean;
  /** View-only: show avatar/initials without upload controls. */
  readOnly?: boolean;
};

const ProfileImageUploadCard = ({
  title,
  description,
  footerNote,
  previewUrl,
  isLoading = false,
  isRemoveLoading = false,
  initials,
  uploadLabel,
  changeLabel,
  onSelect,
  onRemove,
  showRemove = false,
  className,
  accept = 'image/png,image/jpeg,image/jpg',
  removeConfirmTitle,
  removeConfirmDescription,
  confirmModalClassName,
  fillHeight = false,
  suppressTitle = false,
  readOnly = false
}: ProfileImageUploadCardProps) => {
  const { t } = useTranslation('common');
  const inputRef = useRef<HTMLInputElement>(null);
  const [isRemoveConfirmOpen, setIsRemoveConfirmOpen] = useState(false);
  const cardTitle = title ?? t('profileImage.title');
  const actionLabel = previewUrl
    ? (changeLabel ?? t('profileImage.change'))
    : (uploadLabel ?? t('profileImage.upload'));

  const handleConfirmRemove = async () => {
    if (!onRemove) return;
    try {
      await onRemove();
      setIsRemoveConfirmOpen(false);
    } catch {
      setIsRemoveConfirmOpen(false);
    }
  };

  return (
    <>
      <div
        className={clsx(
          'rounded-xl border border-border bg-card p-5 text-foreground',
          fillHeight && 'h-full',
          className
        )}
      >
        {!readOnly ? (
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            className="sr-only"
            onChange={onSelect}
          />
        ) : null}

        <div className="flex items-start justify-between gap-3">
          <div className={clsx(!suppressTitle || description ? 'mb-4' : '')}>
            {!suppressTitle ? (
              <h4 className="text-lg font-semibold text-foreground">
                {cardTitle}
              </h4>
            ) : null}
            {description ? (
              <p className="text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-3">
            <div className="inline-flex relative">
              {showRemove && onRemove ? (
                <Icon
                  name="x"
                  strokeWidth="2"
                  className="icon-wrapper absolute top-0 right-0 z-[3] size-5 p-px stroke-error600 bg-card shadow-md rounded-full border border-border cursor-pointer"
                  onClick={() => setIsRemoveConfirmOpen(true)}
                />
              ) : null}
              <div className="flex relative size-[60px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={t('profileImage.previewAlt')}
                    className="absolute top-0 left-0 z-[2] size-full! object-cover object-center"
                  />
                ) : isLoading ? (
                  <span className="size-5 border-[3px] border-muted-foreground/40 border-l-foreground rounded-full animate-spin"></span>
                ) : (
                  <span className="text-2xl text-foreground">
                    {initials || '?'}
                  </span>
                )}
              </div>
            </div>
            {!readOnly ? (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 border border-border bg-background text-foreground hover:bg-muted py-1.5 px-2.5 rounded-lg text-xs cursor-pointer"
              >
                <Icon
                  name="cloudUpload"
                  strokeWidth="2"
                  className="icon-wrapper size-4 stroke-current"
                />
                <span className="inline-block">{actionLabel}</span>
              </button>
            ) : !previewUrl && !isLoading ? (
              <span className="text-sm text-muted-foreground">
                {t('profileImage.noPhotoUploaded')}
              </span>
            ) : null}
          </div>

          {footerNote ? (
            <p className="text-xs text-muted-foreground mt-4">{footerNote}</p>
          ) : null}
        </div>
      </div>

      <ConfirmationModal
        isOpen={isRemoveConfirmOpen}
        onClose={() => setIsRemoveConfirmOpen(false)}
        onConfirm={() => void handleConfirmRemove()}
        title={removeConfirmTitle ?? t('profileImage.removeTitle')}
        description={
          removeConfirmDescription ?? t('profileImage.removeDescription')
        }
        confirmButtonText={t('profileImage.remove')}
        cancelButtonText={t('buttons.cancel')}
        confirmButtonVariant="danger"
        isLoading={isRemoveLoading}
        iconName="trash2"
        iconContainerClassName="bg-red-50 dark:bg-red-900/30"
        iconClassName="icon-wrapper size-[60px] p-[14px] bg-[#D33A2E1A] stroke-error600 rounded-full"
        parentClassName={confirmModalClassName}
      />
    </>
  );
};

export default ProfileImageUploadCard;
