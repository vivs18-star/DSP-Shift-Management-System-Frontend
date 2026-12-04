import { type ShiftTimeScope } from '@features/Caregiver/HomeVisits/utils/shiftListFilters';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

const TIME_SCOPE_OPTIONS: ShiftTimeScope[] = ['all', 'past', 'future'];

type DspShiftTimeScopeToggleProps = {
  value: ShiftTimeScope;
  onChange: (value: ShiftTimeScope) => void;
};

const DspShiftTimeScopeToggle = ({
  value,
  onChange
}: DspShiftTimeScopeToggleProps) => {
  const { t } = useTranslation('dsp');

  return (
    <div
      role="radiogroup"
      aria-label={t('shifts.filters.timeScope')}
      className="mb-[16px] inline-flex w-full rounded-[8px] border border-mediumDarkBorder bg-grey100 p-[3px] sm:w-auto dark:border-base200 dark:bg-base500"
    >
      {TIME_SCOPE_OPTIONS.map((option) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option)}
            className={clsx(
              'min-h-[32px] flex-1 cursor-pointer rounded-[6px] px-[16px] py-[4px] text-[12px] sm:flex-none',
              selected
                ? 'bg-dsp-cta font-semibold text-on-brand dark:bg-dsp-link'
                : 'font-medium text-grey500 hover:bg-white/70 dark:hover:bg-base400'
            )}
          >
            {t(`shifts.filters.timeScopes.${option}`)}
          </button>
        );
      })}
    </div>
  );
};

export default DspShiftTimeScopeToggle;
