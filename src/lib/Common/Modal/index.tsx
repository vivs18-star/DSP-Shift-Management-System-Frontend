import React, { useEffect, useRef, useState } from 'react';

import clsx from 'clsx';
import { createPortal } from 'react-dom';

import Icon from '../Icon';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  title?: string | React.ReactNode;
  /** Square back-icon control rendered to the left of the heading. */
  onBack?: () => void;
  backAriaLabel?: string;
  hideCloseButton?: boolean;
  parentClassName?: string;
  contentClassName?: string;
  footer?: React.ReactElement;
  footerClassName?: string;
  footerInnerClassName?: string;
  modalBodyRGClassName?: string;
  titleClassName?: string;
  parentTitleClassName?: string;
  parentTitleInnerClassName?: string;
  closeButtonClassName?: string;
  closeButtonIconClassName?: string;
  /** `lg` ~896px; `xl` ~1024px; `2xl` ~1178px — full DSP shift dialog. */
  width?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'custom';
  id?: string;
}

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  className,
  title,
  onBack,
  backAriaLabel = 'Back',
  hideCloseButton = false,
  parentClassName,
  contentClassName,
  footer,
  footerClassName,
  footerInnerClassName,
  modalBodyRGClassName,
  titleClassName,
  parentTitleClassName,
  parentTitleInnerClassName,
  closeButtonClassName,
  closeButtonIconClassName,
  width = 'xs',
  id = 'modal-root'
}) => {
  const [mounted, setMounted] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const currentCount = Number(document.body.dataset.modalOpenCount ?? '0');
    document.body.dataset.modalOpenCount = String(currentCount + 1);
    document.body.classList.add('modal-open');

    return () => {
      const nextCount = Number(document.body.dataset.modalOpenCount ?? '1') - 1;
      if (nextCount <= 0) {
        delete document.body.dataset.modalOpenCount;
        document.body.classList.remove('modal-open');
      } else {
        document.body.dataset.modalOpenCount = String(nextCount);
      }
    };
  }, [isOpen]);

  // Handle click outside
  // const handleBackdropClick = (e: React.MouseEvent) => {
  //   if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
  //     onClose();
  //   }
  // };

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      id={id}
      className={clsx('modalWrapperRG', parentClassName)}
      // onClick={handleBackdropClick}
    >
      <div
        ref={modalRef}
        className={clsx('modalCNWrapperRG', className, {
          // `.modalCNWrapperRG` applies `max-width: 100%` from an unlayered rule,
          // which outranks Tailwind's layered utilities, so these need `!` to win.
          'w-full': width !== 'custom',
          'sm:max-w-120.5!': width === 'xs',
          'sm:max-w-150!': width === 'sm',
          'sm:max-w-180!': width === 'md',
          'sm:max-w-4xl!': width === 'lg',
          'sm:max-w-5xl!': width === 'xl',
          'sm:max-w-294.5!': width === '2xl'
        })}
      >
        {(title || !hideCloseButton) && (
          <div className={clsx('modalHeaderRG', parentTitleClassName)}>
            <div
              className={clsx(
                'modalHeaderInnerRG flex items-center justify-between gap-3',
                !title && 'justify-end!',
                parentTitleInnerClassName
              )}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {onBack && (
                  <button
                    type="button"
                    aria-label={backAriaLabel}
                    onClick={onBack}
                    className="group inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Icon name="backarrow" className="icon-wrapper h-4 w-4" />
                  </button>
                )}
                {title &&
                  (typeof title === 'string' ? (
                    <h3
                      className={clsx(
                        'text-base sm:text-lg font-semibold leading-6 text-foreground truncate min-w-0',
                        titleClassName
                      )}
                    >
                      {title}
                    </h3>
                  ) : (
                    <div className={clsx('min-w-0 flex-1', titleClassName)}>
                      {title}
                    </div>
                  ))}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {backAriaLabel}
                  </button>
                )}
                {!hideCloseButton && (
                  <button
                    type="button"
                    aria-label="Close modal"
                    onClick={onClose}
                    className={clsx(
                      'group inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                      closeButtonClassName
                    )}
                  >
                    <Icon
                      name="x"
                      className={clsx(
                        'icon-wrapper h-4 w-4',
                        closeButtonIconClassName
                      )}
                    />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
        <div
          className={clsx(
            'modalBodyRG',
            modalBodyRGClassName,
            contentClassName
          )}
        >
          {children}
        </div>
        {footer && (
          <div className={clsx('modalFooterRG', footerClassName)}>
            <div className={clsx('modalFooterInnerRG', footerInnerClassName)}>
              {footer}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
