import { useMemo, useState } from 'react';

import {
  useCreateNotificationTemplate,
  useDeleteNotificationTemplate,
  useGetNotificationTemplateAvailability,
  useGetNotificationTemplateCatalog,
  useGetNotificationTemplates,
  useUpsertNotificationTemplateAvailability,
  useUpdateNotificationTemplate,
  useUpdateNotificationTemplateStatus
} from '@api/notificationTemplate';
import {
  NotificationTemplateAvailabilityDTO,
  NotificationTemplateChannel,
  NotificationTemplateContentByChannel,
  NotificationTemplateDTO
} from '@api/types/notificationTemplate.dto';
import {
  WORKFLOW_TARGET_OPTIONS,
  workflowTargetLabel
} from '@features/admin/Workflows/constants/workflowTargets';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  buildNotificationFieldCatalog,
  resolveAvailabilitySection,
  type NotificationFieldCatalog
} from '../utils/notificationFieldCatalog';

import DspApplicationInviteEmailPanel from './DspApplicationInviteEmailPanel';
import GeofenceNotificationsPanel from './GeofenceNotificationsTab';
import RemainingHoursAlertsPanel from './RemainingHoursAlertsTab';

type NotificationSectionTab =
  | 'templates'
  | 'emailTemplates'
  | 'geofence'
  | 'remainingHours';

type TemplateFormState = {
  id?: string;
  name: string;
  channels: NotificationTemplateChannel[];
  contentByChannel: NotificationTemplateContentByChannel;
  isActive: boolean;
};

type AvailabilityFormState = {
  templateId: string;
  moduleFields: Record<string, string[]>;
};

type PendingAvailabilityRemoval = {
  row: Partial<NotificationTemplateAvailabilityDTO>;
  templateId: string;
  mode: 'persisted' | 'draft';
};

type SortColumn = 'name' | 'channel' | 'subject' | 'isActive' | 'createdAt';
type SortOrder = 'ASC' | 'DESC';

const channelOptions: Array<{
  value: NotificationTemplateChannel;
  labelKey: string;
}> = [
  { value: 'IN_APP', labelKey: 'notifications.channels.IN_APP' },
  { value: 'EMAIL', labelKey: 'notifications.channels.EMAIL' },
  { value: 'TEXT', labelKey: 'notifications.channels.TEXT' },
  { value: 'PHONE_CALL', labelKey: 'notifications.channels.PHONE_CALL' }
];

const getModuleOptions = (
  catalog: NotificationFieldCatalog
): OptionTypeGlobal[] => {
  const known = WORKFLOW_TARGET_OPTIONS.filter(
    (option) => Object.keys(catalog[String(option.value)] ?? {}).length > 0
  ).map((option) => ({
    value: String(option.value),
    label: String(option.label)
  }));
  const knownValues = new Set(known.map((option) => option.value));
  const extra = Object.keys(catalog)
    .filter((module) => !knownValues.has(module))
    .map((module) => ({ value: module, label: workflowTargetLabel(module) }));
  return [...known, ...extra];
};

const emptyForm: TemplateFormState = {
  name: '',
  channels: ['IN_APP'],
  contentByChannel: {
    IN_APP: { body: '' }
  },
  isActive: false
};

const emptyAvailabilityForm: AvailabilityFormState = {
  templateId: '',
  moduleFields: {}
};

const getRows = (data: unknown): Partial<NotificationTemplateDTO>[] => {
  const payload = data as { rows?: Partial<NotificationTemplateDTO>[] };
  return payload?.rows ?? [];
};

const getAvailabilityRows = (
  data: unknown
): Partial<NotificationTemplateAvailabilityDTO>[] => {
  return Array.isArray(data)
    ? (data as Partial<NotificationTemplateAvailabilityDTO>[])
    : [];
};

const getErrorMessage = (error: unknown, fallback: string) => {
  const responseData = (error as { response?: { data?: { message?: string } } })
    ?.response?.data;
  return responseData?.message || fallback;
};

const toForm = (
  template: Partial<NotificationTemplateDTO>
): TemplateFormState => ({
  id: template.id,
  name: template.name ?? '',
  channels: Array.isArray(template.channels)
    ? template.channels
    : template.channel
      ? [template.channel]
      : ['IN_APP'],
  contentByChannel:
    template.contentByChannel &&
    Object.keys(template.contentByChannel).length > 0
      ? template.contentByChannel
      : template.channel
        ? {
            [template.channel]: {
              body: template.body ?? '',
              ...(template.channel === 'EMAIL'
                ? { subject: template.subject ?? '' }
                : {})
            }
          }
        : {
            IN_APP: { body: template.body ?? '' }
          },
  isActive: template.isActive ?? true
});

