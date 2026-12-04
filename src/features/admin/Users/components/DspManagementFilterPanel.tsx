import { useEffect, useMemo, useRef } from 'react';

import Button from '@lib/Common/Button';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';
import { MultiValue, SingleValue } from 'react-select';

import { OREGON_COUNTY_OPTIONS } from '../utils/oregonCounties';

import type { DspManagementFilterValues } from './DspManagementFilters';
import type { DspManagementViewMode } from './DspManagementViewToggle';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  managementView: DspManagementViewMode;
  draft: DspManagementFilterValues;
  onDraftChange: (next: DspManagementFilterValues) => void;
  onApply: () => void;
  onClear: () => void;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
};

const optionFromValue = (
  options: OptionTypeGlobal[],
  value: string
): OptionTypeGlobal | null => {
  if (!value.trim()) return null;
  return options.find((opt) => opt.value === value) ?? null;
};

/** Ignore clicks on portaled react-select menus / indicators (outside panel DOM). */
function isReactSelectOverlayTarget(target: HTMLElement): boolean {
  return Boolean(
    target.closest('[class*="selectBoxRG"]') ||
    target.closest('[class*="menu-portal"]') ||
    target.closest('[class*="menu"]') ||
    target.closest('.react-datepicker')
  );
}

const DspManagementFilterPanel = ({
  isOpen,
  onClose,
  managementView,
  draft,
  onDraftChange,
  onApply,
  onClear,
  anchorRef
}: Props) => {
  const { t } = useTranslation('users');
  const panelRef = useRef<HTMLDivElement>(null);

  const genderOptions = useMemo(
    () => [
      { label: t('filters.genderMale'), value: 'MALE' },
      { label: t('filters.genderFemale'), value: 'FEMALE' },
      { label: t('filters.genderOther'), value: 'OTHER' }
    ],
    [t]
  );

  const ageOptions = useMemo(
    () => [
      { label: t('filters.ageUnder25'), value: 'under_25' },
      { label: t('filters.age25_34'), value: '25_34' },
      { label: t('filters.age35_44'), value: '35_44' },
      { label: t('filters.age45_54'), value: '45_54' },
      { label: t('filters.age55Plus'), value: '55_plus' }
    ],
    [t]
  );

  const weekdayOptions = useMemo(
    () => [
      { label: t('filters.weekdays.MONDAY'), value: 'MONDAY' },
      { label: t('filters.weekdays.TUESDAY'), value: 'TUESDAY' },
      { label: t('filters.weekdays.WEDNESDAY'), value: 'WEDNESDAY' },
      { label: t('filters.weekdays.THURSDAY'), value: 'THURSDAY' },
      { label: t('filters.weekdays.FRIDAY'), value: 'FRIDAY' },
      { label: t('filters.weekdays.SATURDAY'), value: 'SATURDAY' },
      { label: t('filters.weekdays.SUNDAY'), value: 'SUNDAY' }
    ],
    [t]
  );

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      if (isReactSelectOverlayTarget(target)) return;
      onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [anchorRef, isOpen, onClose]);

  if (!isOpen) return null;

  const setField = (key: keyof DspManagementFilterValues, value: string) => {
    onDraftChange({ ...draft, [key]: value });
  };

  const pickValue = (val: SingleValue<OptionTypeGlobal>) => val?.value ?? '';

  return (
    <div
      ref={panelRef}
      className="absolute right-0 z-20 mt-2 w-[min(100vw-2rem,520px)] rounded-xl border border-border bg-card p-5 shadow-dropdown"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {managementView === 'all' && (
          <Select
            label={t('filters.county')}
            placeholder={t('filters.countyPlaceholder')}
            options={OREGON_COUNTY_OPTIONS}
            value={optionFromValue(OREGON_COUNTY_OPTIONS, draft.county)}
            onChange={(val) =>
              setField(
                'county',
                pickValue(val as SingleValue<OptionTypeGlobal>)
              )
            }
            isClearable
            isSearchable
          />
        )}
        <Select
          label={t('filters.gender')}
          placeholder={t('filters.genderPlaceholder')}
          options={genderOptions}
          value={optionFromValue(genderOptions, draft.gender)}
          onChange={(val) =>
            setField('gender', pickValue(val as SingleValue<OptionTypeGlobal>))
          }
          isClearable
          isSearchable
        />
        <Select
          label={t('filters.age')}
          placeholder={t('filters.agePlaceholder')}
          options={ageOptions}
          value={optionFromValue(ageOptions, draft.ageRange)}
          onChange={(val) =>
            setField(
              'ageRange',
              pickValue(val as SingleValue<OptionTypeGlobal>)
            )
          }
          isClearable
          isSearchable
        />
        <Select
          label={t('filters.availableDays')}
          placeholder={t('filters.availableDaysPlaceholder')}
          options={weekdayOptions}
          isMulti
          closeMenuOnSelect={false}
          value={weekdayOptions.filter((opt) =>
            draft.availableWeekdays.includes(opt.value)
          )}
          onChange={(val) => {
            const selected = (val as MultiValue<OptionTypeGlobal>) ?? [];
            onDraftChange({
              ...draft,
              availableWeekdays: selected.map((opt) => opt.value)
            });
          }}
          isClearable
          isSearchable
        />
      </div>
      <div className="mt-5 flex flex-wrap sm:flex-nowrap justify-end items-center gap-3 border-t border-border pt-4">
        <Button
          variant="outline"
          title={t('filters.clearFilter')}
          onClick={onClear}
          type="button"
          className="rounded-10px px-6 sm:py-3.5 w-full sm:w-auto min-w-[140px]"
        />
        <Button
          variant="filled"
          title={t('filters.applyFilter')}
          onClick={onApply}
          type="button"
          className="rounded-10px px-6 sm:py-3.5 w-full sm:w-auto min-w-[140px]"
        />
      </div>
    </div>
  );
};

export default DspManagementFilterPanel;
