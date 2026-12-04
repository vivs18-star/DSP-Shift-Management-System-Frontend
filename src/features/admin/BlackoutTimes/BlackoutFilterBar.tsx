import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  EMPTY_BLACKOUT_LIST_FILTERS,
  hasBlackoutLocationFilters,
  hasBlackoutRuleFilters,
  type BlackoutActivityFilter,
  type BlackoutListFilterState
} from './blackoutListFilters';

const ACTIVITY_OPTIONS: BlackoutActivityFilter[] = [
  'all',
  'active',
  'inactive'
];

type BlackoutFilterBarProps = {
  filters: BlackoutListFilterState;
  onChange: (next: BlackoutListFilterState) => void;
  showActivity: boolean;
  clientOptions: OptionTypeGlobal[];
  countyOptions: OptionTypeGlobal[];
  cityOptions: OptionTypeGlobal[];
  schoolOptions: OptionTypeGlobal[];
};

function selectedOption(
  options: OptionTypeGlobal[],
  value: string
): OptionTypeGlobal | null {
  if (!value) return null;
  return (
    options.find((option) => option.value === value) ?? {
      value,
      label: value
    }
  );
}

export default function BlackoutFilterBar({
  filters,
  onChange,
  showActivity,
  clientOptions,
  countyOptions,
  cityOptions,
  schoolOptions
}: BlackoutFilterBarProps) {
  const { t } = useTranslation('blackoutTimes');
  const canClear = showActivity
    ? hasBlackoutRuleFilters(filters)
    : hasBlackoutLocationFilters(filters);

  const setField = (patch: Partial<BlackoutListFilterState>) => {
    onChange({ ...filters, ...patch });
  };

  return (
    <section className="rounded-lg border border-border bg-card p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-foreground">
          {t('filters.title')}
        </p>
        {canClear ? (
          <button
            type="button"
            onClick={() => onChange(EMPTY_BLACKOUT_LIST_FILTERS)}
            className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            {t('filters.clear')}
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Select
          label={t('filters.client')}
          placeholder={t('filters.allClients')}
          options={clientOptions}
          value={selectedOption(clientOptions, filters.clientId)}
          onChange={(value) =>
            setField({
              clientId: (value as OptionTypeGlobal | null)?.value ?? ''
            })
          }
          isClearable
          portalRootId="body"
        />
        <Select
          label={t('filters.county')}
          placeholder={t('filters.allCounties')}
          options={countyOptions}
          value={selectedOption(countyOptions, filters.county)}
          onChange={(value) =>
            setField({
              county: (value as OptionTypeGlobal | null)?.value ?? ''
            })
          }
          isClearable
          portalRootId="body"
        />
        <Select
          label={t('filters.city')}
          placeholder={t('filters.allCities')}
          options={cityOptions}
          value={selectedOption(cityOptions, filters.city)}
          onChange={(value) =>
            setField({
              city: (value as OptionTypeGlobal | null)?.value ?? ''
            })
          }
          isClearable
          portalRootId="body"
        />
        <Select
          label={t('filters.school')}
          placeholder={t('filters.allSchools')}
          options={schoolOptions}
          value={selectedOption(schoolOptions, filters.school)}
          onChange={(value) =>
            setField({
              school: (value as OptionTypeGlobal | null)?.value ?? ''
            })
          }
          isClearable
          portalRootId="body"
        />
      </div>

      {showActivity ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {t('filters.activity')}
          </span>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t('filters.activity')}
          >
            {ACTIVITY_OPTIONS.map((activity) => (
              <button
                key={activity}
                type="button"
                aria-pressed={filters.activity === activity}
                onClick={() => setField({ activity })}
                className={clsx(
                  'cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                  filters.activity === activity
                    ? 'bg-dsp-cta text-on-brand dark:bg-dsp-link'
                    : 'bg-card text-muted-foreground ring-1 ring-inset ring-border hover:bg-dsp-cta/8 hover:text-foreground dark:bg-card/90 dark:text-foreground/70 dark:ring-border/80 dark:hover:bg-dsp-link/10'
                )}
              >
                {t(`status.${activity}`)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
