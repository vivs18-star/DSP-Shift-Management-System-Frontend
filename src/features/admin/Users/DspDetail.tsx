import { useMemo } from 'react';

import {
  downloadCareCoordinatorFile,
  type FileListRowDTO,
  type FilesListPayload,
  useDspFilesList
} from '@api/files';
import { useGetPatientList } from '@api/patient';
import { useGetTagAssignments } from '@api/tags';
import { UserDTO } from '@api/types/user.dto';
import { useGetUserById } from '@api/user';
import { USER_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { combineName, formatPhoneNumber } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Chip from '@lib/Common/Chip';
import Icon from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import {
  parseHomeCountyFromUser,
  parseHomeStateFromUser,
  parseUserStateCountiesFromUser,
  type UserStateCountyEntry
} from '@/constants/userStateCounties';
import DspCareAvailabilityView from '@/features/care-availability/DspCareAvailabilityView';
import { formatFileSize } from '@/helper';
import { formatDateTime12Hour } from '@/helper/dateUtils';

/** Section titles — match admin form / mockup (orange `primary`). */
const sectionTitleClass = 'text-base font-semibold text-primary font-outfit';

const Panel = ({
  title,
  children,
  className,
  description
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  description?: string;
}) => (
  <div
    className={clsx(
      'rounded-xl border border-border bg-card p-5 sm:p-6 flex flex-col gap-4 h-full',
      className
    )}
  >
    <div>
      <h3 className={sectionTitleClass}>{title}</h3>
      {description ? (
        <p className="text-xs text-muted-foreground mt-1">{description}</p>
      ) : null}
    </div>
    {children}
  </div>
);

const countyPillClass =
  'inline-flex items-center rounded-md border border-[#E5E0D8] bg-white px-2.5 py-1.5 text-xs leading-4 font-normal text-[#3D3D3D] dark:bg-card dark:border-border dark:text-foreground';

function CountyTagList({
  counties,
  rowKey,
  limit = 3
}: {
  counties: string[];
  rowKey: string;
  limit?: number;
}) {
  const { t } = useTranslation('common');
  const visible = counties.slice(0, limit);
  const hidden = counties.slice(limit);

  if (counties.length === 0) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {visible.map((label, i) => (
        <span key={`${rowKey}-${label}-${i}`} className={countyPillClass}>
          {label}
        </span>
      ))}
      {hidden.length > 0 ? (
        <Tooltip
          placement="bottom-start"
          className="bg-primarybtn text-white rounded-lg p-2.5 shadow-2xl"
          content={
            <div className="flex max-h-64 min-w-40 max-w-72 flex-col items-stretch gap-1.5 overflow-y-auto pr-1.5 [scrollbar-width:thin] [scrollbar-color:#9ca3af_transparent]">
              {hidden.map((label, i) => (
                <span
                  key={`${rowKey}-hidden-${i}`}
                  className="text-xs leading-4 text-white"
                >
                  {label}
                </span>
              ))}
            </div>
          }
        >
          <span className={clsx(countyPillClass, 'cursor-default')}>
            {t('moreCount', { count: hidden.length })}
          </span>
        </Tooltip>
      ) : null}
    </div>
  );
}

const Field = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex flex-col gap-1 min-w-0">
    <span className="text-xs font-medium text-muted-foreground">{label}</span>
    <span className="text-sm font-semibold text-foreground break-words">
      {value ?? '—'}
    </span>
  </div>
);

function userInitials(user: UserDTO): string {
  const a = user.firstName?.trim().charAt(0) ?? '';
  const b = user.lastName?.trim().charAt(0) ?? '';
  return (a + b).toUpperCase() || 'DSP';
}

function StatusBadge({
  status,
  showActiveDot = false
}: {
  status: string;
  showActiveDot?: boolean;
}) {
  const { t } = useTranslation('users');
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize',
        status === USER_STATUS.ACTIVE
          ? 'bg-green-500/10 text-green-700 border border-green-500/40 dark:text-green-400'
          : status === USER_STATUS.INVITED
            ? 'bg-invitedlight text-invited dark:bg-amber-500/10 dark:text-amber-400 border border-amber-500/40'
            : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/40'
      )}
    >
      {showActiveDot && status === USER_STATUS.ACTIVE ? (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-green-500"
          aria-hidden
        />
      ) : null}
      {t(`status.${status}`, { defaultValue: status })}
    </span>
  );
}

