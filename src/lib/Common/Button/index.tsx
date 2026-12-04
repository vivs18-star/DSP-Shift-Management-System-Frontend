import React, { type ReactNode } from 'react';

import clsx from 'clsx';

export interface ButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'title' | 'disabled' | 'type' | 'ref'
> {
  isLink?: boolean;
  href?:
    | string
    | {
        pathname: string;
        query: object;
      };
  className?: string;
  title?: string;
  tooltip?: string;
  icon?: ReactNode;
  isIconFirst?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  onMouseDown?: React.MouseEventHandler<HTMLButtonElement>;
  isActive?: boolean;
  titleClassName?: string;
  type?: 'submit' | 'reset' | 'button';
  variant: 'filled' | 'outline' | 'none' | 'danger';
  isDisabled?: boolean;
  isLoading?: boolean;
  children?: ReactNode;
  buttonRef?: React.LegacyRef<HTMLButtonElement>;
  id?: string;
  parentClassName?: string;
  style?: React.CSSProperties;
  /** When set with `icon` + `title`, hides label below the `md` breakpoint. */
  iconOnlyOnMobile?: boolean;
}

export const Button = ({
  isLink = false,
  href,
  className = '',
  title,
  tooltip,
  icon = false,
  isIconFirst = false,
  variant,
  onClick,
  onMouseDown,
  isActive = false,
  titleClassName,
  type = 'button',
  isDisabled,
  isLoading = false,
  children,
  buttonRef,
  id,
  parentClassName,
  style,
  iconOnlyOnMobile = false,
  ...rest
}: ButtonProps) => {
  const classes = clsx(
    'group font-normal inline-flex items-center text-sm justify-center gap-2.5 px-4 py-3.5 leading-5 rounded cursor-pointer',
    iconOnlyOnMobile && icon && title && 'px-3! md:px-4',
    'transition-all duration-200 ease-out motion-reduce:transition-none',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
    {
      'select-none': isActive || isLoading,
      'bg-primarybtn text-white border border-primary dark:border-border hover:-translate-y-px hover:brightness-105 hover:shadow-[0_6px_16px_-6px_rgba(196,92,58,0.55)] active:translate-y-0 active:shadow-none':
        variant === 'filled',
      'border border-border text-foreground bg-card hover:border-primary/50 hover:bg-muted/40 dark:text-white dark:hover:bg-muted/30':
        variant === 'outline',
      'bg-red text-white border border-red hover:-translate-y-px hover:brightness-105 active:translate-y-0':
        variant === 'danger',
      'opacity-50 cursor-not-allowed hover:translate-y-0 hover:shadow-none hover:brightness-100':
        isDisabled || isLoading
    },
    className
  );

  if (isLink && href) return null; // Can replace this with <Link> if using Next.js

  return (
    <div className={clsx('relative', parentClassName)}>
      <button
        {...rest}
        style={style}
        onClick={onClick}
        onMouseDown={onMouseDown}
        type={type}
        id={id}
        title={tooltip}
        className={classes}
        ref={buttonRef}
        disabled={Boolean(isDisabled || isLoading)}
      >
        {children}
        {isLoading ? (
          <span
            className={clsx(
              'relative h-4 w-4 border-[3px] rounded-full block animate-spin',
              variant === 'filled' || variant === 'danger'
                ? 'border-white/30 border-b-white'
                : 'border-border border-b-card'
            )}
          />
        ) : isIconFirst && icon ? (
          <span className="inline-flex shrink-0 items-center justify-center leading-none">
            {icon}
          </span>
        ) : null}
        {!children && title && (
          <span
            className={clsx(
              iconOnlyOnMobile && 'hidden md:inline',
              titleClassName
            )}
          >
            {title}
          </span>
        )}
        {!isIconFirst && icon ? (
          <span className="inline-flex shrink-0 items-center justify-center leading-none">
            {icon}
          </span>
        ) : null}
      </button>
      {(isDisabled || isLoading) && (
        <div className="absolute inset-0 bg-transparent z-50 cursor-not-allowed"></div>
      )}
    </div>
  );
};

export default Button;
