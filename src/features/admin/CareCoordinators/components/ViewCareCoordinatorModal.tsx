import React, { useMemo } from 'react';

import { useGetCareCoordinatorById } from '@api/careCoordinator';
import {
  downloadCareCoordinatorFile,
  type FileListRowDTO,
  type FilesListPayload,
  useCareCoordinatorFilesList
} from '@api/files';
import { useGetPatientList } from '@api/patient';
import { useGetTagAssignments } from '@api/tags';
import {
  CareCoordinatorDTO,
  COORDINATOR_TYPE_LABELS,
  CoordinatorType
} from '@api/types/careCoordinator.dto';
import {
  AssignedClientPills,
  listItemsFromCommaField,
  TruncatedDetailListField,
  UserDetailField,
  UserModalSectionHeading,
  UserViewOnlyFooter,
  ViewUserModalTitle
} from '@features/admin/AllUsers/components/userModalShared';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import { formatPhoneNumber, showToast } from '@/helper';
import { formatDateTime12Hour } from '@/helper/dateUtils';

function displayOrNotProvided(
  raw: string | null | undefined,
  notProvided: string
): { text: string; muted: boolean } {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return { text: notProvided, muted: true };
  }
  return { text: trimmed, muted: false };
}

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

function normalizeCoordinatorClientIds(
  raw: Partial<CareCoordinatorDTO> & Record<string, unknown>
): string[] {
  const toIdStrings = (arr: unknown): string[] => {
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => {
        if (item == null) return '';
        if (typeof item === 'object' && 'id' in item) {
          return String((item as { id: unknown }).id);
        }
        return String(item);
      })
      .filter((id) => id.length > 0);
  };

  const fromClientIds = toIdStrings(raw.clientIds);
  if (fromClientIds.length > 0) return fromClientIds;

  const fromClients = toIdStrings(raw.clients);
  if (fromClients.length > 0) return fromClients;

  return toIdStrings(raw.patients);
}

interface ViewCareCoordinatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  coordinatorId: string | null;
}

