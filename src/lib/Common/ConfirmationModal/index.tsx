import React from 'react';

import clsx from 'clsx';

import {
  confirmationModalBodyClassName,
  confirmationModalCancelButtonClassName,
  confirmationModalConfirmDangerClassName,
  confirmationModalConfirmPrimaryClassName,
  confirmationModalFooterClassName,
  confirmationModalFooterInnerClassName,
  confirmationModalIconWrapClassName,
  confirmationModalOverlayClassName,
  confirmationModalShellClassName
} from '../confirmationModalStyles';
import Icon, { IconNameType } from '../Icon';
import Modal from '../Modal';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  description?: string;
  isLoading?: boolean;
  confirmButtonText?: string;
  cancelButtonText?: string;
  confirmButtonClassName?: string;
  iconName?: IconNameType;
  iconContainerClassName?: string;
  iconClassName?: string;
  confirmButtonVariant?: 'filled' | 'danger' | 'outline' | 'none';
  /** Applied to the modal overlay (e.g. `z-[110]` when stacking above another `z-[100]` dialog). */
  parentClassName?: string;
  className?: string;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  description = 'Are you sure you want to proceed? This action may not be reversible.',
  isLoading = false,
  confirmButtonText = 'Confirm',
  cancelButtonText = 'Cancel',
  confirmButtonClassName,
  iconName,
  iconContainerClassName,
  iconClassName,
  confirmButtonVariant = 'filled',
  parentClassName,
  className
}) => {
  const isDanger = confirmButtonVariant === 'danger';
  const resolvedIconContainerClassName =
    iconContainerClassName ??
    (isDanger
      ? 'bg-red-500/10 dark:bg-red-950/30'
      : 'bg-dsp-cta/15 dark:bg-success700/15');
  const resolvedIconClassName =
    iconClassName ??
    (isDanger
      ? 'icon-wrapper h-6 w-6 text-red'
      : 'icon-wrapper h-6 w-6 text-dsp-cta dark:text-dsp-cta');
  const resolvedConfirmButtonClassName = clsx(
    isDanger
      ? confirmationModalConfirmDangerClassName
      : confirmationModalConfirmPrimaryClassName,
    confirmButtonClassName
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      hideCloseButton
      width="custom"
      parentClassName={clsx(confirmationModalOverlayClassName, parentClassName)}
      className={clsx(confirmationModalShellClassName, className)}
      modalBodyRGClassName={confirmationModalBodyClassName}
      footerClassName={confirmationModalFooterClassName}
      footerInnerClassName={confirmationModalFooterInnerClassName}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className={clsx(
              confirmationModalCancelButtonClassName,
              isLoading && 'pointer-events-none opacity-60'
            )}
          >
            {cancelButtonText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={clsx(
              resolvedConfirmButtonClassName,
              isLoading && 'pointer-events-none opacity-60'
            )}
          >
            {confirmButtonText}
          </button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        {iconName ? (
          <div
            className={clsx(
              confirmationModalIconWrapClassName,
              resolvedIconContainerClassName
            )}
          >
            <Icon
              name={iconName}
              strokeWidth="2"
              className={resolvedIconClassName}
            />
          </div>
        ) : null}
        <div className="flex max-w-[320px] flex-col gap-2">
          <h3 className="text-lg font-semibold leading-7 text-foreground sm:text-xl">
            {title}
          </h3>
          {description ? (
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {description}
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmationModal;
