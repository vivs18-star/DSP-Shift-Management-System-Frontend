import { cssTransition } from 'react-toastify';

import CustomToast, { type ToastType } from './CustomToast';
import { CENTER_TOAST_CONTAINER_ID, RgCenterTransition, toast } from './toast';
import './toast.css';

const RgTransition = cssTransition({
  enter: 'rg-toast-enter',
  exit: 'rg-toast-exit'
});

/** Errors and warnings are centered on screen so they can't be missed. */
const isCenteredType = (type: ToastType) =>
  type === 'ERROR' || type === 'WARNING';

/**
 * Show a custom RiverGrand-styled toast notification.
 *
 * @param message - The message string to display.
 * @param type    - Toast variant (defaults to 'SUCCESS')
 */
export const showCustomToast = (
  message: string,
  type: ToastType = 'SUCCESS'
) => {
  const toastFn =
    type === 'ERROR'
      ? toast.error
      : type === 'WARNING'
        ? toast.warning
        : type === 'INFO' || type === 'SAVED_ON_DEVICE'
          ? toast.info
          : toast.success;

  const centered = isCenteredType(type);

  toastFn(
    ({ closeToast }) => (
      <CustomToast message={message} type={type} closeToast={closeToast} />
    ),
    {
      className: `Toastify__toast--rg-custom rg-toast-type--${type}`,
      transition: centered ? RgCenterTransition : RgTransition,
      containerId: centered ? CENTER_TOAST_CONTAINER_ID : undefined,
      // Validation runs on several paths that can fire the same message in one
      // go; keying by content collapses those into a single centered toast.
      toastId: centered ? `${type}:${message}` : undefined,
      icon: false,
      closeButton: false,
      autoClose: 5000
    }
  );
};

export { CustomToast };
export type { ToastType };
