import { useCallback, useEffect, useMemo, useState } from 'react';

import { useGetCareCoordinatorList } from '@api/careCoordinator';
import {
  useAdminFilesList,
  useFileRecordBuckets,
  useFileTypeBuckets
} from '@api/files';
import { useGetPatientList } from '@api/patient';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Pagination from '@lib/Common/Pagination';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import Table from '@lib/Common/Table';
import { useTranslation } from 'react-i18next';

import { combineName } from '@/helper';

import {
  FILE_DOCUMENT_TYPE_OPTIONS,
  UPLOAD_DATE_PRESET_OPTIONS
} from './constants';
import { fileScopeFromRecord, keepFileSearchOnOpen } from './fileBuckets';
import FileDetailModal from './FileDetailModal';
import FileRecordGrid from './FileRecordGrid';
import FileTypeGrid from './FileTypeGrid';
import useFilesManager from './hooks/useFilesManager';
import { uploadDateRangeFromPreset } from './uploadDateRangeFromPreset';
import UploadFileModal from './UploadFileModal';

import type { PaginatedData } from '@api/types';
import type { CareCoordinatorDTO } from '@api/types/careCoordinator.dto';
import type {
  FileListRowDTO,
  FileRecordBucketDTO,
  ListFilesAdminParams
} from '@api/types/file.dto';
import type { IPatient } from '@api/types/patient.dto';

const ALL_DOC_VALUE = '';
const ALL_CLIENT_VALUE = '';
const ALL_DSP_VALUE = '';
const ALL_CC_VALUE = '';
const ALL_UPLOADER_VALUE = '';
const ALL_DATE_VALUE = '';
const RECORD_PAGE_SIZE = 12;

type FilesLevel = 'types' | 'records' | 'files';

