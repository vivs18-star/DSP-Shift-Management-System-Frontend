import React from 'react';

import Tooltip from '@lib/Common/Tooltip';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

export type ChipItem = {
  id: string | number;
  label: string;
};

type ChipProps = {
  label?: string | React.ReactNode;
  items?: ChipItem[];
  limit?: number;
  variant?: 'default' | 'outline';
  className?: string;
  onClick?: () => void;
};

const Chip: React.FC<ChipProps> = ({
  label,
  items,
  limit = 2,
  variant = 'default',
  className = '',
  onClick
}) => {
  const { t } = useTranslation('common');
  const baseStyles =
    'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs leading-4 font-normal';

  const variants = {
    default: 'bg-primary/20 text-primary border border-primary',
    outline: 'border border-border text-muted-foreground bg-muted'
  };

  const renderSingleChip = (
    content: React.ReactNode,
    key?: string | number,
    chipKlassName?: string
  ) => (
    <span
      key={key}
      className={classNames(
        baseStyles,
        variants[variant],
        className,
        chipKlassName,
        { 'cursor-pointer hover:opacity-80': onClick }
      )}
      onClick={onClick}
    >
      {content}
    </span>
  );

  if (items && items.length > 0) {
    const visibleItems = items.slice(0, limit);
    const hiddenItems = items.slice(limit);
    const moreCount = hiddenItems.length;

    return (
      <div className="flex flex-wrap gap-2">
        {visibleItems.map((item) => (
          <span
            key={item.id}
            className={classNames(
              baseStyles,
              'bg-muted text-muted-foreground border border-border'
            )}
          >
            {item.label == null || typeof item.label === 'object'
              ? ''
              : String(item.label)}
          </span>
        ))}
        {moreCount > 0 && (
          <Tooltip
            content={
              <div className="flex flex-col gap-1.5">
                {hiddenItems.map((item) => (
                  <span key={item.id} className="text-xs text-white">
                    {item.label == null || typeof item.label === 'object'
                      ? ''
                      : String(item.label)}
                  </span>
                ))}
              </div>
            }
          >
            <span
              className={classNames(
                baseStyles,
                'bg-muted text-muted-foreground border border-border'
              )}
            >
              {String(t('moreCount', { count: moreCount }))}
            </span>
          </Tooltip>
        )}
      </div>
    );
  }

  return renderSingleChip(label);
};

export default Chip;
