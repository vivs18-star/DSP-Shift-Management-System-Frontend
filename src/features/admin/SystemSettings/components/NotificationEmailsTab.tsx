import { useEffect, useState } from 'react';

import {
  useGetNotificationEmails,
  useCreateNotificationEmail,
  useUpdateNotificationEmail,
  useDeleteNotificationEmail
} from '@api/roles';
import { handleAxiosError } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import { showCustomToast } from '@lib/Common/Toast';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';

import type { RoleNotificationEmailDto } from '@api/repositories/roles';

interface NotificationEmailsTabProps {
  description: string;
}

const ToggleSwitch = ({
  id,
  label,
  isChecked,
  onChange,
  isDisabled
}: {
  id: string;
  label?: string;
  isChecked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isDisabled?: boolean;
}) => {
  return (
    <label
      className={`relative inline-flex items-center select-none ${
        isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <input
        type="checkbox"
        id={id}
        className="sr-only peer"
        checked={isChecked}
        onChange={onChange}
        disabled={isDisabled}
      />
      <div className="relative w-11 h-6 bg-Gray/30 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2d504e]"></div>
      {label && (
        <span className="ml-2 text-sm font-medium text-foreground">
          {label}
        </span>
      )}
    </label>
  );
};

function NotificationEmailRow({
  record,
  canEdit,
  canDelete,
  onDeleteClick,
  isDeleting
}: {
  record: RoleNotificationEmailDto;
  canEdit: boolean;
  canDelete: boolean;
  onDeleteClick: () => void;
  isDeleting: boolean;
}) {
  const { t } = useTranslation(['systemSettings', 'common']);
  const [name, setName] = useState(record.name);
  const [email, setEmail] = useState(record.email);
  const [isActive, setIsActive] = useState(record.isActive);
  const { mutate: updateRecord, isPending } = useUpdateNotificationEmail();

  useEffect(() => {
    setName(record.name);
    setEmail(record.email);
    setIsActive(record.isActive);
  }, [record]);

  const handleSave = () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      showCustomToast(t('notificationEmails.errors.fullNameRequired'), 'ERROR');
      return;
    }
    if (!trimmedEmail) {
      showCustomToast(t('notificationEmails.errors.emailRequired'), 'ERROR');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      showCustomToast(t('notificationEmails.errors.invalidEmail'), 'ERROR');
      return;
    }

    updateRecord(
      {
        id: record.id,
        body: {
          name: trimmedName,
          email: trimmedEmail,
          isActive
        }
      },
      {
        onSuccess: () =>
          showCustomToast(t('notificationEmails.toast.updated'), 'SUCCESS'),
        onError: (err) => {
          showCustomToast(
            isAxiosError<{ message?: string }>(err)
              ? err.response?.data?.message ||
                  t('notificationEmails.errors.updateFailed')
              : t('notificationEmails.errors.updateFailed'),
            'ERROR'
          );
        }
      }
    );
  };

  return (
    <div className="flex flex-col gap-3 border-b border-border/30 py-2 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1">
        <InputField
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={!canEdit || isPending}
        />
      </div>
      <div className="min-w-0 flex-1">
        <InputField
          type="text"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={!canEdit || isPending}
        />
      </div>
      <div className="flex items-center justify-between gap-3 sm:contents">
        <div className="flex shrink-0 items-center sm:w-32 sm:pl-1">
          <ToggleSwitch
            id={`active-toggle-${record.id}`}
            isChecked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            isDisabled={!canEdit || isPending}
          />
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2 sm:w-28">
          {canEdit ? (
            <Button
              variant="filled"
              title={t('common:buttons.save')}
              onClick={handleSave}
              isLoading={isPending}
              isDisabled={isPending}
              className="whitespace-nowrap px-4! py-2!"
            />
          ) : null}
          {canDelete ? (
            <Button
              variant="none"
              onClick={onDeleteClick}
              isDisabled={isDeleting}
              title={t('common:buttons.delete')}
            >
              <Icon
                name="close"
                className="h-5 w-5 text-destructive hover:text-destructive/80 transition-colors"
              />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

const NotificationEmailsTab = ({ description }: NotificationEmailsTabProps) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: apiData, isLoading, refetch } = useGetNotificationEmails();
  const { mutate: createEmail, isPending: isCreating } =
    useCreateNotificationEmail();
  const { mutateAsync: deleteEmail, isPending: isDeleting } =
    useDeleteNotificationEmail();

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newIsActive, setNewIsActive] = useState(true);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [recordToDelete, setRecordToDelete] =
    useState<RoleNotificationEmailDto | null>(null);

  const records = apiData?.data ?? [];

  const handleDeleteClick = (record: RoleNotificationEmailDto) => {
    setRecordToDelete(record);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    try {
      await deleteEmail(recordToDelete.id);
      showCustomToast(
        t('notificationEmails.toast.removed', { email: recordToDelete.email }),
        'SUCCESS'
      );
      setIsDeleteModalOpen(false);
      setRecordToDelete(null);
      refetch();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleAdd = () => {
    const trimmedName = newName.trim();
    const trimmedEmail = newEmail.trim().toLowerCase();

    if (!trimmedName) {
      showCustomToast(t('notificationEmails.errors.fullNameRequired'), 'ERROR');
      return;
    }
    if (!trimmedEmail) {
      showCustomToast(t('notificationEmails.errors.emailRequired'), 'ERROR');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      showCustomToast(t('notificationEmails.errors.invalidEmail'), 'ERROR');
      return;
    }

    createEmail(
      {
        name: trimmedName,
        email: trimmedEmail,
        isActive: newIsActive
      },
      {
        onSuccess: () => {
          setNewName('');
          setNewEmail('');
          setNewIsActive(true);
          refetch();
          showCustomToast(t('notificationEmails.toast.added'), 'SUCCESS');
        },
        onError: (err) => {
          showCustomToast(
            isAxiosError<{ message?: string }>(err)
              ? err.response?.data?.message ||
                  t('notificationEmails.errors.addFailed')
              : t('notificationEmails.errors.addFailed'),
            'ERROR'
          );
        }
      }
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm leading-5">{description}</p>
      {isLoading ? (
        <p className="text-muted-foreground text-sm">
          {t('notificationEmails.loading')}
        </p>
      ) : records.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t('notificationEmails.empty')}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {/* Table Header Row */}
          <div className="hidden sm:flex items-center gap-6 px-1 pb-2 border-b border-border/20 text-xs font-semibold text-muted-foreground uppercase tracking-wider select-none">
            <div className="flex-1">
              {t('notificationEmails.columns.fullName')}
            </div>
            <div className="flex-1">
              {t('notificationEmails.columns.emailAddress')}
            </div>
            <div className="w-32 shrink-0 pl-1">
              {t('notificationEmails.columns.status')}
            </div>
            <div className="w-28 shrink-0"></div>
          </div>

          {/* Listing Rows */}
          <div className="flex flex-col gap-1 max-h-[400px] overflow-y-auto pr-1">
            {records.map((record: RoleNotificationEmailDto) => (
              <NotificationEmailRow
                key={record.id}
                record={record}
                canEdit={perm.canEdit}
                canDelete={perm.canDelete}
                onDeleteClick={() => handleDeleteClick(record)}
                isDeleting={isDeleting && recordToDelete?.id === record.id}
              />
            ))}
          </div>
        </div>
      )}

      {perm.canCreate ? (
        <div className="mt-4 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:gap-6">
          <div className="min-w-0 flex-1">
            <InputField
              placeholder={t('notificationEmails.fullNamePlaceholder')}
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className="min-w-0 flex-1">
            <InputField
              placeholder={t('notificationEmails.emailPlaceholder')}
              type="text"
              inputMode="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-3 sm:contents">
            <div className="flex shrink-0 items-center sm:w-32 sm:pl-1">
              <ToggleSwitch
                id="new-active-toggle"
                isChecked={newIsActive}
                onChange={(e) => setNewIsActive(e.target.checked)}
              />
            </div>
            <div className="flex shrink-0 justify-end sm:w-28">
              <Button
                variant="filled"
                title={t('common:buttons.add')}
                icon={<Icon name="plus" className="h-4 w-4" />}
                onClick={handleAdd}
                isLoading={isCreating}
                isDisabled={isCreating}
                className="whitespace-nowrap"
              />
            </div>
          </div>
        </div>
      ) : null}

      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setRecordToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title={t('notificationEmails.deleteTitle')}
        description={
          recordToDelete
            ? t('notificationEmails.deleteDescription', {
                email: recordToDelete.email
              })
            : t('notificationEmails.deleteDescriptionGeneric')
        }
        isLoading={isDeleting}
      />
    </div>
  );
};

export default NotificationEmailsTab;
