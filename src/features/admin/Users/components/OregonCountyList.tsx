import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { OREGON_COUNTY_OPTIONS } from '../utils/oregonCounties';

type Props = {
  selectedCounty: string | null;
  onSelect: (countyLabel: string) => void;
  /** DSP count per county label; omitted while loading / unavailable. */
  counts?: Record<string, number>;
};

const OregonCountyList = ({ selectedCounty, onSelect, counts }: Props) => {
  const { t } = useTranslation('users');

  return (
    <section
      className="rounded-10px border border-border bg-card p-4 sm:p-5"
      aria-label={t('countyMap.countyListAria')}
    >
      <h2 className="text-sm font-semibold text-foreground mb-3">
        {t('countyMap.countyListTitle')}
      </h2>
      <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[280px] overflow-y-auto pr-1">
        {OREGON_COUNTY_OPTIONS.map(({ label, value }) => {
          const selected = selectedCounty === value;
          const count = counts?.[value];
          return (
            <li key={value}>
              <button
                type="button"
                onClick={() => onSelect(value)}
                aria-pressed={selected}
                className={clsx(
                  'flex w-full items-center justify-between gap-2 text-left text-sm rounded-lg px-2.5 py-2 border transition-colors',
                  selected
                    ? 'border-primary bg-primary/10 text-primary font-medium'
                    : 'border-border bg-background hover:bg-muted/40 text-foreground'
                )}
              >
                <span className="truncate">
                  {label.replace(/\s+County$/i, '')}
                </span>
                {typeof count === 'number' ? (
                  <span
                    className={clsx(
                      'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold',
                      count > 0
                        ? 'bg-primary/10 text-primary'
                        : 'bg-muted text-muted-foreground'
                    )}
                    aria-label={t('countyMap.dspCount', { count })}
                    title={t('countyMap.dspCount', { count })}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default OregonCountyList;
