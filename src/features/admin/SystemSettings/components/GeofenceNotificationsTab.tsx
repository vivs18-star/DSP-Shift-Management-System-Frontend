import { useEffect, useMemo, useState } from 'react';

import {
  useGetGeofenceNotificationSettings,
  useReplaceGeofenceNotificationSettings
} from '@api/geofenceNotification';
import { useGetGroupList } from '@api/group';
import { PaginatedData } from '@api/types';
import {
  GeofenceNotificationBulkDTO,
  GeofenceNotificationChannel,
  GeofenceNotificationFrequencyKind,
  GeofenceNotificationRuleDTO,
  GeofenceNotificationSettingDTO
} from '@api/types/geofenceNotification.dto';
import { GroupDTO } from '@api/types/group.dto';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { GRID_VIEW_PAGE_SIZE, USER_STATUS } from '@constant/index';
import { combineName } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Modal from '@lib/Common/Modal';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type RuleRow = Omit<GeofenceNotificationRuleDTO, 'dspId'> & {
  rowKey: string;
  dspId: string | null;
};

type FormState = {
  rules: RuleRow[];
};

const normalizeChannels = (
  channels: GeofenceNotificationChannel[] | undefined
): GeofenceNotificationChannel[] => {
  const mapped = (channels ?? ['IN_APP']).map((channel) =>
    channel === ('TEXT' as GeofenceNotificationChannel) ? 'IN_APP' : channel
  );
  return mapped.length ? mapped : ['IN_APP'];
};

const channelOptions: Array<{
  value: GeofenceNotificationChannel;
  labelKey: string;
}> = [
  { value: 'IN_APP', labelKey: 'geofenceNotifications.channels.IN_APP' },
  { value: 'EMAIL', labelKey: 'geofenceNotifications.channels.EMAIL' }
];

const frequencyOptions: Array<{
  value: GeofenceNotificationFrequencyKind;
  labelKey: string;
}> = [
  {
    value: 'ONCE_PER_SHIFT',
    labelKey: 'geofenceNotifications.frequency.ONCE_PER_SHIFT'
  },
  { value: 'DAILY', labelKey: 'geofenceNotifications.frequency.DAILY' },
  { value: 'WEEKLY', labelKey: 'geofenceNotifications.frequency.WEEKLY' },
  {
    value: 'EVERY_N_HOURS',
    labelKey: 'geofenceNotifications.frequency.EVERY_N_HOURS'
  },
  {
    value: 'N_TIMES_PER_DAY',
    labelKey: 'geofenceNotifications.frequency.N_TIMES_PER_DAY'
  }
];

