import { useMemo } from 'react';

import { useGetReminders } from '@api/reminder';
import {
  ClientReminderAssignmentInput,
  ReminderDTO
} from '@api/types/reminder.dto';
import CheckboxField from '@lib/Common/CheckBox';
import Icon from '@lib/Common/Icon';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

interface ClientRemindersSectionProps {
  value: ClientReminderAssignmentInput[];
  onChange: (value: ClientReminderAssignmentInput[]) => void;
  embedded?: boolean;
  readOnly?: boolean;
}

const ClientRemindersSection = ({
  value,
  onChange,
  embedded = false,
  readOnly = false
}: ClientRemindersSectionProps) => {
  const { t } = useTranslation('clients');
  const { data: reminders = [], isLoading } = useGetReminders();

  const getReminderLabel = (reminder?: ReminderDTO) => {
    if (!reminder) return t('reminders.unknown');
    return `${reminder.title} (${reminder.isRequired ? t('reminders.required') : t('reminders.optional')})`;
  };

  const intervalOptions: OptionTypeGlobal[] = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const hours = i + 1;
        return {
          label: t('reminders.intervalHours', { count: hours }),
          value: String(hours)
        };
      }),
    [t]
  );

  const reminderMap = useMemo(
    () => new Map(reminders.map((reminder) => [reminder.id, reminder])),
    [reminders]
  );
  const reminderOptions = useMemo(
    () =>
      reminders.map((reminder) => ({
        label: `${reminder.title} (${reminder.isRequired ? t('reminders.required') : t('reminders.optional')})`,
        value: reminder.id
      })),
    [reminders, t]
  );
  const selectedOptions = reminderOptions.filter((option) =>
    value.some((assignment) => assignment.reminderId === option.value)
  );

  const updateAssignment = (
    reminderId: string,
    patch: Partial<ClientReminderAssignmentInput>
  ) => {
    onChange(
      value.map((assignment) =>
        assignment.reminderId === reminderId
          ? { ...assignment, ...patch }
          : assignment
      )
    );
  };

  const handleReminderSelection = (selected: OptionTypeGlobal[] | null) => {
    const selectedIds = selected?.map((option) => option.value) ?? [];
    const existingByReminderId = new Map(
      value.map((assignment) => [assignment.reminderId, assignment])
    );
    onChange(
      selectedIds.map(
        (reminderId) =>
          existingByReminderId.get(reminderId) ?? {
            reminderId,
            beginningOfShift: true,
            endOfShift: false,
            intervalHours: null
          }
      )
    );
  };

  return (
    <div className={embedded ? '' : 'border-t border-border pt-5'}>
      <div className="flex flex-col gap-4">
        {!embedded ? (
          <div>
            <h4 className="text-base font-semibold text-foreground">
              {t('reminders.title')}
            </h4>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('reminders.description')}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('reminders.description')}
          </p>
        )}
        {readOnly ? null : (
          <Select
            label={t('reminders.assign')}
            placeholder={t('reminders.select')}
            options={reminderOptions}
            value={selectedOptions}
            onChange={(selected) =>
              handleReminderSelection(selected as OptionTypeGlobal[] | null)
            }
            isLoading={isLoading}
            isMulti
            portalRootId="client-form-root"
          />
        )}

        {value.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-5 text-center text-sm text-muted-foreground">
            {t('reminders.empty')}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {value.map((assignment) => {
              const reminder = reminderMap.get(assignment.reminderId);
              const hasFrequency =
                assignment.beginningOfShift ||
                assignment.endOfShift ||
                Boolean(assignment.intervalHours);
              return (
                <div
                  key={assignment.reminderId}
                  className="rounded-lg border border-border bg-card p-4"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start gap-2">
                      <Icon
                        name="notification"
                        className="icon-wrapper mt-0.5 h-4 w-4 text-primary"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {getReminderLabel(reminder)}
                        </p>
                        {reminder?.body && (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                            {reminder.body}
                          </p>
                        )}
                      </div>
                    </div>
                    {readOnly ? (
                      <ul className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {assignment.beginningOfShift ? (
                          <li className="rounded-md border border-border bg-muted/30 px-2 py-1">
                            {t('reminders.beginningOfShift')}
                          </li>
                        ) : null}
                        {assignment.endOfShift ? (
                          <li className="rounded-md border border-border bg-muted/30 px-2 py-1">
                            {t('reminders.endOfShift')}
                          </li>
                        ) : null}
                        {assignment.intervalHours ? (
                          <li className="rounded-md border border-border bg-muted/30 px-2 py-1">
                            {t('reminders.intervalHours', {
                              count: assignment.intervalHours
                            })}
                          </li>
                        ) : null}
                        {!hasFrequency ? (
                          <li>{t('reminders.frequencyRequired')}</li>
                        ) : null}
                      </ul>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <CheckboxField
                            id={`reminder-${assignment.reminderId}-start`}
                            label={t('reminders.beginningOfShift')}
                            isChecked={assignment.beginningOfShift}
                            onChange={(e) =>
                              updateAssignment(assignment.reminderId, {
                                beginningOfShift: e.target.checked
                              })
                            }
                          />
                          <CheckboxField
                            id={`reminder-${assignment.reminderId}-end`}
                            label={t('reminders.endOfShift')}
                            isChecked={assignment.endOfShift}
                            onChange={(e) =>
                              updateAssignment(assignment.reminderId, {
                                endOfShift: e.target.checked
                              })
                            }
                          />
                          <CheckboxField
                            id={`reminder-${assignment.reminderId}-interval`}
                            label={t('reminders.duringIntervals')}
                            isChecked={Boolean(assignment.intervalHours)}
                            onChange={(e) =>
                              updateAssignment(assignment.reminderId, {
                                intervalHours: e.target.checked ? 1 : null
                              })
                            }
                          />
                        </div>
                        {assignment.intervalHours ? (
                          <Select
                            label={t('reminders.interval')}
                            placeholder={t('reminders.selectInterval')}
                            options={intervalOptions}
                            value={
                              intervalOptions.find(
                                (option) =>
                                  option.value ===
                                  String(assignment.intervalHours)
                              ) ?? null
                            }
                            onChange={(option) =>
                              updateAssignment(assignment.reminderId, {
                                intervalHours: Number(
                                  (option as OptionTypeGlobal | null)?.value ??
                                    1
                                )
                              })
                            }
                            portalRootId="client-form-root"
                          />
                        ) : null}
                        {!hasFrequency && (
                          <p className="text-xs text-red-500">
                            {t('reminders.frequencyRequired')}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientRemindersSection;
