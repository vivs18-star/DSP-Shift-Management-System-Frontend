import { useCallback, useMemo, useState } from 'react';

import {
  useGetHardCodedEmailAlerts,
  useUpdateHardCodedEmailAlert
} from '@api/emailAlert';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import RowDropdown from '@lib/Common/RowDropdown';
import Table from '@lib/Common/Table';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

import {
  HARD_CODED_ALERT_PLACEHOLDER_KEYS,
  getUnsupportedHardCodedPlaceholders
} from '../emailAlertPlaceholders';

import EmailAlertPlaceholderKey from './EmailAlertPlaceholderKey';
import HardCodedAlertHistoryModal from './HardCodedAlertHistoryModal';
import SearchableMultiSelect, {
  type RecipientOption
} from './SearchableMultiSelect';

import type { HardCodedEmailAlertDTO } from '@api/types/emailAlert.dto';
import type { UserDTO } from '@api/types/user.dto';
import type { ColumnDef, SortingState } from '@tanstack/react-table';

type HardCodedAlertFormState = {
  key: string;
  manualUserIds: string[];
  isActive: boolean;
  subject: string;
  body: string;
  name: string;
};

type HardCodedAlertsSectionProps = {
  users: Partial<UserDTO>[];
  userOptions: RecipientOption[];
};

const RecipientTagList = ({
  recipients,
  showAddLabel = false
}: {
  recipients: Array<{ id: string; label: string; badge?: string }>;
  showAddLabel?: boolean;
}) => {
  const { t } = useTranslation(['emailAlerts', 'common']);

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {recipients.map((recipient) => (
        <span
          key={recipient.id}
          className="inline-flex max-w-55 items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
        >
          <span className="truncate">{recipient.label}</span>
          {recipient.badge && (
            <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold">
              {recipient.badge}
            </span>
          )}
        </span>
      ))}
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-primary/40 text-primary">
        <Icon name="plus" className="icon-wrapper h-3.5 w-3.5" />
      </span>
      {showAddLabel && recipients.length === 0 && (
        <span className="text-sm font-medium text-primary">
          {t('hardCoded.addUsers')}
        </span>
      )}
    </span>
  );
};

