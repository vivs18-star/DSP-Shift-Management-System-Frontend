import clsx from 'clsx';

import Icon, { IconNameType } from '../Icon';

export interface DropdownOption {
  label: string;
  icon?: IconNameType;
  onClick?: () => void;
  iconClassName?: string;
  parentClassName?: string;
  className?: string;
}

export interface RowDropdownListProps {
  options: DropdownOption[];
  parentClassName?: string;
}

const RowDropdownList = ({
  options,
  parentClassName
}: RowDropdownListProps) => {
  return (
    <ul
      className={clsx(
        'flex flex-col min-w-32 rounded-10px overflow-hidden',
        parentClassName
      )}
    >
      {options.map((option, index) => (
        <li
          key={index}
          onClick={option.onClick}
          className={clsx(
            'px-4 py-2.5 hover:bg-primary/20 cursor-pointer flex items-center gap-2.5',
            option.parentClassName
          )}
        >
          {option.icon && (
            <div className="w-5">
              <Icon
                name={option.icon}
                className={clsx('', option.iconClassName)}
              />
            </div>
          )}
          <span
            className={clsx(
              'text-foreground text-sm font-medium block',
              option.className
            )}
          >
            {option.label}
          </span>
        </li>
      ))}
    </ul>
  );
};

export default RowDropdownList;
