import { useEffect, useMemo, useState } from 'react';

import { useGetCareCoordinatorList } from '@api/careCoordinator';
import {
  downloadFile,
  type FileListRowDTO,
  type FilesListPayload,
  usePatientFilesList
} from '@api/files';
import {
  fetchPatientProfileImageBlob,
  useGetClientById,
  useGetClientHoursBalance,
  useGetPatientChecklistItems
} from '@api/patient';
import { useGetTagAssignments } from '@api/tags';
import { PaginatedData } from '@api/types';
import { CareCoordinatorDTO } from '@api/types/careCoordinator.dto';
import { ClientDTO } from '@api/types/client.dto';
import { USER_ROLE } from '@api/types/user.dto';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { combineName, formatPhoneNumber, showToast } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Chip from '@lib/Common/Chip';
import Icon from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import ClientAuditExportModal from './ClientAuditExportModal';
import ClientContactNotesHistoryModal from './ClientContactNotesHistoryModal';
import {
  CLIENT_FORM_PRIMARY_TABS,
  type ClientFormPrimaryTabId
} from './clientFormTabs.constants';
import { formatHours } from './clientHoursHistory.constants';
import ClientHoursHistoryModal from './ClientHoursHistoryModal';
import ClientFormTabBar from './components/ClientFormTabBar';
import { mapCaregiverPatientsToChipItems } from './mapCaregiverPatientsToChipItems';
import {
  parseCarePlanLabelText,
  parseClientChecklistRows
} from './utils/clientChecklistItems';

const sectionTitleClass = 'text-base font-semibold text-primary font-outfit';

const Panel = ({
  title,
  children,
  className
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={clsx(
      'rounded-xl border border-border bg-card p-5 sm:p-6 flex flex-col gap-4',
      className
    )}
  >
    <h3 className={sectionTitleClass}>{title}</h3>
    {children}
  </div>
);

const Field = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex flex-col gap-1 min-w-0">
    <span className="text-xs font-medium text-muted-foreground">{label}</span>
    <span className="text-sm font-semibold text-foreground break-words">
      {value === null || value === undefined || value === '' ? '—' : value}
    </span>
  </div>
);

function clientInitials(first?: string, last?: string): string {
  const a = first?.trim().charAt(0) ?? '';
  const b = last?.trim().charAt(0) ?? '';
  return (a + b).toUpperCase() || '—';
}

function normalizeClientRecord(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object') return {};
  const p = payload as Record<string, unknown>;
  if (p.data && typeof p.data === 'object' && !Array.isArray(p.data)) {
    return p.data as Record<string, unknown>;
  }
  return p;
}

const ChecklistList = ({
  items,
  emptyText
}: {
  items: { id: string; label: string }[];
  emptyText: string;
}) =>
  items.length === 0 ? (
    <p className="text-sm text-muted-foreground">{emptyText}</p>
  ) : (
    <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
      {items.map((item) => (
        <li
          key={item.id}
          className="px-3 py-2.5 text-sm font-medium text-foreground bg-card"
        >
          {item.label}
        </li>
      ))}
    </ul>
  );

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'] as const;
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    sizes.length - 1
  );
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

type ClientDetailProps = {
  clientId: string;
  onClose: () => void;
};

