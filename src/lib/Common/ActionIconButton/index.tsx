import type { ReactNode } from 'react';

import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import Tooltip from '@lib/Common/Tooltip';

type ActionIconButtonProps = {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  className?: string;
  isDisabled?: boolean;
};

/** Icon-only table/card action — tooltip on desktop; aria-label only on mobile/tablet. */
export function ActionIconButton({
  label,
  icon,
  onClick,
  className,
  isDisabled
}: ActionIconButtonProps) {
  const { isMobileLayout } = useResponsiveLayout();

  const button = (
    <Button
      variant="none"
      onClick={onClick}
      className={className}
      icon={icon}
      aria-label={label}
      isDisabled={isDisabled}
    />
  );

  if (isMobileLayout) {
    return <span className="inline-block">{button}</span>;
  }

  return (
    <Tooltip content={<>{label}</>} placement="top">
      <span className="inline-block">{button}</span>
    </Tooltip>
  );
}

export default ActionIconButton;
