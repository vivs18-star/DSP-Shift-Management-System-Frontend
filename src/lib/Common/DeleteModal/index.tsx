import React from 'react';

import clsx from 'clsx';

import {
  confirmationModalBodyClassName,
  confirmationModalCancelButtonClassName,
  confirmationModalConfirmDangerClassName,
  confirmationModalFooterClassName,
  confirmationModalFooterInnerClassName,
  confirmationModalIconWrapClassName,
  confirmationModalOverlayClassName,
  confirmationModalShellClassName
} from '../confirmationModalStyles';
import Icon, { IconNameType } from '../Icon';
import Modal from '../Modal';

interface DeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  description?: string;
  isLoading?: boolean;
  /** Disables confirm without the loading state, for example during a cooldown. */
  isConfirmDisabled?: boolean;
  confirmButtonText?: string;
  cancelButtonText?: string;
  confirmButtonClassName?: string;
  cancelButtonClassName?: string;
  iconName?: IconNameType;
  iconContainerClassName?: string;
  iconClassName?: string;
  confirmButtonVariant?: 'filled' | 'danger' | 'outline' | 'none';
  /** Applied to the modal overlay (e.g. `z-[110]` when stacking above another `z-[100]` dialog). */
  parentClassName?: string;
  className?: string;
}

const DeleteModal: React.FC<DeleteModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Delete Item',
  description = 'Are you sure you want to delete this item? This action cannot be undone.',
  isLoading = false,
  isConfirmDisabled = false,
  confirmButtonText = 'Delete',
  cancelButtonText = 'Go Back',
  confirmButtonClassName,
  cancelButtonClassName,
  iconName = 'trash2',
  iconContainerClassName = 'bg-red-500/10 dark:bg-red-950/30',
  iconClassName = 'icon-wrapper h-6 w-6 text-red',
  parentClassName,
  className
}) => {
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
              cancelButtonClassName,
              isLoading && 'pointer-events-none opacity-60'
            )}
          >
            {cancelButtonText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading || isConfirmDisabled}
            className={clsx(
              confirmationModalConfirmDangerClassName,
              confirmButtonClassName,
              (isLoading || isConfirmDisabled) &&
                'pointer-events-none opacity-60'
            )}
          >
            {confirmButtonText}
          </button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div
          className={clsx(
            confirmationModalIconWrapClassName,
            iconContainerClassName
          )}
        >
          <Icon strokeWidth="2" name={iconName} className={iconClassName} />
        </div>
        <div className="flex max-w-[320px] flex-col gap-2">
          <h3 className="text-lg font-semibold leading-7 text-foreground sm:text-xl">
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default DeleteModal;
