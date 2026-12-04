import { useEffect, useMemo, useState } from 'react';

import {
  useGetRemainingHoursAlertSettings,
  useUpsertRemainingHoursAlertSettings
} from '@api/remainingHoursAlert';
import {
  RemainingHoursAlertFrequencyKind,
  RemainingHoursAlertSettingDTO
} from '@api/types/remainingHoursAlert.dto';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

const MAX_THRESHOLDS = 2;

type FormState = {
  warningThresholds: number[];
  frequencyKind: RemainingHoursAlertFrequencyKind;
  intervalHours: number | null;
  timesPerDay: number | null;
  isActive: boolean;
};

const frequencyOptions: Array<{
  value: RemainingHoursAlertFrequencyKind;
  labelKey: string;
}> = [
  {
    value: 'ONCE_PER_SHIFT',
    labelKey: 'remainingHoursAlerts.frequency.ONCE_PER_SHIFT'
  },
  { value: 'DAILY', labelKey: 'remainingHoursAlerts.frequency.DAILY' },
  { value: 'WEEKLY', labelKey: 'remainingHoursAlerts.frequency.WEEKLY' },
  {
    value: 'EVERY_N_HOURS',
    labelKey: 'remainingHoursAlerts.frequency.EVERY_N_HOURS'
  },
  {
    value: 'N_TIMES_PER_DAY',
    labelKey: 'remainingHoursAlerts.frequency.N_TIMES_PER_DAY'
  }
];

const defaultForm: FormState = {
  warningThresholds: [],
  frequencyKind: 'ONCE_PER_SHIFT',
  intervalHours: null,
  timesPerDay: null,
  isActive: true
};

const settingToForm = (
  setting: RemainingHoursAlertSettingDTO | null | undefined
): FormState => {
  if (!setting) return defaultForm;
  return {
    warningThresholds: (setting.warningThresholds ?? [])
      .map(Number)
      .slice(0, MAX_THRESHOLDS),
    frequencyKind: setting.frequencyKind ?? 'ONCE_PER_SHIFT',
    intervalHours: setting.intervalHours ?? null,
    timesPerDay: setting.timesPerDay ?? null,
    isActive: setting.isActive ?? true
  };
};

const numberInputClassName = clsx(
  'w-full rounded-8px border border-border bg-input-background px-2.5 py-1.5 text-sm text-foreground',
  'placeholder:text-muted-foreground focus:outline-1 focus:outline-primary'
);

