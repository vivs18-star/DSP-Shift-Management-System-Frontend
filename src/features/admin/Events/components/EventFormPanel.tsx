import { useEffect, useMemo, useState } from 'react';

import {
  useCreateEvent,
  useDeleteEvent,
  useEventById,
  useUpdateEvent
} from '@api/events';
import { SCHEDULE_TIME_INTERVAL } from '@constant/index';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';
import TimeSelect from '@lib/Common/TimeSelect';
import { addHours, format } from 'date-fns';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import AudienceSelector, {
  type AudienceValue
} from '@/components/AudienceSelector';
import { EventSchema, type EventSchemaType } from '@/schema/eventSchema';

import AddToCalendarMenu from './AddToCalendarMenu';

import type { CalendarExportEvent } from '../utils/calendarExport';
import type { CreateEventPayload } from '@api/types/events.dto';

const EMPTY_AUDIENCE: AudienceValue = {
  targetAllUsers: false,
  userIds: [],
  roleIds: [],
  groupIds: []
};

const REMINDER_VALUES = [null, 0, 5, 15, 30, 60, 1440] as const;
const DATE_TIME_INPUT_CLASS =
  '!min-h-[50px] !rounded-14px !py-3 !text-sm !text-foreground dark:!bg-input-background';

type Props = {
  isAdmin: boolean;
  currentUserId: string;
  selectedDate: Date | null;
  editingEventId?: string | null;
  /** Creator id from calendar list; used so DSP read-only UI does not wait on detail fetch. */
  editingCreatedBy?: string | null;
  onClose: () => void;
  onSaved: () => void;
};

