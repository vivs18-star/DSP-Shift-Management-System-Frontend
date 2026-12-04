import Button, { type ButtonProps } from '@lib/Common/Button';
import clsx from 'clsx';

import {
  authMobilePrimaryButtonClassName,
  authMobilePrimaryButtonParentClassName
} from './authMobileStyles';
import {
  authPrimaryButtonBaseClassName,
  authPrimaryButtonClassName,
  authPrimaryButtonStyle
} from './authStyles';

type AuthPrimaryButtonProps = Omit<ButtonProps, 'variant'> & {
  compact?: boolean;
  variant?: ButtonProps['variant'];
};

const AuthPrimaryButton = ({
  className,
  compact = false,
  parentClassName,
  titleClassName,
  style,
  variant = 'filled',
  ...props
}: AuthPrimaryButtonProps) => {
  return (
    <>
      <Button
        variant={variant}
        parentClassName={clsx(
          !compact && authMobilePrimaryButtonParentClassName,
          parentClassName
        )}
        titleClassName={clsx(!compact && '', titleClassName)}
        className={clsx(
          compact ? authPrimaryButtonBaseClassName : authPrimaryButtonClassName,
          !compact && authMobilePrimaryButtonClassName,
          className
        )}
        style={{ ...authPrimaryButtonStyle, ...style }}
        {...props}
      />
    </>
  );
};

export default AuthPrimaryButton;