const RemainingHoursAlertsPanel = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: setting, isLoading } = useGetRemainingHoursAlertSettings();
  const { mutate: upsert, isPending: isSaving } =
    useUpsertRemainingHoursAlertSettings();

  const [form, setForm] = useState<FormState>(defaultForm);
  const [thresholdInput, setThresholdInput] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isLoading) {
      setForm(settingToForm(setting));
    }
  }, [setting, isLoading]);

  const localizedFrequencyOptions = useMemo(
    () =>
      frequencyOptions.map((option) => ({
        value: option.value,
        label: t(option.labelKey)
      })),
    [t]
  );

  const selectedFrequency =
    localizedFrequencyOptions.find(
      (option) => option.value === form.frequencyKind
    ) ?? localizedFrequencyOptions[0];

  const canAddThreshold = form.warningThresholds.length < MAX_THRESHOLDS;

  const validateForm = (): boolean => {
    if (!form.warningThresholds.length) {
      setFormError(t('remainingHoursAlerts.errors.thresholdRequired'));
      return false;
    }
    if (
      form.frequencyKind === 'EVERY_N_HOURS' &&
      !(form.intervalHours && form.intervalHours > 0)
    ) {
      setFormError(t('remainingHoursAlerts.errors.intervalRequired'));
      return false;
    }
    if (
      form.frequencyKind === 'N_TIMES_PER_DAY' &&
      !(form.timesPerDay && form.timesPerDay > 0)
    ) {
      setFormError(t('remainingHoursAlerts.errors.timesPerDayRequired'));
      return false;
    }
    setFormError('');
    return true;
  };

  const handleAddThreshold = () => {
    if (!canAddThreshold) {
      setFormError(t('remainingHoursAlerts.errors.maxThresholds'));
      return;
    }

    const parsed = Number(thresholdInput);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setFormError(t('remainingHoursAlerts.errors.invalidThreshold'));
      return;
    }
    setFormError('');
    setForm((prev) => ({
      ...prev,
      warningThresholds: [...new Set([...prev.warningThresholds, parsed])]
        .sort((a, b) => b - a)
        .slice(0, MAX_THRESHOLDS)
    }));
    setThresholdInput('');
  };

  const handleRemoveThreshold = (value: number) => {
    setForm((prev) => ({
      ...prev,
      warningThresholds: prev.warningThresholds.filter(
        (threshold) => threshold !== value
      )
    }));
  };

  const handleSave = () => {
    if (!validateForm()) return;
    upsert({
      warningThresholds: form.warningThresholds,
      channels: ['IN_APP'],
      frequencyKind: form.frequencyKind,
      intervalHours:
        form.frequencyKind === 'EVERY_N_HOURS' ? form.intervalHours : null,
      timesPerDay:
        form.frequencyKind === 'N_TIMES_PER_DAY' ? form.timesPerDay : null,
      isActive: form.isActive
    });
  };

  if (isLoading) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('remainingHoursAlerts.loading')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">
        {t('remainingHoursAlerts.description')}
      </p>

      <div className="rounded-14px border border-border p-4 flex flex-col gap-5">
        <div>
          <span className="mb-1.5 block text-sm font-medium text-foreground">
            {t('remainingHoursAlerts.fields.thresholds.label')}
          </span>
          <p className="mb-3 text-xs text-muted-foreground">
            {t('remainingHoursAlerts.fields.thresholds.hint')}
          </p>
          <div className="flex flex-wrap gap-2 mb-3">
            {form.warningThresholds.length ? (
              form.warningThresholds.map((threshold) => (
                <span
                  key={threshold}
                  className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary"
                >
                  {threshold} {t('remainingHoursAlerts.hoursUnit')}
                  {perm.canEdit ? (
                    <button
                      type="button"
                      className="text-primary/70 hover:text-primary"
                      onClick={() => handleRemoveThreshold(threshold)}
                      aria-label={t('remainingHoursAlerts.removeThreshold')}
                    >
                      ×
                    </button>
                  ) : null}
                </span>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">
                {t('remainingHoursAlerts.noThresholds')}
              </span>
            )}
          </div>
          {perm.canEdit && canAddThreshold ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="block flex-1">
                <span className="mb-1.5 block text-sm font-medium text-foreground">
                  {t('remainingHoursAlerts.fields.thresholdInput.label')}
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.25}
                  className={numberInputClassName}
                  value={thresholdInput}
                  onChange={(event) => setThresholdInput(event.target.value)}
                  placeholder={t(
                    'remainingHoursAlerts.fields.thresholdInput.placeholder'
                  )}
                />
              </label>
              <Button
                type="button"
                variant="outline"
                title={t('remainingHoursAlerts.addThreshold')}
                className="rounded-10px shrink-0"
                parentClassName="shrink-0"
                onClick={handleAddThreshold}
              />
            </div>
          ) : null}
        </div>

        <Select
          label={t('remainingHoursAlerts.fields.frequency.label')}
          isRequired
          options={localizedFrequencyOptions}
          value={selectedFrequency}
          onChange={(value) => {
            const selected = value as OptionTypeGlobal | null;
            const frequencyKind =
              (selected?.value as RemainingHoursAlertFrequencyKind) ??
              'ONCE_PER_SHIFT';
            setForm((prev) => ({
              ...prev,
              frequencyKind,
              intervalHours:
                frequencyKind === 'EVERY_N_HOURS' ? prev.intervalHours : null,
              timesPerDay:
                frequencyKind === 'N_TIMES_PER_DAY' ? prev.timesPerDay : null
            }));
          }}
          isDisabled={!perm.canEdit}
          portalRootId
        />

        {form.frequencyKind === 'EVERY_N_HOURS' ? (
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-foreground">
              {t('remainingHoursAlerts.fields.intervalHours.label')}
            </span>
            <input
              type="number"
              min={1}
              className={numberInputClassName}
              value={
                form.intervalHours != null ? String(form.intervalHours) : ''
              }
              onChange={(event) => {
                const parsed = Number(event.target.value);
                setForm((prev) => ({
                  ...prev,
                  intervalHours: Number.isFinite(parsed) ? parsed : null
                }));
              }}
              disabled={!perm.canEdit}
              placeholder={t(
                'remainingHoursAlerts.fields.intervalHours.placeholder'
              )}
            />
          </label>
        ) : null}

        {form.frequencyKind === 'N_TIMES_PER_DAY' ? (
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-foreground">
              {t('remainingHoursAlerts.fields.timesPerDay.label')}
            </span>
            <input
              type="number"
              min={1}
              className={numberInputClassName}
              value={form.timesPerDay != null ? String(form.timesPerDay) : ''}
              onChange={(event) => {
                const parsed = Number(event.target.value);
                setForm((prev) => ({
                  ...prev,
                  timesPerDay: Number.isFinite(parsed) ? parsed : null
                }));
              }}
              disabled={!perm.canEdit}
              placeholder={t(
                'remainingHoursAlerts.fields.timesPerDay.placeholder'
              )}
            />
          </label>
        ) : null}

        {formError ? (
          <p className="text-sm text-red-500">{formError}</p>
        ) : null}

        {perm.canEdit ? (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="filled"
              title={t('remainingHoursAlerts.save')}
              className="rounded-10px"
              isLoading={isSaving}
              isDisabled={isSaving}
              onClick={handleSave}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default RemainingHoursAlertsPanel;