const AdminFiles = () => {
  const { t } = useTranslation('files');
  const filePerm = usePermission('FILES');
  const allDocOption = useMemo<OptionTypeGlobal>(
    () => ({ label: t('filters.allDocumentTypes'), value: ALL_DOC_VALUE }),
    [t]
  );
  const allClientOption = useMemo<OptionTypeGlobal>(
    () => ({ label: t('filters.allClients'), value: ALL_CLIENT_VALUE }),
    [t]
  );
  const allDspOption = useMemo<OptionTypeGlobal>(
    () => ({ label: t('filters.allDsps'), value: ALL_DSP_VALUE }),
    [t]
  );
  const allCcOption = useMemo<OptionTypeGlobal>(
    () => ({
      label: t('filters.allCareCoordinators'),
      value: ALL_CC_VALUE
    }),
    [t]
  );
  const allUploaderOption = useMemo<OptionTypeGlobal>(
    () => ({ label: t('filters.allUploaders'), value: ALL_UPLOADER_VALUE }),
    [t]
  );
  const allDateOption = useMemo<OptionTypeGlobal>(
    () => ({ label: t('filters.allDates'), value: ALL_DATE_VALUE }),
    [t]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [docType, setDocType] = useState<OptionTypeGlobal>(allDocOption);
  const [clientFilter, setClientFilter] =
    useState<OptionTypeGlobal>(allClientOption);
  const [dspFilter, setDspFilter] = useState<OptionTypeGlobal>(allDspOption);
  const [ccFilter, setCcFilter] = useState<OptionTypeGlobal>(allCcOption);
  const [uploaderFilter, setUploaderFilter] =
    useState<OptionTypeGlobal>(allUploaderOption);
  const [datePreset, setDatePreset] = useState<OptionTypeGlobal>(allDateOption);
  const [detailFile, setDetailFile] = useState<FileListRowDTO | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [level, setLevel] = useState<FilesLevel>('types');
  const [bucketType, setBucketType] = useState<string | null>(null);
  const [bucketRecord, setBucketRecord] = useState<FileRecordBucketDTO | null>(
    null
  );
  const [recordPage, setRecordPage] = useState(1);

  useEffect(() => {
    setDocType((prev) => (prev.value === '' ? allDocOption : prev));
    setClientFilter((prev) => (prev.value === '' ? allClientOption : prev));
    setDspFilter((prev) => (prev.value === '' ? allDspOption : prev));
    setCcFilter((prev) => (prev.value === '' ? allCcOption : prev));
    setUploaderFilter((prev) => (prev.value === '' ? allUploaderOption : prev));
    setDatePreset((prev) => (prev.value === '' ? allDateOption : prev));
  }, [
    allDocOption,
    allClientOption,
    allDspOption,
    allCcOption,
    allUploaderOption,
    allDateOption
  ]);

  const dateRange = useMemo(
    () => uploadDateRangeFromPreset(datePreset.value),
    [datePreset.value]
  );

  const listFilters = useMemo(
    () => ({
      ...(docType.value && { documentType: docType.value }),
      ...(clientFilter.value && { relatedPatientId: clientFilter.value }),
      ...(dspFilter.value && { relatedDspId: dspFilter.value }),
      ...(ccFilter.value && { relatedCareCoordinatorId: ccFilter.value }),
      ...(uploaderFilter.value && {
        uploadedByUserId: uploaderFilter.value
      }),
      ...dateRange
    }),
    [
      docType.value,
      clientFilter.value,
      dspFilter.value,
      ccFilter.value,
      uploaderFilter.value,
      dateRange
    ]
  );

  const fileScope = useMemo(
    () => (level === 'files' ? fileScopeFromRecord(bucketRecord) : {}),
    [level, bucketRecord]
  );

  const listParams: ListFilesAdminParams = useMemo(
    () => ({
      page: pageIndex,
      limit: pageSize,
      ...(level === 'files' &&
        searchQuery.trim() && { search: searchQuery.trim() }),
      ...listFilters,
      ...fileScope
    }),
    [pageIndex, pageSize, level, searchQuery, listFilters, fileScope]
  );

  const recordParams = useMemo(
    () => ({
      page: recordPage,
      limit: RECORD_PAGE_SIZE,
      ...listFilters,
      ...(level === 'records' && bucketType
        ? { relatedEntityType: bucketType }
        : {}),
      ...(searchQuery.trim() && { search: searchQuery.trim() })
    }),
    [recordPage, listFilters, level, bucketType, searchQuery]
  );

  const showRecordResults =
    level === 'records' || (level === 'types' && Boolean(searchQuery.trim()));

  const { data: typeBuckets = [], isLoading: typesLoading } =
    useFileTypeBuckets(listFilters);
  const { data: recordPayload, isLoading: recordsLoading } =
    useFileRecordBuckets(recordParams, showRecordResults);
  const { data: filesPayload, isLoading } = useAdminFilesList(
    listParams,
    level === 'files'
  );

  const rows = filesPayload?.data ?? [];
  const total = filesPayload?.total ?? 0;

  const { data: patientsData } = useGetPatientList({
    limit: 500,
    page: 1,
    optionsOnly: true
  });

  const clientOptions = useMemo(() => {
    const list = (patientsData as unknown as IPatient[] | undefined) ?? [];
    return [
      allClientOption,
      ...list
        .filter((p) => p.id)
        .map((p) => ({
          label: combineName({ names: [p.firstName, p.lastName] }),
          value: p.id as string
        }))
    ];
  }, [patientsData, allClientOption]);

  const { data: dspData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 500,
    page: 1
  });

  const dspOptions = useMemo(() => {
    const r = (dspData as PaginatedData<UserDTO> | undefined)?.rows ?? [];
    return [
      allDspOption,
      ...r
        .filter((u) => u.id)
        .map((u) => ({
          label: combineName({ names: [u.firstName, u.lastName] }),
          value: u.id as string
        }))
    ];
  }, [dspData, allDspOption]);

  const { data: ccData } = useGetCareCoordinatorList<CareCoordinatorDTO>({
    page: 1,
    limit: 500
  });

  const ccOptions = useMemo(() => {
    const r =
      (ccData as PaginatedData<CareCoordinatorDTO> | undefined)?.rows ?? [];
    return [
      allCcOption,
      ...r
        .filter((c) => c.id)
        .map((c) => ({
          label: combineName({ names: [c.firstName, c.lastName] }),
          value: c.id as string
        }))
    ];
  }, [ccData, allCcOption]);

  const { data: allUsersData } = useGetUserList<UserDTO>({
    limit: 500,
    page: 1
  });

  const uploaderOptions = useMemo(() => {
    const r = (allUsersData as PaginatedData<UserDTO> | undefined)?.rows ?? [];
    return [
      allUploaderOption,
      ...r
        .filter((u) => u.id)
        .map((u) => ({
          label: combineName({ names: [u.firstName, u.lastName] }),
          value: u.id as string
        }))
    ];
  }, [allUsersData, allUploaderOption]);

  const docTypeOptions = useMemo(
    () => [
      allDocOption,
      ...FILE_DOCUMENT_TYPE_OPTIONS.map((o) => ({
        label: t(o.labelKey),
        value: o.value
      }))
    ],
    [allDocOption, t]
  );

  const datePresetSelectOptions = useMemo(
    () =>
      UPLOAD_DATE_PRESET_OPTIONS.map((o) => ({
        label: t(o.labelKey),
        value: o.value
      })),
    [t]
  );

  const handleViewFile = useCallback((row: FileListRowDTO) => {
    setDetailFile(row);
  }, []);

  const { columns, sorting, setSorting, onSortingChange } =
    useFilesManager(handleViewFile);

  const resetPage = () => {
    setPageIndex(1);
    setRecordPage(1);
  };

  const openType = (type: string) => {
    setBucketType(type);
    setBucketRecord(null);
    setLevel('records');
    setRecordPage(1);
  };

  const openRecord = (record: FileRecordBucketDTO) => {
    setBucketType(record.relatedEntityType);
    setBucketRecord(record);
    setLevel('files');
    setPageIndex(1);
    if (!keepFileSearchOnOpen(record.matchedBy)) {
      setSearchQuery('');
    }
  };

  const goToTypes = () => {
    setLevel('types');
    setBucketType(null);
    setBucketRecord(null);
    setRecordPage(1);
  };

  const goToRecords = () => {
    if (!bucketType) {
      goToTypes();
      return;
    }
    setLevel('records');
    setBucketRecord(null);
    setRecordPage(1);
  };

  const recordRows = recordPayload?.data ?? [];
  const bucketTypeLabel = bucketType
    ? t(`buckets.types.${bucketType}`, { defaultValue: bucketType })
    : '';

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-foreground">
            {t('title')}
          </h1>
          <p className="text-sm text-Gray-400 mt-1 max-w-2xl">
            {t('description')}
          </p>
        </div>
        {filePerm.canCreate && (
          <Button
            variant="filled"
            title={t('uploadFile')}
            icon={<Icon name="plus" className="icon-wrapper w-4 h-4" />}
            isIconFirst
            onClick={() => setUploadOpen(true)}
            className="rounded-xl shrink-0"
            parentClassName="sm:ml-auto"
          />
        )}
      </div>

      <div className="bg-card border border-border rounded-20px shadow-sm p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <InputField
            type="Search"
            placeholder={
              level === 'files' ? t('searchFiles') : t('buckets.searchRecords')
            }
            icon="search"
            iconFirst
            iconClassName="text-muted-foreground"
            onChange={(e) => {
              setSearchQuery(e.target.value);
              resetPage();
            }}
            value={searchQuery}
            parentClassName="flex-1 min-w-0"
          />
          <div className="w-full sm:w-56 shrink-0">
            <Select
              options={docTypeOptions}
              value={docType}
              onChange={(val) => {
                setDocType((val as OptionTypeGlobal) ?? allDocOption);
                resetPage();
              }}
              placeholder={t('filters.documentType')}
              parentClassName="!gap-0"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Select
            options={clientOptions}
            value={clientFilter}
            onChange={(val) => {
              setClientFilter((val as OptionTypeGlobal) ?? allClientOption);
              resetPage();
            }}
            placeholder={t('filters.relatedClient')}
            parentClassName="!gap-0 min-w-0"
          />
          <Select
            options={dspOptions}
            value={dspFilter}
            onChange={(val) => {
              setDspFilter((val as OptionTypeGlobal) ?? allDspOption);
              resetPage();
            }}
            placeholder={t('filters.relatedDsp')}
            parentClassName="!gap-0 min-w-0"
          />
          <Select
            options={ccOptions}
            value={ccFilter}
            onChange={(val) => {
              setCcFilter((val as OptionTypeGlobal) ?? allCcOption);
              resetPage();
            }}
            placeholder={t('filters.relatedCareCoordinator')}
            parentClassName="!gap-0 min-w-0"
          />
          <Select
            options={uploaderOptions}
            value={uploaderFilter}
            onChange={(val) => {
              setUploaderFilter((val as OptionTypeGlobal) ?? allUploaderOption);
              resetPage();
            }}
            placeholder={t('filters.uploadedBy')}
            parentClassName="!gap-0 min-w-0"
          />
          <Select
            options={datePresetSelectOptions}
            value={datePreset}
            onChange={(val) => {
              setDatePreset((val as OptionTypeGlobal) ?? allDateOption);
              resetPage();
            }}
            placeholder={t('filters.uploadDate')}
            parentClassName="!gap-0 min-w-0"
          />
        </div>

        {level === 'types' && (
          <div className="pt-1 border-t border-border flex flex-col gap-3">
            {searchQuery.trim() ? (
              <>
                <h2 className="text-sm font-semibold text-foreground">
                  {t('buckets.matchingRecords')}
                </h2>
                <FileRecordGrid
                  records={recordRows}
                  isLoading={recordsLoading}
                  emptyLabel={t('buckets.emptySearch')}
                  onOpen={openRecord}
                />
                {(recordPayload?.total ?? 0) > RECORD_PAGE_SIZE && (
                  <Pagination
                    page={recordPage}
                    total={recordPayload?.total ?? 0}
                    limit={RECORD_PAGE_SIZE}
                    hasMore={recordPayload?.hasMore}
                    onPageChange={setRecordPage}
                    isLoading={recordsLoading}
                  />
                )}
              </>
            ) : (
              <FileTypeGrid
                buckets={typeBuckets}
                isLoading={typesLoading}
                onOpen={openType}
              />
            )}
          </div>
        )}
      </div>

      {level !== 'types' && (
        <nav className="flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            className="font-medium text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
            onClick={goToTypes}
          >
            {t('title')}
          </button>
          {bucketType && (
            <>
              <Icon
                name="chevronRight"
                className="icon-wrapper w-4 h-4 text-Gray-400"
              />
              {level === 'files' ? (
                <button
                  type="button"
                  className="font-medium text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                  onClick={goToRecords}
                >
                  {bucketTypeLabel}
                </button>
              ) : (
                <span className="font-semibold text-foreground">
                  {bucketTypeLabel}
                </span>
              )}
            </>
          )}
          {level === 'files' && bucketRecord && (
            <>
              <Icon
                name="chevronRight"
                className="icon-wrapper w-4 h-4 text-Gray-400"
              />
              <span className="font-semibold text-foreground">
                {t('buckets.recordTitle', {
                  name: bucketRecord.displayName
                })}
              </span>
            </>
          )}
        </nav>
      )}

      {level === 'records' && (
        <section className="flex flex-col gap-3">
          <FileRecordGrid
            records={recordRows}
            isLoading={recordsLoading}
            emptyLabel={t('buckets.emptyRecords')}
            onOpen={openRecord}
          />
          {(recordPayload?.total ?? 0) > RECORD_PAGE_SIZE && (
            <Pagination
              page={recordPage}
              total={recordPayload?.total ?? 0}
              limit={RECORD_PAGE_SIZE}
              hasMore={recordPayload?.hasMore}
              onPageChange={setRecordPage}
              isLoading={recordsLoading}
            />
          )}
        </section>
      )}

      {level === 'files' && (
        <>
          <p className="text-sm text-Gray-400">
            Showing {rows.length} of {total} file{total === 1 ? '' : 's'}
          </p>
          <div className="bg-card p-5 rounded-20px shadow-sm min-h-[400px]">
            <Table
              data={rows}
              columns={columns}
              className="w-full"
              onPageChange={setPageIndex}
              onPageSizeChange={setPageSize}
              pageIndex={pageIndex}
              pageSize={pageSize}
              totalCount={total}
              onSortingChange={onSortingChange}
              sorting={sorting}
              setSorting={setSorting}
              isLoading={isLoading}
              onRowClick={(row) => setDetailFile(row)}
            />
          </div>
        </>
      )}

      <FileDetailModal
        file={detailFile}
        isOpen={!!detailFile}
        onClose={() => setDetailFile(null)}
        canDelete={filePerm.canDelete}
        canCreate={filePerm.canCreate}
        canEdit={filePerm.canEdit}
        onFileTagsUpdated={(tags) =>
          setDetailFile((prev) => (prev ? { ...prev, tags } : null))
        }
      />

      {uploadOpen && (
        <UploadFileModal
          isOpen={uploadOpen}
          onClose={() => setUploadOpen(false)}
        />
      )}
    </div>
  );
};

export default AdminFiles;
