import { useLayoutEffect, useRef, useState } from 'react';

import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';

type TruncatedTextWithTooltipProps = {
  text?: string | null;
  emptyLabel?: string;
  maxWidthClass?: string;
  className?: string;
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'auto';
};

const TruncatedTextWithTooltip = ({
  text,
  emptyLabel = '—',
  maxWidthClass = 'max-w-[220px]',
  className,
  placement = 'top'
}: TruncatedTextWithTooltipProps) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);
  const display = text?.trim() ? text.trim() : emptyLabel;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setIsTruncated(el.scrollWidth > el.clientWidth);
  }, [display]);

  return (
    <Tooltip
      disable={!isTruncated || display === emptyLabel}
      placement={placement}
      content={
        <span className="block max-w-md whitespace-normal break-words text-left">
          {display}
        </span>
      }
    >
      <span
        ref={ref}
        className={clsx('block min-w-0 truncate', maxWidthClass, className)}
      >
        {display}
      </span>
    </Tooltip>
  );
};

export default TruncatedTextWithTooltip;
