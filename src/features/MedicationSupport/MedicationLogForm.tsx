import { useEffect, useMemo, useState } from 'react';

import {
  activeSignOffEntries,
  formatMedicationLogDate,
  isoToPickerDate,
  pickerValueToIso,
  signOffTimeLabel
} from '@features/MedicationSupport/medicationLogDate';
import { getPreferredTimezone } from '@helper/preferredTimezone';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import { isAxiosError } from 'axios';
import clsx from 'clsx';
import moment from 'moment-timezone';
import { useTranslation } from 'react-i18next';

import type {
  MedicationLogDayDTO,
  MedicationLogEntryDTO
} from '@api/types/medicationSupport.dto';

type AmPm = 'AM' | 'PM';

type TimeParts = {
  hour: string;
  minute: string;
  period: AmPm;
};

function currentTimeParts(): TimeParts {
  const now = moment().tz(getPreferredTimezone());
  return {
    hour: now.format('h'),
    minute: now.format('mm'),
    period: now.format('A') as AmPm
  };
}

function parseTimeParts(time: string): TimeParts {
  const trimmed = time.trim();
  const fallback = currentTimeParts();
  if (!trimmed) return fallback;
  const parsed = moment(
    trimmed,
    ['h:mm A', 'hh:mm A', 'h:mm a', 'hh:mm a', 'H:mm', 'HH:mm'],
    true
  );
  if (!parsed.isValid()) return fallback;
  return {
    hour: parsed.format('h'),
    minute: parsed.format('mm'),
    period: parsed.format('A') as AmPm
  };
}

function formatTimeParts(parts: TimeParts): string {
  if (!parts.hour || !parts.minute || !parts.period) return '';
  const parsed = moment(
    `${parts.hour}:${parts.minute.padStart(2, '0')} ${parts.period}`,
    ['h:mm A', 'hh:mm A'],
    true
  );
  return parsed.isValid() ? parsed.format('h:mm A') : '';
}

function sanitizeHourInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 2);
  if (!digits) return '';
  const n = Number(digits);
  if (n > 12) return '12';
  if (n === 0) return '1';
  return String(n);
}

function sanitizeMinuteInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 2);
  if (!digits) return '';
  const n = Number(digits);
  if (n > 59) return '59';
  return digits;
}

function normalizeHourOnBlur(hour: string): string {
  if (!hour) return currentTimeParts().hour;
  const n = Number(hour);
  if (!Number.isFinite(n) || n < 1) return '1';
  if (n > 12) return '12';
  return String(n);
}

function normalizeMinuteOnBlur(minute: string): string {
  if (minute === '') return '00';
  const n = Number(minute);
  if (!Number.isFinite(n) || n < 0) return '00';
  if (n > 59) return '59';
  return String(n).padStart(2, '0');
}

