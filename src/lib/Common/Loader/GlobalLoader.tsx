import { createPortal } from 'react-dom';

import SectionLoader from './Spinner';

type GlobalLoaderProps = {
  isOpen: boolean;
  /** Optional status text shown under the spinner (e.g. "Submitting shift..."). */
  message?: string;
};

/**
 * Viewport-fixed fullscreen busy state. Portaled to `document.body` so it stays
 * centered even when the triggering page/modal is scrolled or transformed.
 */
const GlobalLoader = ({ isOpen, message }: GlobalLoaderProps) => {
  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-3 bg-background/60 px-6 backdrop-blur-sm"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={message || 'Loading'}
    >
      <SectionLoader
        className="!static !inset-auto !h-auto !w-auto !bg-transparent !backdrop-blur-none"
        size="h-16 w-16"
      />
      {message ? (
        <p className="max-w-sm text-center text-sm font-medium text-foreground">
          {message}
        </p>
      ) : null}
    </div>,
    document.body
  );
};

export default GlobalLoader;