const DspDetail = () => {
  const { dspId = '' } = useParams<{ dspId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation(['users', 'common']);
  const perm = usePermission('DSP_MANAGEMENT');

  const close = () => navigate(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path);

  const { data: userResponse, isLoading: isUserLoading } = useGetUserById(
    { id: dspId },
    Boolean(dspId) && perm.canView
  );
  const mergedUser = userResponse as UserDTO | undefined;

  const { data: patientsPayload } = useGetPatientList({ optionsOnly: true });
  const patientNameById = useMemo(() => {
    const map = new Map<string, string>();
    const rows = Array.isArray(patientsPayload) ? patientsPayload : [];
    for (const p of rows) {
      if (!p?.id) continue;
      const label =
        (p as { label?: string }).label?.trim() ||
        `${(p as { firstName?: string }).firstName ?? ''} ${(p as { lastName?: string }).lastName ?? ''}`.trim() ||
        p.id;
      map.set(p.id, label);
    }
    return map;
  }, [patientsPayload]);

  const { data: tagRows = [] } = useGetTagAssignments(
    'user',
    dspId,
    Boolean(dspId) && perm.canView
  );

  const { data: filesPage, isFetching: isFilesFetching } = useDspFilesList(
    dspId,
    Boolean(dspId) && perm.canView
  );
  const uploadedFiles: FileListRowDTO[] =
    (filesPage as FilesListPayload | undefined)?.data ?? [];

  const serviceAreas = useMemo(
    () => (mergedUser ? parseUserStateCountiesFromUser(mergedUser) : []),
    [mergedUser]
  );

  const assignedClients = useMemo(() => {
    if (!mergedUser) return [];
    const fromRelations =
      mergedUser.caregiverPatients?.flatMap((cp) => {
        const patient = cp?.patient;
        if (!patient?.id) return [];
        const label =
          `${patient.firstName || ''} ${patient.lastName || ''}`.trim();
        return [
          {
            id: patient.id,
            label: label || patientNameById.get(patient.id) || '—'
          }
        ];
      }) ?? [];
    if (fromRelations.length) return fromRelations;
    return (mergedUser.clientIds ?? []).map((id) => ({
      id,
      label: patientNameById.get(id) ?? id
    }));
  }, [mergedUser, patientNameById]);

  const dspDisplayName = mergedUser
    ? combineName({
        names: [mergedUser.firstName, mergedUser.lastName]
      }) || t('detail.dspFallback')
    : '';

  const isLoading = isUserLoading;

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

  if (!mergedUser) {
    return (
      <p className="p-8 text-center text-muted-foreground">
        {t('detail.notFound')}
      </p>
    );
  }

  return (
    <div className="page-stack pb-28 md:pb-8 animate-fadeIn">
      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={close}
              className="shrink-0 p-2 rounded-full border border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
              aria-label={t('common:buttons.back')}
            >
              <Icon name="backarrow" className="w-4 h-4" />
            </button>
            <h1 className="text-lg sm:text-xl font-bold text-[#2C3E50] dark:text-foreground font-outfit truncate">
              {t('detail.pageTitle')}
            </h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Icon name="lock" className="icon-wrapper w-3.5 h-3.5" />
              {t('detail.viewOnlyBadge')}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 md:p-8 flex flex-col gap-6">
          {/* Profile summary */}
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg font-bold text-primary border border-primary/25"
                aria-hidden
              >
                {userInitials(mergedUser)}
              </div>
              <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                <h2 className="text-2xl font-bold text-[#2C3E50] dark:text-foreground font-outfit break-words">
                  {dspDisplayName}
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium text-muted-foreground">
                    DSP
                  </span>
                  <StatusBadge status={mergedUser.status} showActiveDot />
                </div>
              </div>
            </div>
            <div className="mt-4 border-t border-border pt-4 flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-8 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2 min-w-0">
                <Icon name="mail" className="icon-wrapper w-4 h-4 shrink-0" />
                <span className="truncate">{mergedUser.email}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Icon name="phone" className="icon-wrapper w-4 h-4 shrink-0" />
                <span>{formatPhoneNumber(mergedUser.phone) || '—'}</span>
              </span>
            </div>
          </div>

          {/* Personal + Assignments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel title={t('detail.sections.personalInformation')}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                <Field
                  label={t('form.firstName')}
                  value={mergedUser.firstName}
                />
                <Field label={t('form.lastName')} value={mergedUser.lastName} />
                <Field
                  label={t('form.role')}
                  value={mergedUser.role?.name ?? 'DSP'}
                />
                <Field
                  label={t('form.dspStatus')}
                  value={<StatusBadge status={mergedUser.status} />}
                />
                <Field
                  label={t('form.dspType')}
                  value={t('detail.dspTypeNotSpecified')}
                />
              </div>
            </Panel>

            <Panel title={t('detail.sections.assignmentsContact')}>
              <div className="flex flex-col gap-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    {t('form.assignClients')}
                  </p>
                  <p className="text-sm font-semibold text-foreground mb-2">
                    {assignedClients.length > 0
                      ? t('detail.clientCount', {
                          count: assignedClients.length
                        })
                      : t('detail.noAssignedClients')}
                  </p>
                  {assignedClients.length > 0 ? (
                    <Chip
                      items={assignedClients}
                      limit={assignedClients.length}
                      variant="outline"
                    />
                  ) : null}
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    {t('detail.tagsLabel')}
                  </p>
                  {tagRows.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {tagRows.map((tag) => (
                        <span
                          key={tag.assignmentId}
                          className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-foreground"
                        >
                          {tag.label}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm font-semibold text-foreground">
                      {t('detail.noTagsForRole')}
                    </p>
                  )}
                </div>
              </div>
            </Panel>
          </div>

          {/* Address */}
          <Panel title={t('formSections.address')} className="h-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
              <Field label={t('form.address')} value={mergedUser.address} />
              <Field label={t('form.city')} value={mergedUser.city} />
              <Field label={t('form.zipCode')} value={mergedUser.zipCode} />
              <Field
                label={t('common:location.state')}
                value={
                  parseHomeStateFromUser(mergedUser) || mergedUser.state || '—'
                }
              />
              <Field
                label={t('common:location.county')}
                value={parseHomeCountyFromUser(mergedUser) || '—'}
              />
            </div>
          </Panel>

          <Panel title={t('detail.sections.stateCounty')} className="h-auto">
            {serviceAreas.length === 0 ? (
              <div className="rounded-lg bg-[#F7F5F2] dark:bg-muted/20 px-5 py-8 text-center">
                <p className="text-sm text-muted-foreground">
                  {t('detail.stateCountyEmpty')}
                </p>
              </div>
            ) : (
              <div
                className="rounded-lg bg-[#F7F5F2] dark:bg-muted/20 px-3 py-3"
                role="table"
              >
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 px-2 pb-2 text-sm font-normal text-muted-foreground"
                  role="row"
                >
                  <span role="columnheader">{t('detail.stateColumn')}</span>
                  <span role="columnheader">{t('detail.countyColumn')}</span>
                </div>
                <div className="flex flex-col gap-2">
                  {serviceAreas.map((entry: UserStateCountyEntry) => (
                    <div
                      key={entry.state}
                      role="row"
                      className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 px-2 py-1 items-start sm:items-center"
                    >
                      <span
                        role="cell"
                        className="text-sm font-bold text-[#2C3E50] dark:text-foreground"
                      >
                        {entry.state}
                      </span>
                      <div role="cell" className="min-w-0">
                        <CountyTagList
                          rowKey={entry.state}
                          counties={entry.counties ?? []}
                          limit={3}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>

          <Panel
            title={t('modals.addDsp.filesTitle')}
            description={t('detail.filesViewDescription')}
            className="h-auto"
          >
            <div className="rounded-lg border border-[#E8E4DE] bg-[#FAFAF8] dark:bg-muted/20 dark:border-border overflow-hidden">
              <p className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground border-b border-[#E8E4DE] dark:border-border bg-[#FBF9F6] dark:bg-muted/40">
                {t('modals.addDsp.uploadedFiles')}
              </p>
              {isFilesFetching && uploadedFiles.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">
                  {t('common:accessibility.loadingSection')}
                </p>
              ) : uploadedFiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center bg-card">
                  <Icon
                    name="doc"
                    className="icon-wrapper w-9 h-9 text-muted-foreground/60"
                  />
                  <p className="text-sm font-medium text-muted-foreground">
                    {t('modals.addDsp.noFilesUploaded')}
                  </p>
                </div>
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
                      <span className="text-xs text-muted-foreground hidden sm:inline">
                        {formatDateTime12Hour(row.createdAt)}
                      </span>
                      <Button
                        type="button"
                        variant="none"
                        onClick={() =>
                          void downloadCareCoordinatorFile(
                            row.id,
                            row.originalFilename
                          )
                        }
                        icon={
                          <Icon
                            name="download"
                            className="icon-wrapper w-4 h-4 text-teal-900"
                          />
                        }
                        className="p-1.5! min-w-0"
                      >
                        <span className="sr-only">
                          {t('modals.addDsp.downloadFile', {
                            filename: row.originalFilename
                          })}
                        </span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>

          <DspCareAvailabilityView dspId={dspId} enabled={perm.canView} />
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-border px-4 py-4 sm:px-6 sm:py-5 bg-muted/10">
          <p className="inline-flex items-start gap-2 text-xs sm:text-sm text-muted-foreground max-w-xl">
            <Icon
              name="info"
              className="icon-wrapper w-4 h-4 shrink-0 mt-0.5"
            />
            {t('detail.viewOnlyFooter')}
          </p>
          <Button
            type="button"
            variant="outline"
            title={t('common:buttons.close')}
            onClick={close}
            className="rounded-xl shrink-0 sm:ml-auto"
          />
        </div>
      </div>
    </div>
  );
};

export default DspDetail;