const getTemplateChannels = (
  template: Partial<NotificationTemplateDTO>
): NotificationTemplateChannel[] =>
  Array.isArray(template.channels) && template.channels.length
    ? template.channels
    : template.channel
      ? [template.channel]
      : [];

const getFieldOptions = (catalog: NotificationFieldCatalog, module: string) =>
  Object.entries(catalog[module] ?? {}).map(([value, def]) => ({
    value,
    label: def.section ? `${def.label} (${def.section})` : def.label
  }));

const getFieldLabel = (
  catalog: NotificationFieldCatalog,
  module: string,
  field?: string
) => {
  if (!field) return '-';
  return catalog[module]?.[field]?.label ?? field;
};

const NotificationsTab = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data: catalogData } = useGetNotificationTemplateCatalog();
  const fieldCatalog = useMemo(
    () => buildNotificationFieldCatalog(catalogData),
    [catalogData]
  );
  const moduleOptions = useMemo(
    () => getModuleOptions(fieldCatalog),
    [fieldCatalog]
  );
  const [sectionTab, setSectionTab] =
    useState<NotificationSectionTab>('templates');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<TemplateFormState>(emptyForm);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [availabilityForm, setAvailabilityForm] =
    useState<AvailabilityFormState>(emptyAvailabilityForm);
  const [isAvailabilityModalOpen, setIsAvailabilityModalOpen] = useState(false);
  const [pendingAvailabilityRemoval, setPendingAvailabilityRemoval] =
    useState<PendingAvailabilityRemoval | null>(null);
  const [templateToDelete, setTemplateToDelete] =
    useState<Partial<NotificationTemplateDTO> | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

  const localizedChannelOptions = useMemo(
    () =>
      channelOptions.map((option) => ({
        value: option.value,
        label: t(option.labelKey)
      })),
    [t]
  );

  const channelContent = useMemo(
    () =>
      ({
        IN_APP: {
          heading: t('notifications.channelContent.IN_APP.heading'),
          helper: t('notifications.channelContent.IN_APP.helper'),
          bodyLabel: t('notifications.channelContent.IN_APP.bodyLabel'),
          bodyPlaceholder: t(
            'notifications.channelContent.IN_APP.bodyPlaceholder'
          ),
          previewLabel: t('notifications.channelContent.IN_APP.previewLabel')
        },
        EMAIL: {
          heading: t('notifications.channelContent.EMAIL.heading'),
          helper: t('notifications.channelContent.EMAIL.helper'),
          bodyLabel: t('notifications.channelContent.EMAIL.bodyLabel'),
          bodyPlaceholder: t(
            'notifications.channelContent.EMAIL.bodyPlaceholder'
          ),
          previewLabel: t('notifications.channelContent.EMAIL.previewLabel')
        },
        TEXT: {
          heading: t('notifications.channelContent.TEXT.heading'),
          helper: t('notifications.channelContent.TEXT.helper'),
          bodyLabel: t('notifications.channelContent.TEXT.bodyLabel'),
          bodyPlaceholder: t(
            'notifications.channelContent.TEXT.bodyPlaceholder'
          ),
          previewLabel: t('notifications.channelContent.TEXT.previewLabel')
        },
        PHONE_CALL: {
          heading: t('notifications.channelContent.PHONE_CALL.heading'),
          helper: t('notifications.channelContent.PHONE_CALL.helper'),
          bodyLabel: t('notifications.channelContent.PHONE_CALL.bodyLabel'),
          bodyPlaceholder: t(
            'notifications.channelContent.PHONE_CALL.bodyPlaceholder'
          ),
          previewLabel: t(
            'notifications.channelContent.PHONE_CALL.previewLabel'
          )
        }
      }) satisfies Record<
        NotificationTemplateChannel,
        {
          heading: string;
          helper: string;
          bodyLabel: string;
          bodyPlaceholder: string;
          previewLabel: string;
        }
      >,
    [t]
  );

  const getSectionLabel = (module: string) =>
    t('notifications.moduleFieldsLabel', {
      module: workflowTargetLabel(module)
    });

  const channelLabel = (channel?: NotificationTemplateChannel) =>
    localizedChannelOptions.find((option) => option.value === channel)?.label ??
    t('notifications.channel');

  const params = useMemo(
    () => ({
      page: 1,
      limit: 100,
      search,
      sortColumn,
      sortOrder
    }),
    [search, sortColumn, sortOrder]
  );
  const { data, isLoading } = useGetNotificationTemplates(params);
  const { data: availabilityData } = useGetNotificationTemplateAvailability();
  const { mutate: createTemplate, isPending: isCreating } =
    useCreateNotificationTemplate();
  const { mutate: updateTemplate, isPending: isUpdating } =
    useUpdateNotificationTemplate();
  const { mutate: updateStatus } = useUpdateNotificationTemplateStatus();
  const { mutate: deleteTemplate, isPending: isDeletingTemplate } =
    useDeleteNotificationTemplate();
  const { mutate: upsertAvailability, mutateAsync: upsertAvailabilityAsync } =
    useUpsertNotificationTemplateAvailability();
  const templates = getRows(data);
  const availabilityRows = getAvailabilityRows(availabilityData);
  const selectedChannelSet = new Set(form.channels);
  const availabilityByTemplateId = useMemo(() => {
    return availabilityRows.reduce<
      Record<string, Partial<NotificationTemplateAvailabilityDTO>[]>
    >((acc, row) => {
      if (!row.module || !row.field || !fieldCatalog[row.module]?.[row.field]) {
        return acc;
      }
      row.templateIds?.forEach((templateId) => {
        if (!acc[templateId]) acc[templateId] = [];
        acc[templateId].push(row);
      });
      return acc;
    }, {});
  }, [availabilityRows, fieldCatalog]);
  const selectedAvailabilityTemplate = templates.find(
    (template) => template.id === availabilityForm.templateId
  );
  const selectedTemplateAvailabilityRows = availabilityForm.templateId
    ? (availabilityByTemplateId[availabilityForm.templateId] ?? [])
    : [];
  const draftAvailabilityRows = Object.entries(
    availabilityForm.moduleFields
  ).flatMap(([module, fields]) =>
    fields.map((field) => ({
      module,
      field
    }))
  );
  const selectedAvailabilityModules = Object.keys(
    availabilityForm.moduleFields
  );

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortOrder((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
      return;
    }
    setSortColumn(column);
    setSortOrder(column === 'createdAt' ? 'DESC' : 'ASC');
  };

  const renderSortHeader = (
    label: string,
    column: SortColumn,
    className = ''
  ) => (
    <button
      type="button"
      className={`inline-flex cursor-pointer items-center gap-1 text-left font-semibold ${className}`}
      onClick={() => handleSort(column)}
    >
      <span>{label}</span>
      <span className="text-10px">
        {sortColumn === column ? (sortOrder === 'ASC' ? '↑' : '↓') : '↕'}
      </span>
    </button>
  );

  const openCreate = () => {
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEdit = (template: Partial<NotificationTemplateDTO>) => {
    setForm(toForm(template));
    setIsModalOpen(true);
  };

  const openAddAvailability = (template: Partial<NotificationTemplateDTO>) => {
    if (!template.id) return;
    const existingModuleFields =
      availabilityByTemplateId[template.id]?.reduce<Record<string, string[]>>(
        (acc, row) => {
          if (!row.module || !row.field) return acc;
          if (!acc[row.module]) acc[row.module] = [];
          acc[row.module].push(row.field);
          return acc;
        },
        {}
      ) ?? {};
    setAvailabilityForm({
      templateId: template.id,
      moduleFields: existingModuleFields
    });
    setIsAvailabilityModalOpen(true);
  };

  const saveTemplate = () => {
    if (!form.name.trim()) {
      toast.error(t('notifications.errors.templateNameRequired'));
      return;
    }
    if (form.channels.length === 0) {
      toast.error(t('notifications.errors.selectAtLeastOneChannel'));
      return;
    }
    for (const channel of form.channels) {
      const content = form.contentByChannel[channel];
      if (!content?.body?.trim()) {
        toast.error(
          t('notifications.errors.channelBodyRequired', {
            channel: channelLabel(channel)
          })
        );
        return;
      }
      if (channel === 'EMAIL' && !content.subject?.trim()) {
        toast.error(t('notifications.errors.emailSubjectRequired'));
        return;
      }
    }

    const primaryChannel = form.channels[0];
    const primaryContent = form.contentByChannel[primaryChannel];
    const payload = {
      name: form.name.trim(),
      channels: form.channels,
      contentByChannel: form.contentByChannel,
      // Compatibility fields for older readers.
      channel: primaryChannel,
      subject:
        primaryChannel === 'EMAIL'
          ? (primaryContent?.subject?.trim() ?? null)
          : null,
      body: primaryContent?.body?.trim() ?? '',
      isActive: form.isActive
    };
    if (form.id) {
      updateTemplate(
        { id: form.id, data: payload },
        { onSuccess: () => setIsModalOpen(false) }
      );
      return;
    }
    createTemplate(payload, { onSuccess: () => setIsModalOpen(false) });
  };

  const saveAvailability = async () => {
    if (!availabilityForm.templateId) {
      toast.error(t('notifications.errors.templateRequired'));
      return;
    }
    const selectedPairs = draftAvailabilityRows;
    if (
      selectedPairs.length === 0 &&
      selectedTemplateAvailabilityRows.length === 0
    ) {
      toast.error(t('notifications.errors.selectAtLeastOneModuleField'));
      return;
    }
    const selectedKeys = new Set(
      selectedPairs.map(({ module, field }) => `${module}:${field}`)
    );
    const touchedPairs = [
      ...selectedPairs,
      ...selectedTemplateAvailabilityRows
        .filter((row) => row.module && row.field)
        .map((row) => ({
          module: row.module as string,
          field: row.field as string
        }))
    ];
    const uniqueTouchedPairs = touchedPairs.filter(
      (pair, index, array) =>
        array.findIndex(
          (item) => item.module === pair.module && item.field === pair.field
        ) === index
    );
    const upserts = uniqueTouchedPairs
      .map(({ module, field }) => {
        const shouldInclude = selectedKeys.has(`${module}:${field}`);
        const existingRow = availabilityRows.find(
          (row) => row.module === module && row.field === field
        );
        const currentTemplateIds = existingRow?.templateIds ?? [];
        const nextTemplateIds = shouldInclude
          ? Array.from(
              new Set([...currentTemplateIds, availabilityForm.templateId])
            )
          : currentTemplateIds.filter(
              (templateId) => templateId !== availabilityForm.templateId
            );

        if (
          currentTemplateIds.length === nextTemplateIds.length &&
          currentTemplateIds.every((templateId) =>
            nextTemplateIds.includes(templateId)
          )
        ) {
          return null;
        }

        return {
          module,
          section: resolveAvailabilitySection(
            fieldCatalog,
            module,
            field,
            existingRow?.section,
            getSectionLabel(module)
          ),
          field,
          templateIds: nextTemplateIds
        };
      })
      .filter((payload): payload is NonNullable<typeof payload> =>
        Boolean(payload)
      );

    if (upserts.length === 0) {
      setIsAvailabilityModalOpen(false);
      return;
    }

    try {
      await Promise.all(
        upserts.map((payload) => upsertAvailabilityAsync(payload))
      );
      toast.success(t('notifications.toast.availabilitySaved'));
      setIsAvailabilityModalOpen(false);
    } catch (error) {
      toast.error(
        getErrorMessage(error, t('notifications.toast.availabilitySaveFailed'))
      );
    }
  };

  const removeAvailabilityFromTemplate = (
    row: Partial<NotificationTemplateAvailabilityDTO>,
    templateId: string
  ) => {
    if (!row.module || !row.field) return;
    upsertAvailability(
      {
        module: row.module,
        section: resolveAvailabilitySection(
          fieldCatalog,
          row.module,
          row.field,
          row.section,
          getSectionLabel(row.module)
        ),
        field: row.field,
        templateIds: (row.templateIds ?? []).filter((id) => id !== templateId)
      },
      {
        onError: (error) => {
          toast.error(
            getErrorMessage(
              error,
              t('notifications.toast.removeModuleFieldFailed')
            )
          );
        }
      }
    );
  };

  const confirmAvailabilityRemoval = () => {
    if (!pendingAvailabilityRemoval) return;
    const { row, templateId, mode } = pendingAvailabilityRemoval;
    if (mode === 'draft') {
      if (!row.module || !row.field) {
        setPendingAvailabilityRemoval(null);
        return;
      }
      setAvailabilityForm((prev) => ({
        ...prev,
        moduleFields: {
          ...prev.moduleFields,
          [row.module as string]: (
            prev.moduleFields[row.module as string] ?? []
          ).filter((field) => field !== row.field)
        }
      }));
    } else {
      removeAvailabilityFromTemplate(row, templateId);
    }
    setPendingAvailabilityRemoval(null);
  };

  const confirmTemplateDelete = () => {
    if (!templateToDelete?.id) return;
    deleteTemplate(templateToDelete.id, {
      onSuccess: () => setTemplateToDelete(null)
    });
  };

  const updateChannelContent = (
    channel: NotificationTemplateChannel,
    patch: { body?: string; subject?: string | null }
  ) => {
    setForm((prev) => ({
      ...prev,
      contentByChannel: {
        ...prev.contentByChannel,
        [channel]: {
          ...(prev.contentByChannel[channel] ?? { body: '' }),
          ...patch
        }
      }
    }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-muted-foreground">
          {sectionTab === 'templates'
            ? t('notifications.subtitle')
            : sectionTab === 'emailTemplates'
              ? t('notifications.dspInviteEmail.subtitle')
              : sectionTab === 'geofence'
                ? t('geofenceNotifications.subtitle')
                : t('remainingHoursAlerts.subtitle')}
        </p>
        {sectionTab === 'templates' && perm.canCreate ? (
          <Button
            type="button"
            variant="filled"
            title={t('notifications.addTemplate')}
            className="rounded-10px"
            onClick={openCreate}
          />
        ) : null}
      </div>

      <div className="flex flex-wrap border-b border-border">
        {(
          [
            'templates',
            'emailTemplates',
            'geofence',
            'remainingHours'
          ] as NotificationSectionTab[]
        ).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSectionTab(tab)}
            className={clsx(
              'px-3 py-2 text-sm font-medium border-b-2 transition-colors',
              sectionTab === tab
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {t(`notifications.sectionTabs.${tab}`)}
          </button>
        ))}
      </div>

      {sectionTab === 'emailTemplates' ? (
        <DspApplicationInviteEmailPanel />
      ) : sectionTab === 'geofence' ? (
        <GeofenceNotificationsPanel />
      ) : sectionTab === 'remainingHours' ? (
        <RemainingHoursAlertsPanel />
      ) : (
        <>
          <InputField
            type="text"
            placeholder={t('notifications.searchTemplates')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            parentClassName="md:w-80"
          />

          <div className="overflow-x-auto rounded-14px border border-border">
            <div className="grid min-w-[1080px] grid-cols-[minmax(220px,1.2fr)_110px_minmax(140px,0.8fr)_minmax(240px,1.2fr)_90px_250px] gap-3 bg-muted px-4 py-3 text-xs font-semibold text-muted-foreground">
              {renderSortHeader(t('notifications.columns.name'), 'name')}
              {renderSortHeader(t('notifications.columns.channel'), 'channel')}
              {renderSortHeader(t('notifications.columns.subject'), 'subject')}
              <span>{t('notifications.columns.moduleFields')}</span>
              {renderSortHeader(
                t('notifications.columns.status'),
                'isActive',
                'justify-center'
              )}
              <span className="text-right">
                {t('notifications.columns.action')}
              </span>
            </div>
            {isLoading ? (
              <div className="px-4 py-6 text-sm text-muted-foreground">
                {t('notifications.loading')}
              </div>
            ) : templates.length ? (
              templates.map((template) => {
                const assignedRows = template.id
                  ? (availabilityByTemplateId[template.id] ?? [])
                  : [];
                const visibleRows = assignedRows.slice(0, 1);
                const hiddenRows = assignedRows.slice(1);
                const emailSubject =
                  template.contentByChannel?.EMAIL?.subject?.trim() ||
                  template.subject ||
                  '-';

                return (
                  <div
                    key={template.id}
                    className="grid min-w-[1080px] grid-cols-[minmax(220px,1.2fr)_110px_minmax(140px,0.8fr)_minmax(240px,1.2fr)_90px_250px] items-center gap-3 border-t border-border px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {template.name}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {getTemplateChannels(template).length ? (
                        getTemplateChannels(template).map((channel) => (
                          <span
                            key={`${template.id}-${channel}`}
                            className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary"
                          >
                            {channelLabel(channel)}
                          </span>
                        ))
                      ) : (
                        <span>-</span>
                      )}
                    </div>
                    <span className="truncate">{emailSubject}</span>
                    <div className="flex flex-wrap gap-2">
                      {visibleRows.length ? (
                        <>
                          {visibleRows.map((row) => (
                            <span
                              key={`${row.module}-${row.field}`}
                              className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs"
                            >
                              {workflowTargetLabel(row.module)} /{' '}
                              {getFieldLabel(fieldCatalog, row.module ?? '', row.field)}
                              {perm.canEdit && template.id && (
                                <button
                                  type="button"
                                  className="cursor-pointer text-muted-foreground hover:text-red-500"
                                  onClick={() =>
                                    setPendingAvailabilityRemoval({
                                      row,
                                      templateId: template.id as string,
                                      mode: 'persisted'
                                    })
                                  }
                                >
                                  x
                                </button>
                              )}
                            </span>
                          ))}
                          {hiddenRows.length > 0 && (
                            <Tooltip
                              content={
                                <span className="block max-w-72 whitespace-normal">
                                  {hiddenRows
                                    .map(
                                      (row) =>
                                        `${workflowTargetLabel(row.module)} / ${getFieldLabel(
                                          fieldCatalog,
                                          row.module ?? '',
                                          row.field
                                        )}`
                                    )
                                    .join(', ')}
                                </span>
                              }
                              placement="top"
                            >
                              <span className="inline-flex cursor-pointer rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                                +{hiddenRows.length}
                              </span>
                            </Tooltip>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {t('notifications.notAssigned')}
                        </span>
                      )}
                    </div>
                    <label className="inline-flex cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={template.isActive ?? false}
                        disabled={!perm.canEdit || !template.id}
                        onChange={(event) => {
                          if (!template.id) return;
                          if (
                            event.target.checked &&
                            assignedRows.length === 0
                          ) {
                            toast.error(
                              t(
                                'notifications.errors.assignModuleFieldBeforeActivate'
                              )
                            );
                            return;
                          }
                          updateStatus({
                            id: template.id,
                            isActive: event.target.checked
                          });
                        }}
                      />
                      <span className="w-11 h-6 bg-muted rounded-full peer peer-checked:bg-primarybtn relative after:content-[''] after:absolute after:top-1 after:left-1 after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-5" />
                    </label>
                    <div className="flex justify-end gap-2">
                      {perm.canEdit && (
                        <Button
                          type="button"
                          variant="outline"
                          title={t('notifications.fields')}
                          className="rounded-10px"
                          parentClassName="shrink-0"
                          onClick={() => openAddAvailability(template)}
                        />
                      )}
                      {perm.canEdit && (
                        <Button
                          type="button"
                          variant="outline"
                          title={t('notifications.edit')}
                          className="rounded-10px"
                          parentClassName="shrink-0"
                          onClick={() => openEdit(template)}
                        />
                      )}
                      {perm.canDelete && template.id && (
                        <Button
                          type="button"
                          variant="outline"
                          title={t('notifications.delete')}
                          className="rounded-10px text-red"
                          parentClassName="shrink-0"
                          onClick={() => setTemplateToDelete(template)}
                        />
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="px-4 py-6 text-sm text-muted-foreground">
                {t('notifications.empty')}
              </div>
            )}
          </div>
        </>
      )}

      {sectionTab === 'templates' ? (
        <>
          <Modal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            title={
              form.id
                ? t('notifications.editTemplate')
                : t('notifications.addNotificationTemplate')
            }
            width="lg"
            contentClassName="overflow-y-auto pr-1"
            footerClassName="shrink-0 bg-card"
            footer={
              <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <Button
                  type="button"
                  variant="outline"
                  title={t('notifications.cancel')}
                  className="rounded-10px font-semibold! px-6 w-full sm:w-auto"
                  parentClassName="w-full min-w-0 sm:w-auto"
                  onClick={() => setIsModalOpen(false)}
                />
                <Button
                  type="button"
                  variant="filled"
                  title={t('notifications.save')}
                  className="rounded-10px font-semibold! px-8 w-full sm:w-auto"
                  parentClassName="w-full min-w-0 sm:w-auto"
                  isLoading={isCreating || isUpdating}
                  onClick={saveTemplate}
                />
              </div>
            }
          >
            <div className="space-y-4">
              <InputField
                type="text"
                label={t('notifications.name')}
                isRequired
                value={form.name}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, name: event.target.value }))
                }
              />
              <Select
                label={t('notifications.channel')}
                isRequired
                isMulti
                isClearable={false}
                options={localizedChannelOptions}
                value={localizedChannelOptions.filter((option) =>
                  selectedChannelSet.has(option.value)
                )}
                onChange={(value) => {
                  const options = Array.isArray(value)
                    ? value
                    : value
                      ? [value]
                      : [];
                  const channels = options.map(
                    (option) => option.value as NotificationTemplateChannel
                  );
                  setForm((prev) => ({
                    ...prev,
                    channels,
                    contentByChannel:
                      channels.reduce<NotificationTemplateContentByChannel>(
                        (acc, channel) => {
                          acc[channel] = prev.contentByChannel[channel] ?? {
                            body: ''
                          };
                          return acc;
                        },
                        {}
                      )
                  }));
                }}
                className="cursor-pointer"
                parentClassName="!gap-0"
              />
              {form.channels.length > 0 ? (
                <div className="space-y-4">
                  {form.channels.map((channel) => {
                    const content = form.contentByChannel[channel] ?? {
                      body: ''
                    };
                    const channelMeta = channelContent[channel];
                    const bodyLength = content.body?.length ?? 0;
                    return (
                      <div
                        key={channel}
                        className="rounded-14px border border-border bg-card p-4 space-y-4"
                      >
                        <div className="rounded-10px border border-border bg-muted/40 p-3">
                          <h4 className="text-sm font-semibold text-foreground">
                            {channelMeta.heading}
                          </h4>
                          <p className="mt-1 text-xs leading-5 text-muted-foreground">
                            {channelMeta.helper}
                          </p>
                        </div>
                        {channel === 'EMAIL' && (
                          <InputField
                            type="text"
                            label={t('notifications.subject')}
                            isRequired
                            value={content.subject ?? ''}
                            onChange={(event) =>
                              updateChannelContent(channel, {
                                subject: event.target.value
                              })
                            }
                          />
                        )}
                        <label className="block text-sm font-medium text-muted-foreground">
                          {channelMeta.bodyLabel}{' '}
                          <span className="text-red-500">*</span>
                          <textarea
                            className="mt-2 min-h-32 w-full rounded-10px border border-border bg-card px-4 py-3 text-foreground"
                            value={content.body ?? ''}
                            placeholder={channelMeta.bodyPlaceholder}
                            onChange={(event) =>
                              updateChannelContent(channel, {
                                body: event.target.value
                              })
                            }
                          />
                          <span className="mt-1 block text-xs font-normal text-muted-foreground">
                            {channel === 'TEXT'
                              ? t('notifications.smsCharHint', {
                                  count: bodyLength
                                })
                              : t('notifications.placeholderHint')}
                          </span>
                        </label>
                        <div className="rounded-10px border border-border bg-card p-4">
                          <p className="text-xs font-semibold uppercase tracking-0.3px text-muted-foreground">
                            {channelMeta.previewLabel}
                          </p>
                          {channel === 'EMAIL' && (
                            <p className="mt-3 text-sm font-semibold text-foreground">
                              {content.subject ||
                                t('notifications.emailSubjectPreview')}
                            </p>
                          )}
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">
                            {content.body || channelMeta.bodyPlaceholder}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-14px border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                  {t('notifications.selectChannelsHint')}
                </div>
              )}
            </div>
          </Modal>

          <Modal
            isOpen={isAvailabilityModalOpen}
            onClose={() => setIsAvailabilityModalOpen(false)}
            title={t('notifications.addModuleField')}
            width="lg"
            contentClassName="overflow-y-auto pr-1"
            footerClassName="shrink-0 bg-card"
            footer={
              <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <Button
                  type="button"
                  variant="outline"
                  title={t('notifications.cancel')}
                  className="rounded-10px font-semibold! px-6 w-full sm:w-auto"
                  parentClassName="w-full min-w-0 sm:w-auto"
                  onClick={() => setIsAvailabilityModalOpen(false)}
                />
                <Button
                  type="button"
                  variant="filled"
                  title={t('notifications.save')}
                  className="rounded-10px font-semibold! px-8 w-full sm:w-auto"
                  parentClassName="w-full min-w-0 sm:w-auto"
                  onClick={() => void saveAvailability()}
                />
              </div>
            }
          >
            <div className="space-y-4">
              <div className="rounded-14px border border-border bg-muted/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-0.3px text-muted-foreground">
                  {t('notifications.availability.template')}
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {selectedAvailabilityTemplate?.name ?? '-'}
                </p>
              </div>
              <div className="rounded-14px border border-border p-4">
                <p className="text-xs font-semibold uppercase tracking-0.3px text-muted-foreground">
                  {t('notifications.availability.assignedModuleFields')}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {draftAvailabilityRows.length ? (
                    draftAvailabilityRows.map((row) => (
                      <span
                        key={`${row.module}-${row.field}`}
                        className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm"
                      >
                        {workflowTargetLabel(row.module)} /{' '}
                        {getFieldLabel(fieldCatalog, row.module ?? '', row.field)}
                        {availabilityForm.templateId && (
                          <button
                            type="button"
                            className="cursor-pointer text-muted-foreground hover:text-red-500"
                            onClick={() =>
                              setPendingAvailabilityRemoval({
                                row,
                                templateId: availabilityForm.templateId,
                                mode: 'draft'
                              })
                            }
                          >
                            x
                          </button>
                        )}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      {t('notifications.availability.noModuleFieldsAssigned')}
                    </span>
                  )}
                </div>
              </div>
              <div className="border-t border-border pt-4">
                <p className="text-sm font-semibold text-foreground">
                  {t('notifications.availability.selectModuleFields')}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('notifications.availability.selectModuleFieldsHint')}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {t('notifications.availability.modules')}{' '}
                  <span className="text-red-500">*</span>
                </p>
                <Select
                  isMulti
                  isClearable
                  placeholder={t('notifications.availability.selectModules')}
                  options={moduleOptions}
                  value={moduleOptions.filter((option) =>
                    selectedAvailabilityModules.includes(option.value)
                  )}
                  onChange={(value) => {
                    const selected = (value as OptionTypeGlobal[] | null) ?? [];
                    setAvailabilityForm((prev) => {
                      const nextModuleFields = selected.reduce<
                        Record<string, string[]>
                      >((acc, option) => {
                        acc[option.value] =
                          prev.moduleFields[option.value] ?? [];
                        return acc;
                      }, {});
                      return { ...prev, moduleFields: nextModuleFields };
                    });
                  }}
                  className="cursor-pointer"
                  parentClassName="!gap-0 mt-2"
                />
              </div>
              {selectedAvailabilityModules.length > 0 && (
                <div className="space-y-3">
                  {selectedAvailabilityModules.map((module) => (
                    <div
                      key={module}
                      className="rounded-10px border border-border p-3"
                    >
                      <p className="text-sm font-semibold text-foreground">
                        {t('notifications.moduleFieldsLabel', {
                          module: workflowTargetLabel(module)
                        })}
                      </p>
                      <Select
                        isMulti
                        isClearable
                        placeholder={t(
                          'notifications.availability.selectFields',
                          {
                            module: workflowTargetLabel(module)
                          }
                        )}
                        options={getFieldOptions(fieldCatalog, module)}
                        value={getFieldOptions(fieldCatalog, module).filter(
                          (field) =>
                            availabilityForm.moduleFields[module]?.includes(
                              field.value
                            )
                        )}
                        onChange={(value) => {
                          const selected =
                            (value as OptionTypeGlobal[] | null) ?? [];
                          setAvailabilityForm((prev) => ({
                            ...prev,
                            moduleFields: {
                              ...prev.moduleFields,
                              [module]: selected.map((field) => field.value)
                            }
                          }));
                        }}
                        className="cursor-pointer"
                        parentClassName="!gap-0 mt-2"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Modal>
          <DeleteModal
            isOpen={Boolean(pendingAvailabilityRemoval)}
            onClose={() => setPendingAvailabilityRemoval(null)}
            onConfirm={confirmAvailabilityRemoval}
            title={t('notifications.removeModuleFieldTitle')}
            description={t('notifications.removeModuleFieldDescription')}
            confirmButtonText={t('notifications.remove')}
            parentClassName="z-[60]"
          />
          <DeleteModal
            isOpen={Boolean(templateToDelete)}
            onClose={() => setTemplateToDelete(null)}
            onConfirm={confirmTemplateDelete}
            title={t('notifications.deleteTemplateTitle')}
            description={
              templateToDelete?.name
                ? t('notifications.deleteTemplateDescription', {
                    name: templateToDelete.name
                  })
                : t('notifications.deleteTemplateDescriptionGeneric')
            }
            isLoading={isDeletingTemplate}
          />
        </>
      ) : null}
    </div>
  );
};

export default NotificationsTab;
