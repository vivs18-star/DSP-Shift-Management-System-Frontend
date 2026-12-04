import type { ButtonHTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

type DspPrimaryButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  icon?: ReactNode;
  variant?: 'primary' | 'outline';
  fullWidth?: boolean;
};

const DspPrimaryButton = ({
  children,
  icon,
  variant = 'primary',
  fullWidth,
  className,
  type = 'button',
  ...rest
}: DspPrimaryButtonProps) => (
  <button
    type={type}
    className={clsx(
      'group inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-base font-medium',
      'transition-all duration-200 ease-out motion-reduce:transition-none',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none',
      fullWidth && 'w-full',
      variant === 'primary'
        ? 'bg-dsp-cta text-on-brand shadow-[0_2px_8px_-3px_rgba(196,92,58,0.5)] hover:bg-primary-light hover:-translate-y-px hover:shadow-[0_6px_16px_-6px_rgba(196,92,58,0.6)] active:translate-y-0 active:shadow-none'
        : 'border border-border bg-card text-foreground hover:border-dsp-cta/50 hover:bg-muted/60',
      className
    )}
    {...rest}
  >
    <span>{children}</span>
    {icon}
  </button>
);

export default DspPrimaryButton;