function TimeGivenPicker({
  value,
  onChange
}: {
  value: TimeParts;
  onChange: (next: TimeParts) => void;
}) {
  const digitClass =
    'h-full w-9 shrink-0 border-0 bg-transparent text-center text-sm font-medium tabular-nums text-foreground placeholder:text-muted-foreground focus:bg-primary/5 focus:outline-none';

  return (
    <div className="relative w-full">
      <label className="fieldLabelRG" htmlFor="med-hour">
        Time Given
        <span className="ml-1 text-red-500">*</span>
      </label>
      <div
        className={clsx(
          'inline-flex h-[36px] max-w-full items-stretch overflow-hidden rounded-[8px] border border-mediumDarkBorder',
          'bg-input-background dark:border-base200 dark:bg-base500',
          'focus-within:border-primary'
        )}
      >
        <input
          id="med-hour"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label="Hour (1-12)"
          title="Hour (1–12)"
          value={value.hour}
          onBlur={() =>
            onChange({
              ...value,
              hour: normalizeHourOnBlur(value.hour)
            })
          }
          onChange={(e) =>
            onChange({
              ...value,
              hour: sanitizeHourInput(e.target.value)
            })
          }
          className={digitClass}
          placeholder="H"
        />
        <span
          aria-hidden
          className="flex h-full shrink-0 items-center text-sm font-semibold text-muted-foreground"
        >
          :
        </span>
        <input
          id="med-minute"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label="Minute (0-59)"
          title="Minute (0–59)"
          value={value.minute}
          onBlur={() =>
            onChange({
              ...value,
              minute: normalizeMinuteOnBlur(value.minute)
            })
          }
          onChange={(e) =>
            onChange({
              ...value,
              minute: sanitizeMinuteInput(e.target.value)
            })
          }
          className={digitClass}
          placeholder="MM"
        />
        <div
          className="flex h-full shrink-0 border-l border-mediumDarkBorder dark:border-base200"
          role="group"
          aria-label="AM or PM"
        >
          {(['AM', 'PM'] as const).map((period, index) => {
            const selected = value.period === period;
            return (
              <button
                key={period}
                type="button"
                onClick={() => onChange({ ...value, period })}
                className={clsx(
                  'h-full px-2.5 text-[11px] font-semibold tracking-wide transition-colors',
                  index === 1 &&
                    'border-l border-mediumDarkBorder dark:border-base200',
                  selected
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-transparent text-muted-foreground hover:bg-muted'
                )}
              >
                {period}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function renderNameSignatureDataUrl(name: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#111827';
  ctx.font = '48px "Segoe Script", "Brush Script MT", cursive';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.trim().slice(0, 40), 24, canvas.height / 2);
  return canvas.toDataURL('image/png');
}

type EntryPayload = {
  medicationGiven?: string;
  dosageGiven?: string;
  timeGiven: string;
  byName: string;
  signature: string;
  signOffOnly?: boolean;
};

type Props = {
  dayLog: MedicationLogDayDTO | undefined;
  isLoading?: boolean;
  defaultByName: string;
  byNameReadOnly?: boolean;
  compact?: boolean;
  onSubmitEntry: (payload: EntryPayload) => Promise<void>;
  onUpdateEntry?: (entryId: string, payload: EntryPayload) => Promise<void>;
  onDeleteEntry?: (entryId: string) => Promise<void>;
  isSaving?: boolean;
  /** Selected log day (`YYYY-MM-DD`); together with `onLogDateChange` shows a date picker. */
  selectedLogDate?: string;
  onLogDateChange?: (isoDate: string) => void;
};

export function MedicationLogForm({
  dayLog,
  isLoading = false,
  defaultByName,
  byNameReadOnly = false,
  compact = false,
  onSubmitEntry,
  onUpdateEntry,
  onDeleteEntry,
  isSaving = false,
  selectedLogDate,
  onLogDateChange
}: Props) {
  const { t } = useTranslation('dsp');
  const [editingEntry, setEditingEntry] =
    useState<MedicationLogEntryDTO | null>(null);
  const [medicationGiven, setMedicationGiven] = useState('');
  const [dosageGiven, setDosageGiven] = useState('');
  const [timeParts, setTimeParts] = useState<TimeParts>(currentTimeParts);
  const [byName, setByName] = useState(defaultByName);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [signOffConfirmOpen, setSignOffConfirmOpen] = useState(false);
  const [pendingSignOffTime, setPendingSignOffTime] = useState('');

  useEffect(() => {
    if (editingEntry) return;
    if (defaultByName && (!byName || byNameReadOnly)) {
      setByName(defaultByName);
    }
  }, [byName, byNameReadOnly, defaultByName, editingEntry]);

  const signaturePreview = useMemo(() => byName.trim(), [byName]);
  const signature = useMemo(
    () =>
      signaturePreview ? renderNameSignatureDataUrl(signaturePreview) : '',
    [signaturePreview]
  );

  const displayLogDate = useMemo(
    () => formatMedicationLogDate(dayLog),
    [dayLog]
  );

  const signOffEntries = useMemo(
    () => activeSignOffEntries(dayLog?.entries),
    [dayLog?.entries]
  );

  const hasDatePicker = Boolean(onLogDateChange);
  // Entries are always appended to the server's current day; past days are read-only.
  const canAddEntries = dayLog?.isToday !== false;
  const canEditEntries = canAddEntries;

  const readError = (err: unknown, fallback: string) =>
    isAxiosError(err)
      ? String(
          (err.response?.data as { message?: string })?.message ?? fallback
        )
      : fallback;

  const resetForm = () => {
    setEditingEntry(null);
    setMedicationGiven('');
    setDosageGiven('');
    setTimeParts(currentTimeParts());
    setByName(defaultByName);
    setFormError(null);
    setSignOffConfirmOpen(false);
    setPendingSignOffTime('');
  };

  const startEdit = (entry: MedicationLogEntryDTO) => {
    setEditingEntry(entry);
    setMedicationGiven(entry.isSignOff ? '' : entry.medicationGiven);
    setDosageGiven(entry.isSignOff ? '' : entry.dosageGiven);
    setTimeParts(parseTimeParts(entry.timeGiven || ''));
    setByName(entry.byName || defaultByName);
    setFormError(null);
  };

  const openSignOffConfirm = () => {
    setFormError(null);
    if (!byName.trim() || !signature) {
      setFormError('Enter your name to create the digital signature.');
      return;
    }
    const now = currentTimeParts();
    const display = formatTimeParts(now);
    setTimeParts(now);
    setPendingSignOffTime(display);
    setSignOffConfirmOpen(true);
  };

  const handleSave = async (signOffOnly: boolean, forcedTime?: string) => {
    setFormError(null);
    if (!byName.trim() || !signature) {
      setFormError('Enter your name to create the digital signature.');
      return;
    }
    const normalized: TimeParts = {
      hour: normalizeHourOnBlur(timeParts.hour),
      minute: normalizeMinuteOnBlur(timeParts.minute),
      period: timeParts.period
    };
    const resolvedTime = (forcedTime || formatTimeParts(normalized)).trim();
    if (!resolvedTime) {
      setFormError(
        signOffOnly
          ? 'Time is required when signing without medication.'
          : 'Medication, dosage, and time are required.'
      );
      return;
    }
    if (!signOffOnly && (!medicationGiven.trim() || !dosageGiven.trim())) {
      setFormError('Medication, dosage, and time are required.');
      return;
    }
    const payload: EntryPayload = {
      medicationGiven: signOffOnly ? undefined : medicationGiven,
      dosageGiven: signOffOnly ? undefined : dosageGiven,
      timeGiven: resolvedTime,
      byName: byName.trim(),
      signature,
      signOffOnly
    };
    try {
      if (editingEntry) {
        if (!onUpdateEntry) {
          setFormError('Editing is not available.');
          return;
        }
        await onUpdateEntry(editingEntry.id, payload);
      } else {
        await onSubmitEntry(payload);
      }
      resetForm();
    } catch (err) {
      setFormError(readError(err, 'Could not save entry'));
      setSignOffConfirmOpen(false);
    }
  };

  const confirmSignOff = async () => {
    await handleSave(
      true,
      pendingSignOffTime || formatTimeParts(currentTimeParts())
    );
  };

  const handleDelete = async (entryId: string) => {
    if (!onDeleteEntry) return;
    if (!window.confirm('Remove this medication entry?')) return;
    setFormError(null);
    setDeletingId(entryId);
    try {
      await onDeleteEntry(entryId);
      if (editingEntry?.id === entryId) resetForm();
    } catch (err) {
      setFormError(readError(err, 'Could not remove entry'));
    } finally {
      setDeletingId(null);
    }
  };

  const showActions = Boolean(onUpdateEntry || onDeleteEntry) && canEditEntries;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
            {canAddEntries
              ? t('newShift.medicationSupportLogTitle')
              : t('newShift.medicationSupportLogTitleForDate')}
          </h2>
          {displayLogDate && !hasDatePicker ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon
                name="calendar"
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth="2"
              />
              <span className="tabular-nums text-foreground/80">
                {displayLogDate}
              </span>
            </span>
          ) : null}
        </div>
        {hasDatePicker ? (
          <div className="mt-2 max-w-[220px] print:hidden">
            <CustomDatePicker
              id="med-log-date-picker"
              name="medicationLogDate"
              label={t('newShift.medicationSupportLogDate')}
              dateFormat="MM/dd/yy"
              placeholderText="MM/DD/YY"
              selected={
                isoToPickerDate(selectedLogDate ?? dayLog?.logDate) ?? null
              }
              maxDate={new Date()}
              onChange={(value) => {
                const iso = pickerValueToIso(value);
                if (iso) onLogDateChange?.(iso);
              }}
            />
          </div>
        ) : null}
        {hasDatePicker && displayLogDate ? (
          <p className="mt-1 hidden text-xs text-muted-foreground print:block">
            {t('newShift.medicationSupportLogDate')}: {displayLogDate}
          </p>
        ) : null}
        {!isLoading && signOffEntries.length > 0 ? (
          <div className="mt-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
            <p className="text-xs font-medium text-muted-foreground">
              {t('newShift.medicationSupportSignOffTime')}
            </p>
            <ul className="mt-1 space-y-0.5 text-sm">
              {signOffEntries.map((entry) => (
                <li key={entry.id} className="tabular-nums">
                  {signOffTimeLabel(entry)}
                  {entry.byName ? (
                    <span className="text-muted-foreground">
                      {' · '}
                      {entry.byName}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {isLoading ? (
          <p className="text-xs text-muted-foreground mt-2">Loading…</p>
        ) : (
          <div className="mt-2 overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>
                  <th className="p-2">Medication</th>
                  <th className="p-2">Dosage</th>
                  <th className="p-2">Time</th>
                  <th className="p-2">By</th>
                  {showActions ? (
                    <th className="p-2 print:hidden">Actions</th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {(dayLog?.entries ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={showActions ? 5 : 4}
                      className="p-3 text-center text-muted-foreground text-xs"
                    >
                      {canAddEntries
                        ? 'No entries yet today.'
                        : 'No entries for this date.'}
                    </td>
                  </tr>
                ) : (
                  dayLog?.entries.map((entry) => (
                    <tr
                      key={entry.id}
                      className={
                        entry.voidedAt
                          ? 'line-through opacity-50 border-t border-border'
                          : 'border-t border-border'
                      }
                    >
                      <td className="p-2">
                        {entry.isSignOff
                          ? t('newShift.medicationSupportNoMeds')
                          : entry.medicationGiven}
                      </td>
                      <td className="p-2">
                        {entry.isSignOff ? '—' : entry.dosageGiven}
                      </td>
                      <td className="p-2">
                        {entry.timeGiven?.trim() ? entry.timeGiven : '—'}
                      </td>
                      <td className="p-2">
                        {entry.byName}
                        {entry.hasSignature ? ' · signed' : ''}
                      </td>
                      {showActions ? (
                        <td className="p-2 print:hidden">
                          {entry.canModify ? (
                            <div className="flex flex-wrap gap-2">
                              {onUpdateEntry ? (
                                <button
                                  type="button"
                                  className="text-xs text-primary underline"
                                  onClick={() => startEdit(entry)}
                                  disabled={isSaving || deletingId === entry.id}
                                >
                                  Edit
                                </button>
                              ) : null}
                              {onDeleteEntry ? (
                                <button
                                  type="button"
                                  className="text-xs text-destructive underline"
                                  onClick={() => void handleDelete(entry.id)}
                                  disabled={isSaving || deletingId === entry.id}
                                >
                                  {deletingId === entry.id
                                    ? 'Removing…'
                                    : 'Remove'}
                                </button>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canAddEntries ? (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave(false);
        }}
        className="space-y-3 print:hidden"
      >
        <h3 className="text-sm font-semibold text-foreground">
          {editingEntry
            ? 'Edit medication entry'
            : t('newShift.medicationSupportAddEntry')}
        </h3>
        <div className={`grid gap-3 ${compact ? '' : 'sm:grid-cols-2'}`}>
          <InputField
            id="med-given"
            name="medicationGiven"
            type="text"
            label="Medication Given"
            value={medicationGiven}
            onChange={(e) => setMedicationGiven(e.target.value)}
            isRequired
          />
          <InputField
            id="dosage-given"
            name="dosageGiven"
            type="text"
            label="Dosage Given"
            value={dosageGiven}
            onChange={(e) => setDosageGiven(e.target.value)}
            isRequired
          />
          <TimeGivenPicker value={timeParts} onChange={setTimeParts} />
          <InputField
            id="by-name"
            name="byName"
            type="text"
            label={t('newShift.medicationSupportBy')}
            value={byName}
            onChange={(e) => setByName(e.target.value)}
            readOnly={byNameReadOnly}
            isRequired
          />
        </div>

        <div className="rounded-lg border border-border bg-muted/30 px-3 py-3">
          <p className="mb-0.5 text-xs font-medium text-muted-foreground">
            {t('newShift.medicationSupportSignature')}
          </p>
          <p className="mb-2 text-xs text-muted-foreground">
            {t('newShift.medicationSupportSignatureHint')}
          </p>
          {signaturePreview ? (
            <p
              className="text-2xl font-medium leading-tight text-foreground"
              style={{
                fontFamily: '"Segoe Script", "Brush Script MT", cursive'
              }}
            >
              {signaturePreview}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Enter a name to sign.
            </p>
          )}
        </div>

        {formError ? (
          <p className="text-sm text-destructive">{formError}</p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            variant="filled"
            title={
              isSaving
                ? 'Saving…'
                : editingEntry
                  ? 'Save changes'
                  : t('newShift.medicationSupportAddEntry')
            }
            isLoading={isSaving}
            isDisabled={isSaving}
            className="!px-3 !py-2"
          />
          {!editingEntry ? (
            <Button
              type="button"
              variant="outline"
              title={t('newShift.medicationSupportSignOff')}
              isDisabled={isSaving}
              className="!px-3 !py-2"
              onClick={openSignOffConfirm}
            />
          ) : (
            <Button
              type="button"
              variant="outline"
              title="Cancel"
              isDisabled={isSaving}
              className="!px-3 !py-2"
              onClick={resetForm}
            />
          )}
        </div>
      </form>
      ) : null}

      <ConfirmationModal
        isOpen={signOffConfirmOpen}
        onClose={() => {
          if (isSaving) return;
          setSignOffConfirmOpen(false);
          setPendingSignOffTime('');
        }}
        onConfirm={() => void confirmSignOff()}
        title={t('newShift.medicationSupportSignOffConfirmTitle')}
        description={t('newShift.medicationSupportSignOffConfirmDescription', {
          time:
            pendingSignOffTime ||
            formatTimeParts(timeParts) ||
            formatTimeParts(currentTimeParts())
        })}
        confirmButtonText={t('newShift.medicationSupportSignOffConfirm')}
        cancelButtonText={t('newShift.medicationSupportSignOffCancel')}
        isLoading={isSaving}
        confirmButtonVariant="filled"
        iconName="alerttriangle"
        parentClassName="z-[120]"
      />
    </div>
  );
}
