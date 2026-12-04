import {
  cssTransition,
  toast as toastify,
  type Id,
  type ToastContent,
  type ToastOptions
} from 'react-toastify';

import './toast.css';

/**
 * Errors and warnings are rendered by a dedicated `ToastContainer` so they can
 * be centered on screen, while success/info toasts keep stacking in the corner.
 */
export const CENTER_TOAST_CONTAINER_ID = 'rg-center';

export const RgCenterTransition = cssTransition({
  enter: 'rg-toast-center-enter',
  exit: 'rg-toast-center-exit'
});

export const withCenteredContainer = <TData = unknown>(
  options?: ToastOptions<TData>
): ToastOptions<TData> => ({
  transition: RgCenterTransition,
  ...options,
  containerId: CENTER_TOAST_CONTAINER_ID
});

type ToastFn = <TData = unknown>(
  content: ToastContent<TData>,
  options?: ToastOptions<TData>
) => Id;

const centered =
  (fn: ToastFn) =>
  <TData = unknown>(
    content: ToastContent<TData>,
    options?: ToastOptions<TData>
  ): Id =>
    fn(content, withCenteredContainer(options));

function callToast<TData = unknown>(
  content: ToastContent<TData>,
  options?: ToastOptions<TData>
): Id {
  return toastify(content, options);
}

/**
 * Success toasts are disabled platform-wide; keep API for call sites.
 * `SAVED_ON_DEVICE` renders through `toast.info`, so offline saves still show.
 */
const noopSuccessToast: ToastFn = () => '' as Id;

/**
 * Drop-in replacement for react-toastify's `toast`. Identical API, except that
 * `error`, `warning` and `warn` are routed to the centered container.
 */
export const toast = Object.assign(callToast, toastify, {
  error: centered(toastify.error),
  warning: centered(toastify.warning),
  warn: centered(toastify.warning),
  success: noopSuccessToast
});
