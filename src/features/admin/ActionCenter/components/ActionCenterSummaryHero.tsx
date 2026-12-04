import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { actionCenterTokens } from '../utils/actionCenterTokens';

interface SummaryStat {
  label: string;
  value: number;
  icon: 'alerttriangle' | 'clock' | 'circlecheck' | 'circlecheckmark';
  iconClass: string;
  labelClass?: string;
}

interface ActionCenterSummaryHeroProps {
  title?: string;
  subtitle?: string;
  stats: SummaryStat[];
  headerAction?: React.ReactNode;
  /** When true, mobile title/subtitle are omitted (shown in page header instead). */
  suppressMobileHeading?: boolean;
}

const ActionCenterSummaryHero = ({
  title,
  subtitle,
  stats,
  headerAction,
  suppressMobileHeading = false
}: ActionCenterSummaryHeroProps) => {
  const { t } = useTranslation('actionCenter');

  const resolvedTitle = title ?? t('hero.title');
  const resolvedSubtitle = subtitle ?? t('hero.subtitle');

  return (
    <>
      {/* Mobile — stat cards; admin portal uses page header for title/subtitle */}
      <div className="mb-[20px] mt-[10px] md:hidden">
        {!suppressMobileHeading ? (
          <>
            <div className="mb-2 flex items-start justify-between gap-3">
              <p className="min-w-0 flex-1 text-[18px] font-semibold text-foreground">
                {resolvedTitle}
              </p>
              {headerAction ? (
                <div className="shrink-0">{headerAction}</div>
              ) : null}
            </div>
            <p className="mb-3 text-[12px] leading-relaxed text-muted-foreground">
              {resolvedSubtitle}
            </p>
          </>
        ) : headerAction ? (
          <div className="mb-3 flex justify-end">{headerAction}</div>
        ) : null}
        <div className={actionCenterTokens.mobileStatsRow}>
          {stats.map((tile) => (
            <div key={tile.label} className={actionCenterTokens.mobileStatTile}>
              <Icon
                name={tile.icon}
                className={clsx(
                  actionCenterTokens.mobileStatIcon,
                  tile.iconClass
                )}
              />
              <div className="min-w-0">
                <p className={actionCenterTokens.mobileStatValue}>
                  {tile.value}
                </p>
                <p
                  className={clsx(
                    actionCenterTokens.mobileStatLabel,
                    tile.labelClass
                  )}
                >
                  {tile.label}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Desktop */}
      <div className="block mb-[20px] max-md:hidden">
        {headerAction ? (
          <div className="mb-3 flex justify-end">{headerAction}</div>
        ) : null}

        <div className="p-[20px] bg-white border border-mediumDarkBorder rounded-[8px] flex items-center justify-between gap-[10px] dark:bg-base400 dark:border-base200">
          <div className="shrink-0">
            <p className="text-[18px] font-semibold text-grey500">
              {resolvedTitle}
            </p>
            <p className="text-[12px] font-normal text-grey500">
              {resolvedSubtitle}
            </p>
          </div>

          <div className="grid w-[390px] max-w-full grid-cols-3 gap-1">
            {stats.map((tile) => (
              <div
                key={tile.label}
                className={actionCenterTokens.mobileStatTile}
              >
                <Icon
                  name={tile.icon}
                  className={clsx(
                    actionCenterTokens.summaryStatIcon,
                    tile.iconClass
                  )}
                />
                <div className="min-w-0">
                  <p className={actionCenterTokens.mobileStatValue}>
                    {tile.value}
                  </p>
                  <p
                    className={clsx(
                      actionCenterTokens.mobileStatLabel,
                      tile.labelClass
                    )}
                  >
                    {tile.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export default ActionCenterSummaryHero;