const ViewCareCoordinatorModal: React.FC<ViewCareCoordinatorModalProps> = ({
  isOpen,
  onClose,
  coordinatorId
}) => {
  const { t } = useTranslation(['careCoordinators', 'common']);

  const { data: coordinator, isLoading: isCoordinatorLoading } =
    useGetCareCoordinatorById(coordinatorId, isOpen && Boolean(coordinatorId));

  const { data: filesPage, isFetching: isFilesFetching } =
    useCareCoordinatorFilesList(
      coordinatorId,
      isOpen && Boolean(coordinatorId)
    );

  const uploadedFiles: FileListRowDTO[] =
    (filesPage as FilesListPayload | undefined)?.data ?? [];

  const { data: patientList } = useGetPatientList({ optionsOnly: true });
  const clientLabelById = useMemo(() => {
    const map = new Map<string, string>();
    const rows = Array.isArray(patientList) ? patientList : [];
    for (const c of rows) {
      if (!c?.id) continue;
      const label = `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim();
      map.set(String(c.id), label || '—');
    }
    return map;
  }, [patientList]);

  const { data: ccAssignmentRows = [] } = useGetTagAssignments(
    'care-coordinator',
    coordinatorId,
    isOpen && Boolean(coordinatorId)
  );

  const tagLabels = useMemo(
    () =>
      ccAssignmentRows
        .map((row) => row.label?.trim())
        .filter((label): label is string => Boolean(label)),
    [ccAssignmentRows]
  );

  const rawCoordinator = coordinator as
    | (Partial<CareCoordinatorDTO> & Record<string, unknown>)
    | undefined;

  const clientIds = rawCoordinator
    ? normalizeCoordinatorClientIds(rawCoordinator)
    : [];

  const typeKey = coordinator?.type as CoordinatorType | undefined;
  const typeLabel = typeKey
    ? t(`types.${typeKey}`, {
        defaultValue: COORDINATOR_TYPE_LABELS[typeKey] ?? typeKey
      })
    : '—';

  const notProvided = t('viewModal.notProvided');

  const handleDownload = async (row: FileListRowDTO) => {
    try {
      await downloadCareCoordinatorFile(row.id, row.originalFilename);
    } catch {
      showToast(t('viewModal.downloadError'), 'ERROR');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <ViewUserModalTitle
          title={t('viewModal.title')}
          badgeLabel={t('viewModal.viewOnlyBadge')}
        />
      }
      width="sm"
      className="rounded-lg shadow-xl"
      id="view-care-coordinator-modal"
      modalBodyRGClassName="max-h-[min(70dvh,560px)]"
    >
      {isCoordinatorLoading ? (
        <div className="relative min-h-[320px]">
          <SectionLoader className="bg-card/90" />
        </div>
      ) : !coordinator ? (
        <p className="text-sm text-muted-foreground">
          {t('viewModal.notFound')}
        </p>
      ) : (
        <div className="flex flex-col gap-6 pb-1">
          <section className="flex flex-col gap-4">
            <UserModalSectionHeading
              title={t('formSections.personalInformation')}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              <UserDetailField
                label={t('form.firstName')}
                value={coordinator.firstName}
              />
              <UserDetailField
                label={t('form.lastName')}
                value={coordinator.lastName}
              />
              <UserDetailField
                label={t('form.phone')}
                value={formatPhoneNumber(coordinator.phone)}
              />
              <UserDetailField
                label={t('form.email')}
                value={coordinator.email}
              />
            </div>
            <UserDetailField label={t('form.type')} value={typeLabel} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-xs font-medium text-muted-foreground">
                  {t('form.assignClients')}
                </span>
                {clientIds.length > 0 ? (
                  <AssignedClientPills
                    clientIds={clientIds}
                    labelById={clientLabelById}
                  />
                ) : (
                  <span className="text-sm font-medium text-muted-foreground">
                    —
                  </span>
                )}
              </div>
              <TruncatedDetailListField
                label={t('form.tagsOptional')}
                items={tagLabels}
                emptyLabel="—"
              />
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <UserModalSectionHeading title={t('formSections.address')} />
            {(() => {
              const address = displayOrNotProvided(
                coordinator.address,
                notProvided
              );
              const zip = displayOrNotProvided(
                coordinator.zipCode,
                notProvided
              );
              const city = displayOrNotProvided(coordinator.city, notProvided);
              const stateItems = listItemsFromCommaField(coordinator.state);
              const countyItems = listItemsFromCommaField(coordinator.county);
              return (
                <>
                  <UserDetailField
                    label={t('form.address')}
                    value={address.text}
                    muted={address.muted}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                    <UserDetailField
                      label={t('form.zipCode')}
                      value={zip.text}
                      muted={zip.muted}
                    />
                    <UserDetailField
                      label={t('form.city')}
                      value={city.text}
                      muted={city.muted}
                    />
                    <TruncatedDetailListField
                      label={t('form.state')}
                      items={stateItems}
                      emptyLabel={notProvided}
                    />
                    <TruncatedDetailListField
                      label={t('form.county')}
                      items={countyItems}
                      emptyLabel={notProvided}
                    />
                  </div>
                </>
              );
            })()}
          </section>

          <section className="flex flex-col gap-4">
            <UserModalSectionHeading
              title={t('formSections.careCoordinatorFiles')}
            />
            <p className="text-sm text-muted-foreground -mt-2">
              {t('viewModal.filesDescription')}
            </p>
            <div
              className="rounded-lg border border-border bg-muted overflow-hidden"
              role="region"
              aria-label={t('form.uploadedFiles')}
            >
              <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b border-border bg-card/80">
                {t('form.uploadedFiles')}
                {isFilesFetching ? ` (${t('viewModal.updating')})` : ''}
              </p>
              {uploadedFiles.length === 0 && isFilesFetching ? (
                <div className="relative min-h-[120px] bg-card">
                  <SectionLoader
                    className="bg-card/90"
                    size="h-10 w-10 border-[4px]!"
                  />
                </div>
              ) : uploadedFiles.length === 0 ? (
                <p className="px-3 py-4 text-sm text-muted-foreground bg-card">
                  {t('viewModal.noFiles')}
                </p>
              ) : (
                <ul className="divide-y divide-border max-h-48 overflow-y-auto">
                  {uploadedFiles.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm bg-card sm:flex-nowrap"
                    >
                      <span className="min-w-0 flex-1 truncate text-foreground">
                        {row.originalFilename}
                      </span>
                      <span className="shrink-0 text-muted-foreground tabular-nums text-xs">
                        {formatFileSize(row.byteSize)}
                      </span>
                      <span className="shrink-0 text-muted-foreground text-xs max-sm:w-full">
                        {formatDateTime12Hour(row.createdAt)}
                      </span>
                      <Button
                        type="button"
                        variant="none"
                        isIconFirst
                        onClick={() => void handleDownload(row)}
                        icon={
                          <Icon
                            name="download"
                            className="icon-wrapper w-4 h-4 text-teal-900"
                          />
                        }
                        className="p-1.5! min-w-0 shrink-0 max-sm:ml-auto"
                      >
                        <span className="sr-only">
                          {t('viewModal.downloadFile', {
                            name: row.originalFilename
                          })}
                        </span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <UserViewOnlyFooter message={t('viewModal.viewOnlyFooter')} />
        </div>
      )}
    </Modal>
  );
};

export default ViewCareCoordinatorModal;
