import { useMemo } from 'react';

import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { AlertType } from '../api/types';

type AlertSubtypeValue =
  | 'all'
  | Extract<
      AlertType,
      | 'CARE_PLAN_VERSION_UPDATED'
      | 'CARE_PLAN_RENEWAL_DUE'
      | 'SHIFT_DOCUMENTATION_INCOMPLETE'
      | 'MISSING_CLOCK_OUT'
      | 'GEO_FENCE_VIOLATION'
      | 'GEOFENCE_SUGGESTION'
      | 'SHIFT_TIME_OVERLAP'
      | 'LONG_SHIFT_CLOCK_OUT'
      | 'CLOCK_OUT_REMINDER'
      | 'BLACKOUT_EXCEPTION_REQUEST'
    >;

type AlertSubtypeOption = {
  label: string;
  value: AlertSubtypeValue;
};

const ALERT_SUBTYPE_I18N_KEYS: Record<AlertSubtypeValue, string> = {
  all: 'alertSubtypes.all',
  CARE_PLAN_VERSION_UPDATED: 'actionItem.alertTypes.care_plan_version_updated',
  CARE_PLAN_RENEWAL_DUE: 'actionItem.alertTypes.care_plan_renewal_due',
  SHIFT_DOCUMENTATION_INCOMPLETE: 'alertSubtypes.incompleteDocumentation',
  MISSING_CLOCK_OUT: 'actionItem.alertTypes.missing_clock_out',
  GEO_FENCE_VIOLATION: 'actionItem.alertTypes.geo_fence_violation',
  GEOFENCE_SUGGESTION: 'actionItem.alertTypes.geofence_suggestion',
  SHIFT_TIME_OVERLAP: 'alertSubtypes.shiftTimeOverlap',
  LONG_SHIFT_CLOCK_OUT: 'actionItem.alertTypes.long_shift_clock_out',
  CLOCK_OUT_REMINDER: 'actionItem.alertTypes.clock_out_reminder',
  BLACKOUT_EXCEPTION_REQUEST: 'actionItem.alertTypes.blackout_exception_request'
};

const ALERT_SUBTYPE_VALUES: AlertSubtypeValue[] = [
  'all',
  'CARE_PLAN_VERSION_UPDATED',
  'CARE_PLAN_RENEWAL_DUE',
  'SHIFT_DOCUMENTATION_INCOMPLETE',
  'MISSING_CLOCK_OUT',
  'GEO_FENCE_VIOLATION',
  'GEOFENCE_SUGGESTION',
  'SHIFT_TIME_OVERLAP',
  'LONG_SHIFT_CLOCK_OUT',
  'CLOCK_OUT_REMINDER',
  'BLACKOUT_EXCEPTION_REQUEST'
];

type Props = {
  value: AlertSubtypeValue;
  onChange: (value: AlertSubtypeValue) => void;
  visible: boolean;
};

export function AlertSubtypeChips({ value, onChange, visible }: Props) {
  const { t } = useTranslation('actionCenter');

  const options = useMemo<AlertSubtypeOption[]>(
    () =>
      ALERT_SUBTYPE_VALUES.map((optionValue) => ({
        value: optionValue,
        label: t(ALERT_SUBTYPE_I18N_KEYS[optionValue])
      })),
    [t]
  );

  if (!visible) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={clsx(
            'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
            value === opt.value
              ? 'bg-primary text-white border-primary'
              : 'bg-card text-muted-foreground border-border'
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
