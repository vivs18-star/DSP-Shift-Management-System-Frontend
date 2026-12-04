import { useEffect, useMemo, useState } from 'react';

import {
  useCreateReminder,
  useDeleteReminder,
  useGetReminders,
  useUpdateReminder
} from '@api/reminder';
import { ReminderDTO } from '@api/types/reminder.dto';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

const emptyForm = {
  title: '',
  body: '',
  isRequired: false
};

type ReminderFormState = typeof emptyForm;

const RemindersTab = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: reminders = [], isLoading } = useGetReminders();
  const { mutate: createReminder, isPending: isCreating } = useCreateReminder();
  const { mutate: updateReminder, isPending: isUpdating } = useUpdateReminder();
  const { mutate: deleteReminder, isPending: isDeleting } = useDeleteReminder();
  const [form, setForm] = useState<ReminderFormState>(emptyForm);
  const [editing, setEditing] = useState<ReminderDTO | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');

  const sortedReminders = useMemo(
    () =>
      [...reminders].sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
      ),
    [reminders]
  );

  useEffect(() => {
    if (!isModalOpen) {
      setForm(emptyForm);
      setEditing(null);
      setError('');
    }
  }, [isModalOpen]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEdit = (reminder: ReminderDTO) => {
    setEditing(reminder);
    setForm({
      title: reminder.title,
      body: reminder.body,
      isRequired: reminder.isRequired
    });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    const title = form.title.trim();
    const body = form.body.trim();
    if (!title || !body) {
      setError(t('reminders.titleAndBodyRequired'));
      return;
    }

    const payload = { title, body, isRequired: form.isRequired };
    if (editing) {
      updateReminder(
        { id: editing.id, data: payload },
        { onSuccess: () => setIsModalOpen(false) }
      );
    } else {
      createReminder(payload, { onSuccess: () => setIsModalOpen(false) });
    }
  };

  const handleDelete = (reminder: ReminderDTO) => {
    deleteReminder(reminder.id, {
      onSuccess: () =>
        toast.success(t('reminders.removed', { title: reminder.title }))
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground text-sm leading-5">
          {t('reminders.description')}
        </p>
        {perm.canCreate && (
          <Button
            type="button"
            variant="filled"
            title={t('reminders.addReminder')}
            icon={
              <Icon name="plus" className="icon-wrapper h-4 w-4 text-white" />
            }
            isIconFirst
            onClick={openCreate}
            className="rounded-10px! whitespace-nowrap"
          />
        )}
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">
          {t('reminders.loading')}
        </p>
      ) : sortedReminders.length === 0 ? (
        <div className="rounded-10px border border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
          {t('reminders.empty')}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sortedReminders.map((reminder) => (
            <div
              key={reminder.id}
              className="rounded-10px border border-border bg-card p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {reminder.title}
                    </h3>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      {reminder.isRequired
                        ? t('reminders.required')
                        : t('reminders.optional')}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-5 text-muted-foreground">
                    {reminder.body}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {perm.canEdit && (
                    <Button
                      variant="none"
                      onClick={() => openEdit(reminder)}
                      className="rounded-md! border border-border p-2!"
                      tooltip={t('reminders.editTooltip')}
                    >
                      <Icon
                        name="edit"
                        className="icon-wrapper h-4 w-4 text-muted-foreground"
                      />
                    </Button>
                  )}
                  {perm.canDelete && (
                    <Button
                      variant="none"
                      onClick={() => handleDelete(reminder)}
                      isDisabled={isDeleting}
                      className="rounded-md! border border-border p-2! hover:bg-red-50"
                      tooltip={t('reminders.deleteTooltip')}
                    >
                      <Icon
                        name="delete"
                        className="icon-wrapper h-4 w-4 text-red-500"
                      />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editing ? t('reminders.editReminder') : t('reminders.addReminder')
        }
        width="sm"
        footer={
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => setIsModalOpen(false)}
              className="rounded-10px! w-full sm:w-auto"
            />
            <Button
              type="button"
              variant="filled"
              title={
                editing
                  ? t('reminders.saveReminder')
                  : t('reminders.createReminder')
              }
              isLoading={isCreating || isUpdating}
              isDisabled={isCreating || isUpdating}
              onClick={handleSave}
              className="rounded-10px! w-full sm:w-auto"
            />
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <InputField
            type="text"
            name="reminderTitle"
            label={t('reminders.reminderTitle')}
            placeholder={t('reminders.reminderTitlePlaceholder')}
            value={form.title}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, title: e.target.value }))
            }
            isRequired
          />
          <TextArea
            name="reminderBody"
            label={t('reminders.reminderBody')}
            placeholder={t('reminders.reminderBodyPlaceholder')}
            value={form.body}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, body: e.target.value }))
            }
            rows={5}
            isRequired
          />
          <CheckboxField
            id="reminder-required"
            label={t('reminders.requiredReminder')}
            isChecked={form.isRequired}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                isRequired: e.target.checked
              }))
            }
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      </Modal>
    </div>
  );
};

export default RemindersTab;