const HardCodedTemplatePreview = ({
  alert
}: {
  alert: HardCodedEmailAlertDTO;
}) => {
  const { t } = useTranslation(['emailAlerts', 'common']);

  return (
    <div className="space-y-5">
      <div className="rounded-14px border border-border bg-muted/30 p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('hardCoded.badge')}
        </div>
        <div className="mt-1 text-xl font-semibold text-foreground">
          {alert.name}
        </div>
      </div>

      <div className="rounded-14px border border-border bg-card p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('previewModal.subject')}
        </div>
        <div className="mt-2 text-base font-semibold text-foreground">
          {alert.subject}
        </div>
      </div>

      <div className="rounded-14px border border-border bg-card overflow-hidden">
        <div className="border-b border-border bg-muted/40 px-4 py-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t('previewModal.messagePreview')}
          </div>
        </div>
        <div className="p-4">
          <div className="overflow-hidden rounded-10px border border-border bg-background/60">
            <div className="bg-[linear-gradient(180deg,var(--peach-600)_0%,var(--peach-500)_100%)] px-4 py-3 text-center text-sm font-semibold text-white">
              {t('hardCoded.previewAttestationHeader')}
            </div>
            <div className="space-y-3 p-4 text-sm leading-6 text-foreground whitespace-pre-wrap">
              {alert.body}
            </div>
            <div className="px-4 pb-4">
              <span className="inline-flex rounded-10px bg-[linear-gradient(180deg,var(--peach-600)_0%,var(--peach-500)_100%)] px-4 py-2 text-sm font-semibold text-white">
                {t('hardCoded.previewResolveButton')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const HardCodedAlertsSection = ({
  users,
  userOptions
}: HardCodedAlertsSectionProps) => {
  const { t } = useTranslation(['emailAlerts', 'common']);
  const perm = usePermission('EMAIL_ALERTS');
  const { data, isLoading } = useGetHardCodedEmailAlerts();
  const { mutate: updateAlert, isPending: isUpdating } =
    useUpdateHardCodedEmailAlert();

  const [editAlert, setEditAlert] = useState<HardCodedEmailAlertDTO | null>(
    null
  );
  const [previewAlert, setPreviewAlert] =
    useState<HardCodedEmailAlertDTO | null>(null);
  const [historyAlert, setHistoryAlert] =
    useState<HardCodedEmailAlertDTO | null>(null);
  const [form, setForm] = useState<HardCodedAlertFormState | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);

  const alerts = useMemo(() => {
    const payload = data as HardCodedEmailAlertDTO[] | undefined;
    return payload ?? [];
  }, [data]);

  const openEdit = useCallback((alert: HardCodedEmailAlertDTO) => {
    setEditAlert(alert);
    setForm({
      key: alert.key,
      name: alert.name,
      subject: alert.subject,
      body: alert.body,
      manualUserIds: alert.manualUserIds ?? [],
      isActive: alert.isActive ?? false
    });
  }, []);

  const saveForm = () => {
    if (!form) return;
    if (!form.subject.trim() || !form.body.trim()) {
      toast.error(t('validation.requiredFields'));
      return;
    }
    const invalidPlaceholders = getUnsupportedHardCodedPlaceholders(
      form.key,
      form.subject,
      form.body
    );
    if (invalidPlaceholders.length) {
      toast.error(
        t('validation.unsupportedPlaceholders', {
          placeholders: invalidPlaceholders.join(', ')
        })
      );
      return;
    }
    if (form.isActive && form.manualUserIds.length === 0) {
      toast.error(t('hardCoded.activateRequiresUser'));
      return;
    }

    updateAlert(
      {
        key: form.key,
        data: {
          subject: form.subject.trim(),
          body: form.body.trim(),
          manualUserIds: form.manualUserIds,
          isActive: form.isActive
        }
      },
      {
        onSuccess: () => {
          setEditAlert(null);
          setForm(null);
        }
      }
    );
  };

  const handleStatusChange = useCallback(
    (alert: HardCodedEmailAlertDTO, isActive: boolean) => {
      if (isActive && (alert.manualUserIds?.length ?? 0) === 0) {
        toast.error(t('hardCoded.activateRequiresUser'));
        openEdit(alert);
        return;
      }

      updateAlert({
        key: alert.key,
        data: { isActive }
      });
    },
    [openEdit, t, updateAlert]
  );

  const columns = useMemo<ColumnDef<HardCodedEmailAlertDTO>[]>(
    () => [
      {
        accessorKey: 'name',
        header: t('columns.name'),
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {row.original.name}
          </span>
        )
      },
      {
        id: 'manageRecipients',
        header: t('columns.manageRecipients'),
        cell: ({ row }) => {
          const selectedUsers = users.filter((u) =>
            row.original.manualUserIds?.includes(u.id ?? '')
          );
          const recipientTags = selectedUsers.map((user) => {
            const option = userOptions.find((item) => item.value === user.id);
            return {
              id: user.id ?? option?.value ?? user.email ?? '',
              label: option?.subLabel ?? option?.label ?? user.email ?? '',
              badge: option?.badge
            };
          });

          return (
            <button
              type="button"
              className="rounded-10px text-left"
              onClick={() => openEdit(row.original)}
            >
              <RecipientTagList
                recipients={recipientTags}
                showAddLabel={recipientTags.length === 0}
              />
            </button>
          );
        },
        enableSorting: false
      },
      {
        accessorKey: 'isActive',
        header: t('columns.status'),
        cell: ({ row }) => (
          <label className="inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={row.original.isActive ?? false}
              disabled={!perm.canEdit}
              onChange={(e) =>
                handleStatusChange(row.original, e.target.checked)
              }
            />
            <span className="w-11 h-6 bg-muted rounded-full peer peer-checked:bg-primarybtn relative after:content-[''] after:absolute after:top-1 after:left-1 after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-5" />
          </label>
        )
      },
      {
        id: 'history',
        header: () => <div className="text-center">{t('columns.history')}</div>,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-center">
            <Button
              variant="none"
              tooltip={t('hardCoded.deliveryHistory')}
              aria-label={t('hardCoded.deliveryHistory')}
              className="inline-flex cursor-pointer items-center justify-center p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
              onClick={() => setHistoryAlert(row.original)}
            >
              <Icon name="timer" className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
        )
      },
      {
        id: 'action',
        header: t('columns.action'),
        cell: ({ row }) => (
          <RowDropdown<HTMLButtonElement>
            content={({ setIsOpen }) => (
              <div className="w-64 max-w-64 overflow-hidden py-2 text-sm">
                <button
                  type="button"
                  className="block w-full rounded-10px px-4 py-2 text-left whitespace-normal wrap-break-word hover:bg-muted"
                  onClick={() => {
                    setPreviewAlert(row.original);
                    setIsOpen(false);
                  }}
                >
                  {t('actions.viewTemplate')}
                </button>
                {perm.canEdit && (
                  <button
                    type="button"
                    className="block w-full rounded-10px px-4 py-2 text-left whitespace-normal wrap-break-word hover:bg-muted"
                    onClick={() => {
                      openEdit(row.original);
                      setIsOpen(false);
                    }}
                  >
                    {t('actions.editAlert')}
                  </button>
                )}
              </div>
            )}
          >
            {({ onToggle, targetRef }) => (
              <button
                ref={targetRef}
                type="button"
                onClick={onToggle}
                className="rounded-10px cursor-pointer"
                aria-label={t('columns.action')}
              >
                <Icon name="threedots" className="icon-wrapper w-5 h-5" />
              </button>
            )}
          </RowDropdown>
        ),
        enableSorting: false
      }
    ],
    [handleStatusChange, openEdit, perm.canEdit, t, userOptions, users]
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          {t('hardCoded.title')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('hardCoded.description')}
        </p>
      </div>

      <Table
        data={alerts}
        columns={columns}
        totalCount={alerts.length}
        pageIndex={1}
        pageSize={Math.max(alerts.length, 1)}
        sorting={sorting}
        setSorting={setSorting}
        isLoading={isLoading}
        pagination={false}
        rowIdAccessor="key"
      />

      <Modal
        isOpen={editAlert !== null && form !== null}
        onClose={() => {
          setEditAlert(null);
          setForm(null);
        }}
        title={t('hardCoded.editTitle')}
        width="xl"
        footer={
          <div className="flex items-center justify-between w-full gap-4">
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => {
                setEditAlert(null);
                setForm(null);
              }}
              className="rounded-10px"
            />
            <Button
              variant="filled"
              title={t('common:buttons.save')}
              isLoading={isUpdating}
              onClick={saveForm}
              className="rounded-10px"
              isDisabled={!perm.canEdit}
            />
          </div>
        }
      >
        {form && (
          <div className="grid gap-5 lg:grid-cols-[minmax(200px,240px)_1fr]">
            <EmailAlertPlaceholderKey
              fieldKeys={
                HARD_CODED_ALERT_PLACEHOLDER_KEYS[form.key] ?? ['name']
              }
              translationPrefix="placeholderKey.hardCoded"
            />
            <div className="space-y-4">
              <InputField
                type="text"
                label={t('form.subject')}
                isRequired
                value={form.subject}
                isDisabled={!perm.canEdit}
                onChange={(e) =>
                  setForm((prev) =>
                    prev ? { ...prev, subject: e.target.value } : prev
                  )
                }
              />
              <label className="text-muted-foreground text-sm font-medium block">
                <span className="inline-flex items-center gap-1.5">
                  {t('form.body')}
                  <span className="text-red-500">*</span>
                </span>
                <textarea
                  className="mt-2 w-full min-h-40 rounded-10px border border-border bg-card px-4 py-3 text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                  value={form.body}
                  disabled={!perm.canEdit}
                  onChange={(e) =>
                    setForm((prev) =>
                      prev ? { ...prev, body: e.target.value } : prev
                    )
                  }
                />
              </label>
              <SearchableMultiSelect
                title={t('form.users')}
                isRequired={form.isActive}
                placeholder={t('form.usersPlaceholder')}
                items={userOptions}
                selected={form.manualUserIds}
                onChange={(manualUserIds) =>
                  setForm((prev) => (prev ? { ...prev, manualUserIds } : prev))
                }
              />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={previewAlert !== null}
        onClose={() => setPreviewAlert(null)}
        title={t('previewModal.title')}
        width="md"
      >
        {previewAlert && <HardCodedTemplatePreview alert={previewAlert} />}
      </Modal>

      <HardCodedAlertHistoryModal
        isOpen={historyAlert !== null}
        onClose={() => setHistoryAlert(null)}
        alertKey={historyAlert?.key ?? null}
        alertName={historyAlert?.name ?? ''}
      />
    </div>
  );
};

export default HardCodedAlertsSection;