function toLocalInputValue(iso: string, allDay: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (allDay) {
    // Prefer the UTC calendar date from the ISO string (all-day uses UTC noon).
    return iso.slice(0, 10);
  }
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

/** Convert form values to ISO. All-day dates use UTC noon to preserve the calendar day. */
function fromLocalInputValue(value: string, allDay: boolean): string {
  if (allDay) {
    return new Date(`${value.slice(0, 10)}T12:00:00.000Z`).toISOString();
  }
  return new Date(value).toISOString();
}

function replaceDatePart(value: string, date: string, fallbackTime: string) {
  const time = value.includes('T') ? value.slice(11, 16) : fallbackTime;
  return `${date}T${time}`;
}

function replaceTimePart(value: string, time: string) {
  const date = value.slice(0, 10);
  return `${date}T${time}`;
}

function parseLocalDate(value: string): Date | null {
  const datePart = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return null;
  const [year, month, day] = datePart.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toHHmm(time: string): string {
  if (/^\d{2}:\d{2}/.test(time)) return time.slice(0, 5);
  const parsed = new Date(time);
  if (!Number.isNaN(parsed.getTime())) return format(parsed, 'HH:mm');
  return '';
}

function snapToInterval(
  date: Date,
  intervalMinutes = SCHEDULE_TIME_INTERVAL
): Date {
  const next = new Date(date);
  const totalMinutes = next.getHours() * 60 + next.getMinutes();
  const snapped = Math.round(totalMinutes / intervalMinutes) * intervalMinutes;
  const minutesOfDay = Math.min(snapped, 24 * 60 - intervalMinutes);
  next.setHours(Math.floor(minutesOfDay / 60), minutesOfDay % 60, 0, 0);
  return next;
}

function snapLocalDateTime(value: string): string {
  if (!value.includes('T')) return value;
  const date = parseLocalDate(value);
  if (!date) return value;
  const [hours, minutes] = value.slice(11, 16).split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;
  date.setHours(hours, minutes, 0, 0);
  return format(snapToInterval(date), "yyyy-MM-dd'T'HH:mm");
}

function defaultEventTimes(selectedDate: Date | null) {
  const start = selectedDate ? new Date(selectedDate) : new Date();
  if (!selectedDate || (start.getHours() === 0 && start.getMinutes() === 0)) {
    start.setHours(9, 0, 0, 0);
  } else {
    const snapped = snapToInterval(start);
    start.setHours(snapped.getHours(), snapped.getMinutes(), 0, 0);
  }
  const end = addHours(start, 1);

  return {
    start: format(start, "yyyy-MM-dd'T'HH:mm"),
    end: format(end, "yyyy-MM-dd'T'HH:mm")
  };
}

export default function EventFormPanel({
  isAdmin,
  currentUserId,
  selectedDate,
  editingEventId,
  editingCreatedBy = null,
  onClose,
  onSaved
}: Props) {
  const { t } = useTranslation(['events', 'announcements', 'common']);
  const isEdit = Boolean(editingEventId);
  const [audience, setAudience] = useState<AudienceValue>({
    ...EMPTY_AUDIENCE,
    userIds: [currentUserId]
  });
  const [audienceTouched, setAudienceTouched] = useState(false);

  const { data: detail } = useEventById(editingEventId || undefined, isEdit);
  const { mutateAsync: createEvent, isPending: isCreating } = useCreateEvent();
  const { mutateAsync: updateEvent, isPending: isUpdating } = useUpdateEvent();
  const { mutateAsync: deleteEvent, isPending: isDeleting } = useDeleteEvent();
  const isPending = isCreating || isUpdating || isDeleting;

  // Admins can mutate any org event; DSPs can only mutate events they created.
  // Backend still enforces this — UI only hides controls.
  const ownerId = detail?.createdBy ?? editingCreatedBy;
  const canMutate = !isEdit || isAdmin || ownerId === currentUserId;
  const isReadOnly = isEdit && !canMutate;

  const reminderOptions: OptionTypeGlobal[] = useMemo(
    () =>
      REMINDER_VALUES.map((v) => ({
        value: v === null ? '' : String(v),
        label:
          v === null
            ? t('form.noReminder')
            : t(`reminders.${v}`, { defaultValue: `${v} min` })
      })),
    [t]
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    control,
    formState: { errors }
  } = useForm<EventSchemaType>({
    resolver: yupResolver(EventSchema) as Resolver<EventSchemaType>,
    defaultValues: {
      title: '',
      description: '',
      isAllDay: false,
      startsAt: defaultEventTimes(selectedDate).start,
      endsAt: defaultEventTimes(selectedDate).end,
      location: '',
      reminder1Minutes: null,
      reminder2Minutes: null
    }
  });

  const isAllDay = watch('isAllDay');
  const startsAtValue = watch('startsAt');
  const endsAtValue = watch('endsAt');
  const titleValue = watch('title');
  const locationValue = watch('location');
  const reminder1Value = watch('reminder1Minutes');
  const reminder2Value = watch('reminder2Minutes');

  const exportEvent = useMemo<CalendarExportEvent | null>(() => {
    if (!isEdit) return null;
    if (detail?.startsAt && detail?.endsAt) {
      return {
        id: detail.id,
        title: detail.title,
        location: detail.location,
        startsAt: detail.startsAt,
        endsAt: detail.endsAt,
        isAllDay: detail.isAllDay,
        reminder1Minutes:
          reminder1Value === undefined
            ? detail.reminder1Minutes
            : reminder1Value,
        reminder2Minutes:
          reminder2Value === undefined
            ? detail.reminder2Minutes
            : reminder2Value
      };
    }
    if (!titleValue || !startsAtValue || !endsAtValue) return null;
    return {
      id: editingEventId ?? undefined,
      title: titleValue,
      location: locationValue || null,
      startsAt: fromLocalInputValue(startsAtValue, Boolean(isAllDay)),
      endsAt: fromLocalInputValue(endsAtValue, Boolean(isAllDay)),
      isAllDay: Boolean(isAllDay),
      reminder1Minutes: reminder1Value ?? null,
      reminder2Minutes: reminder2Value ?? null
    };
  }, [
    isEdit,
    detail,
    titleValue,
    startsAtValue,
    endsAtValue,
    locationValue,
    isAllDay,
    editingEventId,
    reminder1Value,
    reminder2Value
  ]);

  useEffect(() => {
    if (isEdit && detail) {
      reset({
        title: detail.title,
        description: detail.description ?? '',
        isAllDay: detail.isAllDay,
        startsAt: snapLocalDateTime(
          toLocalInputValue(detail.startsAt, detail.isAllDay)
        ),
        endsAt: snapLocalDateTime(
          toLocalInputValue(detail.endsAt, detail.isAllDay)
        ),
        location: detail.location ?? '',
        reminder1Minutes: detail.reminder1Minutes,
        reminder2Minutes: detail.reminder2Minutes
      });
      setAudience({
        targetAllUsers: detail.targetAllUsers,
        userIds: detail.userIds ?? [],
        roleIds: detail.roleIds ?? [],
        groupIds: detail.groupIds ?? []
      });
    } else if (!isEdit) {
      const { start, end } = defaultEventTimes(selectedDate);
      reset({
        title: '',
        description: '',
        isAllDay: false,
        startsAt: start,
        endsAt: end,
        location: '',
        reminder1Minutes: null,
        reminder2Minutes: null
      });
      setAudience({ ...EMPTY_AUDIENCE, userIds: [currentUserId] });
    }
  }, [detail, isEdit, currentUserId, selectedDate, reset]);

  const hasAudience =
    audience.targetAllUsers ||
    audience.userIds.length > 0 ||
    audience.roleIds.length > 0 ||
    audience.groupIds.length > 0;

  const applyStartDate = (nextDate: string) => {
    setValue(
      'startsAt',
      isAllDay ? nextDate : replaceDatePart(startsAtValue, nextDate, '09:00'),
      { shouldValidate: true }
    );
    if (nextDate > endsAtValue.slice(0, 10)) {
      setValue(
        'endsAt',
        isAllDay ? nextDate : replaceDatePart(endsAtValue, nextDate, '10:00'),
        { shouldValidate: true }
      );
    }
  };

  const applyEndDate = (nextDate: string) => {
    setValue(
      'endsAt',
      isAllDay ? nextDate : replaceDatePart(endsAtValue, nextDate, '10:00'),
      { shouldValidate: true }
    );
  };

  const applyStartTime = (time: string) => {
    const hhmm = toHHmm(time);
    if (!hhmm) return;
    const nextStart = snapLocalDateTime(replaceTimePart(startsAtValue, hhmm));
    setValue('startsAt', nextStart, { shouldValidate: true });
    if (new Date(nextStart).getTime() >= new Date(endsAtValue).getTime()) {
      setValue(
        'endsAt',
        format(addHours(new Date(nextStart), 1), "yyyy-MM-dd'T'HH:mm"),
        { shouldValidate: true }
      );
    }
  };

  const applyEndTime = (time: string) => {
    const hhmm = toHHmm(time);
    if (!hhmm) return;
    setValue('endsAt', snapLocalDateTime(replaceTimePart(endsAtValue, hhmm)), {
      shouldValidate: true
    });
  };

  const onSubmit = async (data: EventSchemaType) => {
    if (!canMutate) return;
    if (isAdmin) {
      setAudienceTouched(true);
      if (!hasAudience) return;
    }

    const payload: CreateEventPayload = {
      title: data.title,
      description: data.description || undefined,
      isAllDay: Boolean(data.isAllDay),
      startsAt: fromLocalInputValue(data.startsAt, Boolean(data.isAllDay)),
      endsAt: fromLocalInputValue(data.endsAt, Boolean(data.isAllDay)),
      location: data.location || undefined,
      reminder1Minutes:
        data.reminder1Minutes === undefined ? null : data.reminder1Minutes,
      reminder2Minutes:
        data.reminder2Minutes === undefined ? null : data.reminder2Minutes,
      ...(isAdmin
        ? {
            targetAllUsers: audience.targetAllUsers,
            userIds: audience.targetAllUsers ? [] : audience.userIds,
            roleIds: audience.targetAllUsers ? [] : audience.roleIds,
            groupIds: audience.targetAllUsers ? [] : audience.groupIds
          }
        : {})
    };

    if (isEdit && editingEventId) {
      await updateEvent({ id: editingEventId, payload });
    } else {
      await createEvent(payload);
    }
    onSaved();
    onClose();
  };

  const handleDelete = async () => {
    if (!canMutate || !editingEventId) return;
    if (!window.confirm(t('deleteConfirm'))) return;
    await deleteEvent(editingEventId);
    onSaved();
    onClose();
  };

  const modalTitle = !isEdit
    ? t('createEvent')
    : isReadOnly
      ? t('details')
      : t('editEvent');

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-end gap-2">
      {canMutate && isEdit ? (
        <Button
          type="button"
          variant="danger"
          title={t('delete')}
          onClick={() => void handleDelete()}
          isDisabled={isPending}
          className="mr-auto rounded-10px"
        />
      ) : null}
      <Button
        type="button"
        variant="outline"
        title={isReadOnly ? t('common:buttons.close') : t('cancel')}
        onClick={onClose}
        isDisabled={isPending}
        className="rounded-10px"
      />
      {canMutate ? (
        <Button
          type="submit"
          form="event-form"
          variant="filled"
          title={t('save')}
          isDisabled={isPending}
          isLoading={isCreating || isUpdating}
          className="min-w-28 rounded-10px"
        />
      ) : null}
    </div>
  );

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={modalTitle}
      width="sm"
      className="rounded-20px"
      id="event-form-modal"
      footer={footer}
    >
      <form
        id="event-form"
        className="flex flex-col gap-5"
        onSubmit={
          canMutate
            ? handleSubmit(onSubmit)
            : (event) => {
                event.preventDefault();
              }
        }
      >
        {exportEvent ? (
          <div className="flex flex-col items-stretch gap-1.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] text-muted-foreground sm:max-w-[60%]">
              {t('addToCalendar.oneTimeNote')}
            </p>
            <AddToCalendarMenu event={exportEvent} />
          </div>
        ) : null}

        <fieldset disabled={isReadOnly} className="contents">
          <InputField<EventSchemaType>
            label={t('form.title')}
            placeholder={t('form.title')}
            type="text"
            isRequired
            register={register}
            name="title"
            error={errors.title?.message}
            isDisabled={isReadOnly}
          />

          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <div className="mb-4 flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-foreground">
                {t('form.startsAt')} / {t('form.endsAt')}
              </span>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={Boolean(isAllDay)}
                  disabled={isReadOnly}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setValue('isAllDay', next);
                    const start = watch('startsAt');
                    const end = watch('endsAt');
                    if (next) {
                      setValue('startsAt', start.slice(0, 10));
                      setValue(
                        'endsAt',
                        end.slice(0, 10) || start.slice(0, 10)
                      );
                    } else {
                      setValue(
                        'startsAt',
                        start.length === 10 ? `${start}T09:00` : start
                      );
                      setValue(
                        'endsAt',
                        end.length === 10 ? `${end}T10:00` : end
                      );
                    }
                  }}
                />
                {t('form.allDay')}
              </label>
            </div>

            <div className="flex flex-col gap-4">
              <div
                className={
                  isAllDay
                    ? 'grid gap-3'
                    : 'grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(148px,168px)] sm:items-start'
                }
              >
                <CustomDatePicker
                  id="event-start-date"
                  label={t('form.startsAt')}
                  selected={parseLocalDate(startsAtValue)}
                  onChange={(date) => {
                    if (!(date instanceof Date) || Number.isNaN(date.getTime()))
                      return;
                    applyStartDate(format(date, 'yyyy-MM-dd'));
                  }}
                  disabled={isReadOnly}
                  dateFormat="MM/dd/yyyy"
                  placeholderText={t('form.startsAt')}
                  className={DATE_TIME_INPUT_CLASS}
                  preferOpenBelow
                  error={errors.startsAt?.message}
                />
                {!isAllDay ? (
                  <TimeSelect
                    label={t('form.startTime')}
                    value={startsAtValue.slice(11, 16)}
                    onChange={applyStartTime}
                    isISOString={false}
                    timeIntervals={SCHEDULE_TIME_INTERVAL}
                    isDisabled={isReadOnly}
                    className={DATE_TIME_INPUT_CLASS}
                  />
                ) : null}
              </div>

              <div
                className={
                  isAllDay
                    ? 'grid gap-3'
                    : 'grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(148px,168px)] sm:items-start'
                }
              >
                <CustomDatePicker
                  id="event-end-date"
                  label={t('form.endsAt')}
                  selected={parseLocalDate(endsAtValue)}
                  minDate={parseLocalDate(startsAtValue) ?? undefined}
                  onChange={(date) => {
                    if (!(date instanceof Date) || Number.isNaN(date.getTime()))
                      return;
                    applyEndDate(format(date, 'yyyy-MM-dd'));
                  }}
                  disabled={isReadOnly}
                  dateFormat="MM/dd/yyyy"
                  placeholderText={t('form.endsAt')}
                  className={DATE_TIME_INPUT_CLASS}
                  preferOpenBelow
                  error={
                    errors.endsAt?.message && !errors.startsAt?.message
                      ? errors.endsAt.message
                      : undefined
                  }
                />
                {!isAllDay ? (
                  <TimeSelect
                    label={t('form.endTime')}
                    value={endsAtValue.slice(11, 16)}
                    onChange={applyEndTime}
                    isISOString={false}
                    timeIntervals={SCHEDULE_TIME_INTERVAL}
                    isDisabled={isReadOnly}
                    className={DATE_TIME_INPUT_CLASS}
                  />
                ) : null}
              </div>
            </div>
          </div>

          <InputField<EventSchemaType>
            label={t('form.location')}
            type="text"
            register={register}
            name="location"
            error={errors.location?.message}
            isDisabled={isReadOnly}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Controller
              name="reminder1Minutes"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('form.reminder1')}
                  options={reminderOptions}
                  isDisabled={isReadOnly}
                  portalRootId
                  value={
                    reminderOptions.find(
                      (o) =>
                        o.value ===
                        (field.value === null || field.value === undefined
                          ? ''
                          : String(field.value))
                    ) ?? null
                  }
                  onChange={(opt) => {
                    const v = (opt as OptionTypeGlobal | null)?.value ?? '';
                    field.onChange(v === '' ? null : Number(v));
                  }}
                  parentClassName="!gap-1"
                />
              )}
            />

            <Controller
              name="reminder2Minutes"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('form.reminder2')}
                  options={reminderOptions}
                  isDisabled={isReadOnly}
                  portalRootId
                  value={
                    reminderOptions.find(
                      (o) =>
                        o.value ===
                        (field.value === null || field.value === undefined
                          ? ''
                          : String(field.value))
                    ) ?? null
                  }
                  onChange={(opt) => {
                    const v = (opt as OptionTypeGlobal | null)?.value ?? '';
                    field.onChange(v === '' ? null : Number(v));
                  }}
                  parentClassName="!gap-1"
                />
              )}
            />
          </div>

          <TextArea<EventSchemaType>
            label={t('form.description')}
            register={register}
            name="description"
            rows={3}
            error={errors.description?.message}
            isDisabled={isReadOnly}
          />

          {isAdmin ? (
            <AudienceSelector
              value={audience}
              onChange={setAudience}
              error={
                audienceTouched && !hasAudience
                  ? t('announcements:form.audienceRequired')
                  : undefined
              }
            />
          ) : null}
        </fieldset>
      </form>
    </Modal>
  );
}
