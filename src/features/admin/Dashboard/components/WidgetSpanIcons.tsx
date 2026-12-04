import clsx from 'clsx';

type SpanIconProps = {
  className?: string;
};

/** Left column filled — widget occupies half the row. */
export const HalfWidthIcon = ({ className }: SpanIconProps) => (
  <svg
    viewBox="0 0 16 12"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={clsx('h-4 w-4', className)}
    aria-hidden
  >
    <rect
      x="0.75"
      y="0.75"
      width="14.5"
      height="10.5"
      rx="1.25"
      stroke="currentColor"
      strokeWidth="1.25"
    />
    <rect
      x="1.5"
      y="1.5"
      width="6.25"
      height="9"
      rx="0.75"
      fill="currentColor"
    />
    <line
      x1="8.5"
      y1="1.5"
      x2="8.5"
      y2="10.5"
      stroke="currentColor"
      strokeWidth="1"
      strokeDasharray="1.5 1.5"
      opacity="0.45"
    />
  </svg>
);

/** Single bar spanning the full row. */
export const FullWidthIcon = ({ className }: SpanIconProps) => (
  <svg
    viewBox="0 0 16 12"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={clsx('h-4 w-4', className)}
    aria-hidden
  >
    <rect
      x="0.75"
      y="0.75"
      width="14.5"
      height="10.5"
      rx="1.25"
      stroke="currentColor"
      strokeWidth="1.25"
    />
    <rect x="1.5" y="1.5" width="13" height="9" rx="0.75" fill="currentColor" />
  </svg>
);
