import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import Icon from '../Icon';

export interface FooterProps {
  contentClassName?: string;
  iconClassName?: string;
  itemClassName?: string;
  listClassName?: string;
  parentClassName?: string;
  separatorClassName?: string;
}

const Footer = ({
  contentClassName,
  iconClassName,
  itemClassName,
  listClassName,
  parentClassName,
  separatorClassName
}: FooterProps) => {
  const { t } = useTranslation('layout');

  return (
    <>
      <div
        className={clsx(
          'relative border-t border-grey200 bg-peach-50 p-5 hidden md:block dark:bg-card dark:border-base200',
          parentClassName
        )}
      >
        <ul
          className={clsx(
            'flex items-start xs:items-center md:justify-center gap-[10px] lg:gap-[20px] flex-wrap',
            listClassName
          )}
        >
          <li
            className={clsx(
              'flex items-center gap-1.5 lg:gap-2.5 w-135px xs:w-auto',
              itemClassName
            )}
          >
            <Icon
              name="shield"
              strokeWidth="2"
              className={clsx(
                iconClassName ?? 'size-[16px] text-dsp-link stroke-dsp-link'
              )}
            />
            <span
              className={clsx(
                'text-[12px]',
                contentClassName ?? 'text-base500 dark:text-[#ffffff]'
              )}
            >
              {t('hipaaReady')}
            </span>
          </li>
          <li
            className={clsx(
              'w-px self-stretch',
              separatorClassName ?? 'bg-border dark:bg-[#364153]'
            )}
          />
          <li
            className={clsx(
              'flex items-center gap-1.5 lg:gap-2.5 w-135px xs:w-auto',
              itemClassName
            )}
          >
            <Icon
              name="lock"
              strokeWidth="2"
              className={clsx(
                iconClassName ?? 'size-[16px] text-dsp-link stroke-dsp-link'
              )}
            />
            <span
              className={clsx(
                'text-[12px]',
                contentClassName ?? 'text-base500 dark:text-[#ffffff]'
              )}
            >
              {t('tlsEnforced')}
            </span>
          </li>
          <li
            className={clsx(
              'w-px self-stretch',
              separatorClassName ?? 'bg-border dark:bg-[#364153]'
            )}
          />
          <li
            className={clsx(
              'flex items-center gap-1.5 lg:gap-2.5 w-135px xs:w-auto',
              itemClassName
            )}
          >
            <Icon
              name="circlecheckbig"
              strokeWidth="2"
              className={clsx(
                iconClassName ?? 'size-[16px] text-dsp-link stroke-dsp-link'
              )}
            />
            <span
              className={clsx(
                'text-[12px]',
                contentClassName ?? 'text-base500 dark:text-[#ffffff]'
              )}
            >
              {t('auditLogging')}
            </span>
          </li>
          <li
            className={clsx(
              'w-px self-stretch',
              separatorClassName ?? 'bg-grey200 dark:bg-[#364153]'
            )}
          />
          <li
            className={clsx(
              'flex xs:items-center gap-1.5 lg:gap-2.5 w-[calc(100%-156px)] xs:w-auto',
              itemClassName
            )}
          >
            <Icon
              name="info"
              strokeWidth="2"
              className={clsx(
                iconClassName ?? 'size-[16px] text-[#51A2FF] stroke-[#51A2FF]'
              )}
            />
            <span
              className={clsx(
                'text-[12px]',
                contentClassName ?? 'text-base500 dark:text-[#ffffff]'
              )}
            >
              {t('phiSystem')}
            </span>
          </li>
        </ul>
      </div>
    </>
  );
};

export default Footer;
