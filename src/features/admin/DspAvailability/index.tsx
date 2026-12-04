import { useEffect, useMemo, useState } from 'react';

import {
  useDspAvailabilityByDsp,
  useUpsertDspAvailability
} from '@api/dspAvailability';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { ROUTES } from '@constant/routesPath';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { combineName, handleAxiosError, showToast } from '@/helper';

import DayAvailabilityRow from './components/DayAvailabilityRow';
import ExcludeDatesSection from './components/ExcludeDatesSection';
import RepeatOptionsSection from './components/RepeatOptionsSection';
import {
  mapAvailabilityToForm,
  sanitizeDaysForSave,
  sanitizeExcludeDatesForRange,
  resolveEffectiveAvailabilityRange,
  validateAvailabilityForm,
  WEEKDAY_UI_ORDER
} from './utils/availabilityHelpers';
import { dspAvailabilityTokens } from './utils/dspAvailabilityTokens';

import type { PaginatedData } from '@api/types';
import type { AvailabilityDayPayload } from '@api/types/dspAvailability.dto';

export default function DspAvailability() {
  const { t } = useTranslation('dspAvailability');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const lockedDspId = searchParams.get('dspId')?.trim() ?? '';
  const [dspId, setDspId] = useState(lockedDspId);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [days, setDays] = useState<AvailabilityDayPayload[]>(
    mapAvailabilityToForm(null).days
  );
  const [excludeDates, setExcludeDates] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: dspData, isLoading: dspsLoading } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 500,
    page: 1
  });

  const dspOptions = useMemo(() => {
    const rows = (dspData as PaginatedData<UserDTO> | undefined)?.rows ?? [];
    return rows
      .filter((user) => user.id)
      .map((user) => ({
        value: user.id as string,
        label: combineName({ names: [user.firstName, user.lastName] })
      }));
  }, [dspData]);

  const selectedDspName = useMemo(
    () => dspOptions.find((option) => option.value === dspId)?.label ?? '',
    [dspOptions, dspId]
  );

  const { data: availability } = useDspAvailabilityByDsp(dspId);

  const upsertMutation = useUpsertDspAvailability();

  useEffect(() => {
    if (lockedDspId) {
      setDspId(lockedDspId);
    }
  }, [lockedDspId]);

  useEffect(() => {
    if (!dspId) return;
    const mapped = mapAvailabilityToForm(availability);
    const range = resolveEffectiveAvailabilityRange({
      startDate: mapped.startDate,
      endDate: mapped.endDate
    });
    setStartDate(mapped.startDate);
    setEndDate(mapped.endDate);
    setDays(mapped.days);
    setExcludeDates(
      sanitizeExcludeDatesForRange(mapped.excludeDates, range, mapped.days)
    );
    setFormError(null);
  }, [availability, dspId]);

  const syncExcludeDatesWithRange = (next: {
    startDate?: string;
    endDate?: string;
    days?: AvailabilityDayPayload[];
  }) => {
    const range = resolveEffectiveAvailabilityRange({
      startDate: next.startDate ?? startDate,
      endDate: next.endDate ?? endDate
    });
    setExcludeDates((prev) =>
      sanitizeExcludeDatesForRange(prev, range, next.days ?? days)
    );
  };

  const handleDateRangeChange = (start: string, end: string) => {
    setStartDate(start);
    setEndDate(end);
    syncExcludeDatesWithRange({ startDate: start, endDate: end });
  };

  const updateDay = (dayOfWeek: number, next: AvailabilityDayPayload) => {
    const nextDays = days.map((day) =>
      day.dayOfWeek === dayOfWeek ? next : day
    );
    setDays(nextDays);
    syncExcludeDatesWithRange({ days: nextDays });
  };

  const handleSave = async () => {
    const validationError = validateAvailabilityForm({
      dspId,
      startDate,
      endDate,
      days,
      excludeDates
    });

    if (validationError) {
      setFormError(validationError);
      showToast(validationError, 'ERROR');
      return;
    }

    setFormError(null);

    try {
      await upsertMutation.mutateAsync({
        dspId,
        startDate: startDate || null,
        endDate: endDate || null,
        days: sanitizeDaysForSave(days),
        excludeDates
      });
      showToast(t('toastSaved'), 'SUCCESS');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div className={dspAvailabilityTokens.pageShell}>
      <div className={dspAvailabilityTokens.card}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {lockedDspId ? (
              <button
                type="button"
                aria-label={t('backAriaLabel')}
                onClick={() => navigate(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
              >
                <Icon name="backarrow" className="icon-wrapper h-4 w-4" />
              </button>
            ) : null}
            <div className="min-w-0">
              <h1 className={dspAvailabilityTokens.cardTitle}>{t('title')}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {lockedDspId
                  ? t('descriptionLocked')
                  : t('descriptionUnlocked')}
              </p>
            </div>
          </div>
          {lockedDspId ? (
            <p className="shrink-0 self-start text-base font-semibold text-primary sm:self-center">
              {dspsLoading && !selectedDspName
                ? t('loading')
                : selectedDspName || t('dspFallback')}
            </p>
          ) : (
            <div className={dspAvailabilityTokens.selectWrap}>
              <Select
                options={dspOptions}
                value={
                  dspOptions.find((option) => option.value === dspId) ?? null
                }
                onChange={(val) => {
                  const option = val as OptionTypeGlobal | null;
                  setDspId(option?.value ?? '');
                }}
                placeholder={dspsLoading ? t('loadingDsps') : t('selectDsp')}
                isLoading={dspsLoading}
                isClearable
                parentClassName="!gap-0 flex h-full w-full items-center"
              />
            </div>
          )}
        </div>
      </div>

      <div className={dspAvailabilityTokens.card}>
        <h2 className={dspAvailabilityTokens.cardTitle}>
          {t('weeklySchedule')}
        </h2>
        <div className={dspAvailabilityTokens.sectionDivider}>
          {WEEKDAY_UI_ORDER.map(({ label, dayOfWeek }) => {
            const day = days.find((entry) => entry.dayOfWeek === dayOfWeek);
            if (!day) return null;
            return (
              <DayAvailabilityRow
                key={dayOfWeek}
                label={label}
                day={day}
                onChange={(next) => updateDay(dayOfWeek, next)}
              />
            );
          })}
        </div>

        <RepeatOptionsSection
          startDate={startDate}
          endDate={endDate}
          onRangeChange={handleDateRangeChange}
        />

        <ExcludeDatesSection
          days={days}
          startDate={startDate}
          endDate={endDate}
          excludeDates={excludeDates}
          onChange={setExcludeDates}
        />

        <div className={dspAvailabilityTokens.saveFooter}>
          {formError ? <p className="text-sm text-red">{formError}</p> : null}
          <Button
            type="button"
            variant="filled"
            title={t('saveAvailability')}
            onClick={() => void handleSave()}
            isDisabled={!dspId || upsertMutation.isPending}
            isLoading={upsertMutation.isPending}
            className={dspAvailabilityTokens.saveButton}
          />
        </div>
      </div>
    </div>
  );
}