const createRowKey = () =>
  `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const createEmptyRule = (): RuleRow => ({
  rowKey: createRowKey(),
  dspId: null,
  userIds: [],
  groupIds: [],
  channels: ['IN_APP'],
  frequencyKind: 'ONCE_PER_SHIFT',
  intervalHours: null,
  timesPerDay: null
});

const settingsToForm = (
  settings: GeofenceNotificationSettingDTO[]
): FormState => {
  if (!settings.length) {
    return { rules: [] };
  }

  const rules = settings.flatMap((setting) => {
    const base: Omit<RuleRow, 'rowKey' | 'dspId'> = {
      id: setting.id,
      userIds: setting.userIds ?? [],
      groupIds: setting.groupIds ?? [],
      channels: normalizeChannels(setting.channels),
      frequencyKind: setting.frequencyKind ?? 'ONCE_PER_SHIFT',
      intervalHours: setting.intervalHours ?? null,
      timesPerDay: setting.timesPerDay ?? null
    };

    if (!setting.dspIds?.length) {
      return [];
    }

    return setting.dspIds.map((dspId, index) => ({
      ...base,
      rowKey: createRowKey(),
      dspId,
      id: index === 0 ? setting.id : undefined
    }));
  });

  return { rules };
};

const formatChannelsLabel = (
  channels: GeofenceNotificationChannel[],
  t: (key: string) => string
): string =>
  channels
    .map((channel) => t(`geofenceNotifications.channels.${channel}`))
    .join(', ');

const numberInputClassName = clsx(
  'w-full rounded-8px border border-border bg-input-background px-2.5 py-1.5 text-sm text-foreground',
  'placeholder:text-muted-foreground focus:outline-1 focus:outline-primary'
);

const formatFrequencyLabel = (
  rule: RuleRow,
  t: (key: string, options?: Record<string, unknown>) => string
): string => {
  const base = t(`geofenceNotifications.frequency.${rule.frequencyKind}`);
  if (rule.frequencyKind === 'EVERY_N_HOURS' && rule.intervalHours) {
    return `${base} (${rule.intervalHours}h)`;
  }
  if (rule.frequencyKind === 'N_TIMES_PER_DAY' && rule.timesPerDay) {
    return `${base} (${rule.timesPerDay})`;
  }
  return base;
};

function RecipientsCell({ names }: { names: string[] }) {
  if (!names.length) {
    return <span className="text-muted-foreground">—</span>;
  }

  const [first, ...rest] = names;

  if (!rest.length) {
    return (
      <span className="min-w-0 truncate text-muted-foreground">{first}</span>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span className="min-w-0 truncate text-muted-foreground">{first}</span>
      <Tooltip
        content={
          <span className="block max-w-72 whitespace-normal text-left text-sm">
            {names.join(', ')}
          </span>
        }
        placement="bottom"
      >
        <span className="inline-flex shrink-0 cursor-pointer rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
          +{rest.length}
        </span>
      </Tooltip>
    </div>
  );
}

const GeofenceNotificationsPanel = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: settings = [], isLoading } =
    useGetGeofenceNotificationSettings();
  const { mutate: replaceAll, isPending: isSaving } =
    useReplaceGeofenceNotificationSettings();

  const [form, setForm] = useState<FormState>({
    rules: []
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [modalRule, setModalRule] = useState<RuleRow>(createEmptyRule());
  const [modalError, setModalError] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [ruleToDelete, setRuleToDelete] = useState<RuleRow | null>(null);
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(GRID_VIEW_PAGE_SIZE);

  const { data: dspData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    status: USER_STATUS.ACTIVE,
    limit: 500,
    page: 1
  });

  const { data: usersData } = useGetUserList<UserDTO>({
    page: 1,
    limit: 500,
    excludeSelf: 'false',
    status: USER_STATUS.ACTIVE
  });

  const { data: groupsData } = useGetGroupList({
    page: 1,
    limit: 100,
    status: 'active'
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

  const userOptions = useMemo(() => {
    const rows =
      (usersData as PaginatedData<UserDTO> | undefined)?.rows ??
      (Array.isArray(usersData) ? usersData : []);
    return rows
      .filter(
        (user) => user.id && user.role?.slug?.toUpperCase() !== USER_ROLE.DSP
      )
      .map((user) => ({
        value: user.id as string,
        label: `${combineName({ names: [user.firstName, user.lastName] })}${
          user.email ? ` (${user.email})` : ''
        }`
      }));
  }, [usersData]);

  const groupOptions = useMemo(() => {
    const rows =
      (groupsData as PaginatedData<GroupDTO> | undefined)?.rows ?? [];
    return rows
      .filter((group) => group.id)
      .map((group) => ({
        value: group.id as string,
        label: group.name ?? ''
      }));
  }, [groupsData]);

  const localizedChannelOptions = useMemo(
    () =>
      channelOptions.map((option) => ({
        value: option.value,
        label: t(option.labelKey)
      })),
    [t]
  );

  const localizedFrequencyOptions = useMemo(
    () =>
      frequencyOptions.map((option) => ({
        value: option.value,
        label: t(option.labelKey)
      })),
    [t]
  );

  const idToUserLabel = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of userOptions) {
      map.set(String(option.value), option.label);
    }
    return map;
  }, [userOptions]);

  const idToGroupLabel = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of groupOptions) {
      map.set(String(option.value), option.label);
    }
    return map;
  }, [groupOptions]);

  const idToDspLabel = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of dspOptions) {
      map.set(String(option.value), option.label);
    }
    return map;
  }, [dspOptions]);

  useEffect(() => {
    if (!isLoading) {
      setForm(settingsToForm(settings));
    }
  }, [settings, isLoading]);

  const totalRules = form.rules.length;
  const paginatedRules = useMemo(() => {
    const start = (pageIndex - 1) * pageSize;
    return form.rules.slice(start, start + pageSize);
  }, [form.rules, pageIndex, pageSize]);

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(totalRules / pageSize));
    if (pageIndex > maxPage) {
      setPageIndex(maxPage);
    }
  }, [totalRules, pageSize, pageIndex]);

  const buildPayload = (rules: RuleRow[]): GeofenceNotificationBulkDTO => ({
    rules: rules.map((rule) => {
      const { rowKey, ...rest } = rule;
      void rowKey;
      return {
        ...rest,
        dspId: rule.dspId as string,
        channels: normalizeChannels(rule.channels),
        intervalHours:
          rule.frequencyKind === 'EVERY_N_HOURS'
            ? (rule.intervalHours ?? null)
            : null,
        timesPerDay:
          rule.frequencyKind === 'N_TIMES_PER_DAY'
            ? (rule.timesPerDay ?? null)
            : null
      };
    })
  });

  const persistRules = (rules: RuleRow[], onSuccess?: () => void) => {
    replaceAll(buildPayload(rules), {
      onSuccess: () => {
        onSuccess?.();
      }
    });
  };

  const getDspOptionsForRule = (
    rowKey: string | null,
    currentDspId: string | null,
    rules: RuleRow[]
  ) => {
    const selectedInOtherRows = new Set(
      rules
        .filter((rule) => rule.rowKey !== rowKey && rule.dspId)
        .map((rule) => rule.dspId as string)
    );

    return dspOptions.filter(
      (option) =>
        String(option.value) === currentDspId ||
        !selectedInOtherRows.has(String(option.value))
    );
  };

  const validateRule = (rule: RuleRow): boolean => {
    if (!rule.dspId) {
      setModalError(t('geofenceNotifications.errors.dspRequired'));
      return false;
    }
    if (!rule.channels.length) {
      setModalError(t('geofenceNotifications.errors.channelRequired'));
      return false;
    }
    if (rule.userIds.length === 0 && rule.groupIds.length === 0) {
      setModalError(t('geofenceNotifications.errors.recipientsRequired'));
      return false;
    }
    if (
      rule.frequencyKind === 'EVERY_N_HOURS' &&
      !(rule.intervalHours && rule.intervalHours > 0)
    ) {
      setModalError(t('geofenceNotifications.errors.intervalRequired'));
      return false;
    }
    if (
      rule.frequencyKind === 'N_TIMES_PER_DAY' &&
      !(rule.timesPerDay && rule.timesPerDay > 0)
    ) {
      setModalError(t('geofenceNotifications.errors.timesPerDayRequired'));
      return false;
    }

    setModalError('');
    return true;
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingRowKey(null);
    setModalRule(createEmptyRule());
    setModalError('');
  };

  const openCreate = () => {
    setEditingRowKey(null);
    setModalRule(createEmptyRule());
    setModalError('');
    setIsModalOpen(true);
  };

  const openEdit = (rule: RuleRow) => {
    setEditingRowKey(rule.rowKey);
    setModalRule({ ...rule });
    setModalError('');
    setIsModalOpen(true);
  };

  const handleModalSave = () => {
    if (!validateRule(modalRule)) return;

    const nextRules = editingRowKey
      ? form.rules.map((rule) =>
          rule.rowKey === editingRowKey ? { ...modalRule } : rule
        )
      : [...form.rules, { ...modalRule }];

    persistRules(nextRules, () => {
      if (!editingRowKey) {
        setPageIndex(1);
      }
      closeModal();
    });
  };

  const handleDeleteClick = (rule: RuleRow) => {
    setRuleToDelete(rule);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!ruleToDelete) return;

    const nextRules = form.rules.filter(
      (rule) => rule.rowKey !== ruleToDelete.rowKey
    );

    persistRules(nextRules, () => {
      setIsDeleteModalOpen(false);
      setRuleToDelete(null);
    });
  };

  const modalDspOptions = getDspOptionsForRule(
    editingRowKey,
    modalRule.dspId,
    form.rules
  );
  const selectedModalDsp =
    modalDspOptions.find((option) => option.value === modalRule.dspId) ??
    dspOptions.find((option) => option.value === modalRule.dspId) ??
    null;
  const selectedModalFrequency =
    localizedFrequencyOptions.find(
      (option) => option.value === modalRule.frequencyKind
    ) ?? localizedFrequencyOptions[0];
  const selectedModalChannels = localizedChannelOptions.filter((option) =>
    modalRule.channels.includes(option.value)
  );

  if (isLoading) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('geofenceNotifications.loading')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <p className="text-sm text-muted-foreground">
          {t('geofenceNotifications.description')}
        </p>
        {perm.canCreate ? (
          <Button
            type="button"
            variant="filled"
            title={t('geofenceNotifications.addRule')}
            className="rounded-10px shrink-0"
            onClick={openCreate}
          />
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-14px border border-border">
        <div className="grid min-w-[1080px] grid-cols-[minmax(120px,0.9fr)_minmax(120px,0.9fr)_minmax(160px,1.1fr)_minmax(120px,0.8fr)_minmax(120px,0.9fr)_180px] gap-3 bg-muted px-4 py-3 text-xs font-semibold text-muted-foreground">
          <span>{t('geofenceNotifications.columns.dsp')}</span>
          <span>{t('geofenceNotifications.columns.notificationType')}</span>
          <span>{t('geofenceNotifications.columns.users')}</span>
          <span>{t('geofenceNotifications.columns.groups')}</span>
          <span>{t('geofenceNotifications.columns.frequency')}</span>
          <span className="text-right">
            {t('geofenceNotifications.columns.action')}
          </span>
        </div>

        {form.rules.length ? (
          paginatedRules.map((rule) => {
            const userNames = rule.userIds.map(
              (id) => idToUserLabel.get(id) ?? 'Unknown'
            );
            const groupNames = rule.groupIds.map(
              (id) => idToGroupLabel.get(id) ?? 'Unknown'
            );

            return (
              <div
                key={rule.rowKey}
                className="grid min-w-[1080px] grid-cols-[minmax(120px,0.9fr)_minmax(120px,0.9fr)_minmax(160px,1.1fr)_minmax(120px,0.8fr)_minmax(120px,0.9fr)_180px] items-center gap-3 border-t border-border px-4 py-3 text-sm"
              >
                <div className="min-w-0 truncate font-medium text-foreground">
                  {rule.dspId ? (idToDspLabel.get(rule.dspId) ?? '—') : '—'}
                </div>
                <span className="min-w-0 truncate text-muted-foreground">
                  {formatChannelsLabel(rule.channels, t)}
                </span>
                <RecipientsCell names={userNames} />
                <RecipientsCell names={groupNames} />
                <span className="text-muted-foreground">
                  {formatFrequencyLabel(rule, t)}
                </span>
                <div className="flex justify-end gap-2">
                  {perm.canEdit ? (
                    <Button
                      type="button"
                      variant="outline"
                      title={t('geofenceNotifications.edit')}
                      className="rounded-10px"
                      parentClassName="shrink-0"
                      onClick={() => openEdit(rule)}
                    />
                  ) : null}
                  {perm.canDelete ? (
                    <Button
                      type="button"
                      variant="outline"
                      title={t('geofenceNotifications.delete')}
                      className="rounded-10px text-red"
                      parentClassName="shrink-0"
                      onClick={() => handleDeleteClick(rule)}
                    />
                  ) : null}
                </div>
              </div>
            );
          })
        ) : (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            {t('geofenceNotifications.empty')}
          </div>
        )}
      </div>

      <ServerListPagination
        enabled
        isLoading={isLoading}
        totalCount={totalRules}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={setPageIndex}
        onPageSizeChange={(nextPageSize) => {
          setPageSize(nextPageSize);
          setPageIndex(1);
        }}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={
          editingRowKey
            ? t('geofenceNotifications.editRule')
            : t('geofenceNotifications.addRule')
        }
        width="xs"
        className="rounded-20px"
        contentClassName="overflow-y-auto pr-1"
        footerClassName="shrink-0 bg-card"
        footer={
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <Button
              type="button"
              variant="outline"
              title={t('geofenceNotifications.cancel')}
              className="rounded-10px font-semibold! px-6 w-full sm:w-auto"
              parentClassName="w-full min-w-0 sm:w-auto"
              onClick={closeModal}
            />
            <Button
              type="button"
              variant="filled"
              title={t('geofenceNotifications.save')}
              className="rounded-10px font-semibold! px-8 w-full sm:w-auto"
              parentClassName="w-full min-w-0 sm:w-auto"
              isLoading={isSaving}
              isDisabled={isSaving}
              onClick={handleModalSave}
            />
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <Select
            label={t('geofenceNotifications.fields.dsp.label')}
            placeholder={t('geofenceNotifications.fields.dsp.placeholder')}
            options={modalDspOptions}
            value={selectedModalDsp}
            onChange={(selected) => {
              const option = selected as OptionTypeGlobal | null;
              setModalRule((prev) => ({
                ...prev,
                dspId: option ? String(option.value) : null
              }));
            }}
            isRequired
            portalRootId
          />

          <Select
            label={t('geofenceNotifications.fields.notificationType.label')}
            isRequired
            isMulti
            isClearable={false}
            options={localizedChannelOptions}
            value={selectedModalChannels}
            onChange={(value) => {
              const options = Array.isArray(value)
                ? value
                : value
                  ? [value]
                  : [];
              setModalRule((prev) => ({
                ...prev,
                channels: options.map(
                  (option) => option.value as GeofenceNotificationChannel
                )
              }));
            }}
            portalRootId
          />

          <Select
            label={t('geofenceNotifications.fields.users.label')}
            placeholder={t('geofenceNotifications.fields.users.placeholder')}
            options={userOptions}
            value={userOptions.filter((option) =>
              modalRule.userIds.includes(String(option.value))
            )}
            onChange={(selected) => {
              const options = Array.isArray(selected)
                ? selected
                : selected
                  ? [selected]
                  : [];
              setModalRule((prev) => ({
                ...prev,
                userIds: options.map((option) => String(option.value))
              }));
            }}
            isMulti
            isClearable
            portalRootId
          />

          <Select
            label={t('geofenceNotifications.fields.groups.label')}
            placeholder={t('geofenceNotifications.fields.groups.placeholder')}
            options={groupOptions}
            value={groupOptions.filter((option) =>
              modalRule.groupIds.includes(String(option.value))
            )}
            onChange={(selected) => {
              const options = Array.isArray(selected)
                ? selected
                : selected
                  ? [selected]
                  : [];
              setModalRule((prev) => ({
                ...prev,
                groupIds: options.map((option) => String(option.value))
              }));
            }}
            isMulti
            isClearable
            portalRootId
          />
          <p className="-mt-2 text-xs text-muted-foreground">
            {t('geofenceNotifications.fields.groups.hint')}
          </p>

          <Select
            label={t('geofenceNotifications.fields.frequency.label')}
            isRequired
            options={localizedFrequencyOptions}
            value={selectedModalFrequency}
            onChange={(value) => {
              const selected = value as OptionTypeGlobal | null;
              const frequencyKind =
                (selected?.value as GeofenceNotificationFrequencyKind) ??
                'ONCE_PER_SHIFT';
              setModalRule((prev) => ({
                ...prev,
                frequencyKind,
                intervalHours:
                  frequencyKind === 'EVERY_N_HOURS' ? prev.intervalHours : null,
                timesPerDay:
                  frequencyKind === 'N_TIMES_PER_DAY' ? prev.timesPerDay : null
              }));
            }}
            portalRootId
          />

          {modalRule.frequencyKind === 'EVERY_N_HOURS' ? (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground">
                {t('geofenceNotifications.fields.intervalHours.label')}
              </span>
              <input
                type="number"
                min={1}
                className={numberInputClassName}
                value={
                  modalRule.intervalHours != null
                    ? String(modalRule.intervalHours)
                    : ''
                }
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  setModalRule((prev) => ({
                    ...prev,
                    intervalHours: Number.isFinite(parsed) ? parsed : null
                  }));
                }}
                placeholder={t(
                  'geofenceNotifications.fields.intervalHours.placeholder'
                )}
              />
            </label>
          ) : null}

          {modalRule.frequencyKind === 'N_TIMES_PER_DAY' ? (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground">
                {t('geofenceNotifications.fields.timesPerDay.label')}
              </span>
              <input
                type="number"
                min={1}
                className={numberInputClassName}
                value={
                  modalRule.timesPerDay != null
                    ? String(modalRule.timesPerDay)
                    : ''
                }
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  setModalRule((prev) => ({
                    ...prev,
                    timesPerDay: Number.isFinite(parsed) ? parsed : null
                  }));
                }}
                placeholder={t(
                  'geofenceNotifications.fields.timesPerDay.placeholder'
                )}
              />
            </label>
          ) : null}

          {modalError ? (
            <p className="text-sm text-red-500">{modalError}</p>
          ) : null}
        </div>
      </Modal>

      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setRuleToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title={t('geofenceNotifications.deleteTitle')}
        description={
          ruleToDelete?.dspId
            ? t('geofenceNotifications.deleteDescription', {
                dsp: idToDspLabel.get(ruleToDelete.dspId) ?? 'this DSP'
              })
            : t('geofenceNotifications.deleteDescriptionGeneric')
        }
        isLoading={isSaving}
      />
    </div>
  );
};

export default GeofenceNotificationsPanel;