const ClientDetail = ({ clientId, onClose }: ClientDetailProps) => {
  const { t } = useTranslation(['clients', 'common']);
  const perm = usePermission('CLIENTS');
  const authUser = useAppSelector(currentUser);
  const roleSlug = authUser?.role?.slug as string | undefined;
  const canAuditExport =
    roleSlug === USER_ROLE.ADMIN || roleSlug === USER_ROLE.SUPERADMIN;

  const [activeTab, setActiveTab] = useState<ClientFormPrimaryTabId>(
    CLIENT_FORM_PRIMARY_TABS.information
  );
  const [profileUrl, setProfileUrl] = useState<string | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [contactNotesOpen, setContactNotesOpen] = useState(false);
  const [hoursHistoryOpen, setHoursHistoryOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);

  const { data: clientPayload, isLoading } = useGetClientById(
    clientId,
    Boolean(clientId) && perm.canView
  );

  const raw = useMemo(
    () => normalizeClientRecord(clientPayload),
    [clientPayload]
  );

  const client = raw as ClientDTO & Record<string, unknown>;
  const clientName = combineName({
    names: [String(raw.firstName ?? ''), String(raw.lastName ?? '')]
  }).trim();

  const checklistTabActive =
    activeTab === CLIENT_FORM_PRIMARY_TABS.checklist && Boolean(clientId);
  const { data: checklistState, isLoading: isChecklistLoading } =
    useGetPatientChecklistItems(clientId, checklistTabActive && perm.canView);

  const { careSupports, otherChecklist } = useMemo(() => {
    const { carePlanItems, otherChecklistItems } = parseClientChecklistRows(
      checklistState?.carePlanLabels
    );
    const toListItem = (row: { id: string; label: unknown }) => ({
      id: row.id,
      label: parseCarePlanLabelText(row.label)
    });
    return {
      careSupports: carePlanItems.map(toListItem),
      otherChecklist: otherChecklistItems.map(toListItem)
    };
  }, [checklistState]);

  const dspChipItems = mapCaregiverPatientsToChipItems(
    client.caregiverPatients as Parameters<
      typeof mapCaregiverPatientsToChipItems
    >[0]
  );

  const { data: tagRows = [] } = useGetTagAssignments(
    'patient',
    clientId,
    Boolean(clientId) && perm.canView
  );

  const { data: ccApi } = useGetCareCoordinatorList<CareCoordinatorDTO>({
    page: 1,
    limit: 500
  });

  const careCoordinatorName = useMemo(() => {
    const ccId = raw.careCoordinatorId as string | undefined;
    if (!ccId) return '—';
    const rows =
      (ccApi as PaginatedData<CareCoordinatorDTO> | undefined)?.rows ?? [];
    const match = rows.find((cc) => cc.id === ccId);
    if (match) {
      return combineName({ names: [match.firstName, match.lastName] }) || '—';
    }
    for (const cc of rows) {
      if ((cc.clientIds ?? []).includes(clientId)) {
        return combineName({ names: [cc.firstName, cc.lastName] }) || '—';
      }
    }
    return '—';
  }, [ccApi, clientId, raw.careCoordinatorId]);

  const { data: filesPage, isFetching: isFilesFetching } = usePatientFilesList(
    clientId,
    Boolean(clientId) && perm.canView
  );
  const uploadedFiles: FileListRowDTO[] =
    (filesPage as FilesListPayload | undefined)?.data ?? [];

  const hoursTabActive =
    activeTab === CLIENT_FORM_PRIMARY_TABS.hours && Boolean(clientId);
  const { data: hoursBalance } = useGetClientHoursBalance(
    clientId,
    undefined,
    hoursTabActive
  );

  useEffect(() => {
    const fileId =
      typeof raw.profileImageFileId === 'string'
        ? raw.profileImageFileId
        : null;
    if (!fileId) {
      setProfileUrl(null);
      return;
    }
    let cancelled = false;
    setIsProfileLoading(true);
    void fetchPatientProfileImageBlob(clientId)
      .then(({ blob }) => {
        if (cancelled) return;
        setProfileUrl(URL.createObjectURL(blob));
      })
      .catch(() => {
        if (!cancelled) setProfileUrl(null);
      })
      .finally(() => {
        if (!cancelled) setIsProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, raw.profileImageFileId]);

  useEffect(
    () => () => {
      if (profileUrl) URL.revokeObjectURL(profileUrl);
    },
    [profileUrl]
  );

  const yesNo = (v: boolean) => (v ? t('detail.yes') : t('detail.no'));

  const primaryTabs = useMemo(
    () => [
      {
        id: CLIENT_FORM_PRIMARY_TABS.information,
        label: t('formTabs.information')
      },
      { id: CLIENT_FORM_PRIMARY_TABS.hours, label: t('formTabs.hours') },
      {
        id: CLIENT_FORM_PRIMARY_TABS.checklist,
        label: t('formTabs.checklists')
      },
      {
        id: CLIENT_FORM_PRIMARY_TABS.documents,
        label: t('formTabs.documents')
      }
    ],
    [t]
  );

  const handleDownload = async (row: FileListRowDTO) => {
    try {
      await downloadFile(row.id, row.originalFilename);
    } catch {
      showToast(t('detail.downloadError'), 'ERROR');
    }
  };

  if (!perm.canView) {
    return (
      <p className="p-8 text-center text-muted-foreground">
        {t('detail.accessDenied')}
      </p>
    );
  }

  if (isLoading) {
    return (
      <div className="relative min-h-[420px] rounded-xl border border-border bg-card">
        <SectionLoader className="bg-card/90 rounded-xl" />
      </div>
    );
  }

  if (!raw.id) {
    return (
      <p className="p-8 text-center text-muted-foreground">
        {t('detail.notFound')}
      </p>
    );
  }

  const lastCallAt = typeof raw.lastCallAt === 'string' ? raw.lastCallAt : null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="shrink-0 flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={t('common:buttons.back')}
            >
              <Icon name="backarrow" className="icon-wrapper size-4" />
            </button>
            <h1 className="truncate text-base font-semibold text-foreground sm:text-lg">
              {t('viewClient')}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Icon name="lock" className="icon-wrapper w-3.5 h-3.5" />
              {t('detail.viewOnlyBadge')}
            </span>
            {canAuditExport ? (
              <Button
                title={t('audit.button')}
                variant="danger"
                onClick={() => setAuditOpen(true)}
                className="rounded-lg! py-2! px-4! text-sm font-semibold!"
                parentClassName="shrink-0"
              />
            ) : null}
          </div>
        </div>

        <ClientFormTabBar
          tabs={primaryTabs}
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as ClientFormPrimaryTabId)}
          variant="pills"
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          {activeTab === CLIENT_FORM_PRIMARY_TABS.information && (
            <div className="flex flex-col gap-6">
              <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary/25 bg-primary/10">
                    {isProfileLoading ? (
                      <SectionLoader size="h-8 w-8 border-[3px]!" />
                    ) : profileUrl ? (
                      <img
                        src={profileUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-lg font-bold text-primary">
                        {clientInitials(
                          String(raw.firstName ?? ''),
                          String(raw.lastName ?? '')
                        )}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl font-bold text-foreground break-words">
                      {clientName || '—'}
                    </h2>
                    {raw.status ? (
                      <p className="text-sm text-muted-foreground mt-1 capitalize">
                        {t(`status.${String(raw.status).toLowerCase()}`, {
                          defaultValue: String(raw.status)
                        })}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Panel title={t('formSections.personalInformation')}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                    <Field
                      label={t('form.firstName')}
                      value={raw.firstName as string}
                    />
                    <Field
                      label={t('form.lastName')}
                      value={raw.lastName as string}
                    />
                    <Field
                      label={t('form.phone')}
                      value={formatPhoneNumber(String(raw.phone ?? ''))}
                    />
                    <Field
                      label={t('form.primaryContactName')}
                      value={raw.primaryContactName as string}
                    />
                    <Field
                      label={t('form.primaryContactPhone')}
                      value={formatPhoneNumber(
                        String(raw.primaryContactPhone ?? '')
                      )}
                    />
                  </div>
                  <div className="border-t border-border pt-4 flex flex-col gap-1">
                    <span className="text-xs font-medium text-muted-foreground">
                      {t('form.lastClientRelationsCall')}
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {lastCallAt
                          ? formatDateTime12Hour(lastCallAt)
                          : t('form.noClientRelationsCall')}
                      </span>
                      <button
                        type="button"
                        className="text-sm font-medium text-primary hover:underline"
                        onClick={() => setContactNotesOpen(true)}
                      >
                        {t('form.viewContactNotes')}
                      </button>
                    </div>
                  </div>
                </Panel>

                <Panel title={t('formSections.clientStatusAndTeam')}>
                  <div className="flex flex-col gap-4">
                    <Field
                      label={t('columns.careCoordinator')}
                      value={careCoordinatorName}
                    />
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-2">
                        {t('columns.dsp')}
                      </p>
                      {dspChipItems.length ? (
                        <Chip items={dspChipItems} />
                      ) : (
                        <span className="text-sm font-semibold">—</span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-2">
                        {t('form.tagsOptional')}
                      </p>
                      {tagRows.length ? (
                        <div className="flex flex-wrap gap-2">
                          {tagRows.map((tag) => (
                            <span
                              key={tag.assignmentId}
                              className="inline-flex rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium"
                            >
                              {tag.label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm font-semibold">—</span>
                      )}
                    </div>
                  </div>
                </Panel>
              </div>

              <Panel title={t('formSections.address')}>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
                  <Field
                    label={t('form.address')}
                    value={raw.address as string}
                  />
                  <Field label={t('form.city')} value={raw.city as string} />
                  <Field
                    label={t('form.zipCode')}
                    value={
                      (raw.zipCode as string) ||
                      (raw.pincode as string) ||
                      undefined
                    }
                  />
                  <Field label={t('form.state')} value={raw.state as string} />
                  <Field
                    label={t('form.county')}
                    value={raw.county as string}
                  />
                </div>
              </Panel>

              <Panel title={t('formSections.careSettings')}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                  <Field
                    label={t('form.evvException')}
                    value={yesNo(Boolean(raw.evvException))}
                  />
                  <Field
                    label={t('form.allowTwoToOneCare')}
                    value={yesNo(Boolean(raw.allowTwoToOneCare))}
                  />
                  <Field
                    label={t('form.mileageAllowed')}
                    value={yesNo(Boolean(raw.mileageAllowed))}
                  />
                  <Field
                    label={t('form.medicationSupportRequired')}
                    value={yesNo(Boolean(raw.medicationSupportRequired))}
                  />
                </div>
              </Panel>
            </div>
          )}

          {activeTab === CLIENT_FORM_PRIMARY_TABS.checklist && (
            <div className="flex flex-col gap-5">
              <p className="text-sm text-muted-foreground">
                {t('checklistTab.viewDescription')}
              </p>
              {isChecklistLoading ? (
                <div className="relative min-h-[200px]">
                  <SectionLoader className="bg-card/90" />
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <Panel title={t('form.carePlanChecklist')}>
                    <ChecklistList
                      items={careSupports}
                      emptyText={t('form.noCarePlanItems')}
                    />
                  </Panel>
                  <Panel title={t('form.otherChecklistTitle')}>
                    <ChecklistList
                      items={otherChecklist}
                      emptyText={t('detail.noOtherChecklist')}
                    />
                  </Panel>
                </div>
              )}
            </div>
          )}

          {activeTab === CLIENT_FORM_PRIMARY_TABS.hours && (
            <div className="flex flex-col gap-6 max-w-3xl">
              <Panel title={t('formSections.hourBalances')}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label={t('form.rgAllocatedBalance')}
                    value={
                      raw.availableHours != null
                        ? `${formatHours(Number(raw.availableHours))} hrs`
                        : '—'
                    }
                  />
                  <Field
                    label={t('form.totalAllocatedHours')}
                    value={
                      raw.monthlyHoursAllocation != null
                        ? `${formatHours(Number(raw.monthlyHoursAllocation))} hrs`
                        : '—'
                    }
                  />
                  <Field
                    label={t('formSections.dateOfService')}
                    value={
                      raw.dateOfService
                        ? String(raw.dateOfService).slice(0, 10)
                        : '—'
                    }
                  />
                </div>
              </Panel>
              {hoursBalance && hoursTabActive ? (
                <Panel title={t('formSections.availableHoursManagement')}>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field
                      label={t('detail.hoursMonth')}
                      value={hoursBalance.month ?? '—'}
                    />
                    <Field
                      label={t('detail.rgAllocatedBalance')}
                      value={`${formatHours(hoursBalance.rgAllocatedBalance ?? null)} hrs`}
                    />
                    <Field
                      label={t('detail.clientTotalAllocated')}
                      value={`${formatHours(hoursBalance.clientTotalAllocatedHours ?? null)} hrs`}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    title={t('detail.viewHoursHistory')}
                    onClick={() => setHoursHistoryOpen(true)}
                    className="rounded-10px! mt-2 w-fit"
                  />
                </Panel>
              ) : null}
            </div>
          )}

          {activeTab === CLIENT_FORM_PRIMARY_TABS.documents && (
            <section className="flex flex-col gap-3">
              <h3 className={sectionTitleClass}>
                {t('formSections.clientFilesAndCareSupports')}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t('detail.filesViewDescription')}
              </p>
              <div className="rounded-lg border border-border overflow-hidden">
                <p className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground border-b border-border bg-muted/40">
                  {t('form.uploadedFiles')}
                </p>
                {isFilesFetching && uploadedFiles.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-muted-foreground">
                    {t('common:accessibility.loadingSection')}
                  </p>
                ) : uploadedFiles.length === 0 ? (
                  <p className="px-4 py-8 text-sm text-muted-foreground text-center">
                    {t('detail.noFiles')}
                  </p>
                ) : (
                  <ul className="divide-y divide-border bg-card">
                    {uploadedFiles.map((row) => (
                      <li
                        key={row.id}
                        className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm"
                      >
                        <Icon
                          name="doc"
                          className="icon-wrapper w-4 h-4 text-muted-foreground shrink-0"
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {row.originalFilename}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatFileSize(row.byteSize)}
                        </span>
                        <Button
                          type="button"
                          variant="none"
                          onClick={() => void handleDownload(row)}
                          icon={
                            <Icon
                              name="download"
                              className="icon-wrapper w-4 h-4 text-teal-900"
                            />
                          }
                          className="p-1.5! min-w-0"
                        >
                          <span className="sr-only">
                            {t('form.downloadNamedFile', {
                              filename: row.originalFilename
                            })}
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}
        </div>

        <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-border px-4 py-4 sm:px-6 bg-muted/10">
          <p className="inline-flex items-start gap-2 text-xs sm:text-sm text-muted-foreground max-w-xl">
            <Icon
              name="info"
              className="icon-wrapper w-4 h-4 shrink-0 mt-0.5"
            />
            {t('detail.viewOnlyFooter')}
          </p>
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:ml-auto">
            <Button
              type="button"
              variant="filled"
              title={t('common:buttons.close')}
              onClick={onClose}
              className="rounded-xl"
            />
          </div>
        </div>
      </div>

      <ClientContactNotesHistoryModal
        isOpen={contactNotesOpen}
        onClose={() => setContactNotesOpen(false)}
        clientId={clientId}
        clientName={clientName}
      />
      <ClientHoursHistoryModal
        isOpen={hoursHistoryOpen}
        onClose={() => setHoursHistoryOpen(false)}
        clientId={clientId}
        clientName={clientName}
      />
      {canAuditExport ? (
        <ClientAuditExportModal
          isOpen={auditOpen}
          onClose={() => setAuditOpen(false)}
          clientId={clientId}
          clientName={clientName}
        />
      ) : null}
    </div>
  );
};

export default ClientDetail;
