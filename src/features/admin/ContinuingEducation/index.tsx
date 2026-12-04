import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent
} from 'react';

import { downloadFile } from '@api/files';
import { filesRepository } from '@api/repositories/files';
import { USER_ROLE, type UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import {
  useCreateContinuingEducation,
  useDeleteContinuingEducation,
  useGetContinuingEducation,
  useUpdateContinuingEducation
} from '@api/userCompliance';
import { handleAxiosError } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CustomDatePicker, {
  getDatePickerMaxFutureDate,
  getDatePickerMinDate
} from '@lib/Common/CustomDatePicker';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import { toast } from '@lib/Common/Toast/toast';
import {
  FILE_MAGIC_PROFILE,
  validateFilesMagicBytes
} from '@lib/fileValidation';
import moment from 'moment';
import { useTranslation } from 'react-i18next';

import type {
  ContinuingEducationDspGroupDto,
  ContinuingEducationRowDto,
  UpsertContinuingEducationDto
} from '@api/types/userCompliance.dto';

type FormState = {
  dspUserId: string;
  submissionDate: string;
  description: string;
  hours: string;
  expirationDate: string;
};

const initialFormState: FormState = {
  dspUserId: '',
  submissionDate: '',
  description: '',
  hours: '',
  expirationDate: ''
};

const parsePickerDate = (value: string): Date | null => {
  if (!value) return null;
  const parsed = moment(value, 'YYYY-MM-DD', true);
  return parsed.isValid() ? parsed.toDate() : null;
};

const formatApiDate = (date: Date | string): string =>
  moment(date).format('YYYY-MM-DD');

const dspDisplayName = (
  dspUser: ContinuingEducationDspGroupDto['dspUser'],
  unnamedFallback: string
) =>
  `${dspUser?.firstName ?? ''} ${dspUser?.lastName ?? ''}`.trim() ||
  unnamedFallback;

const ContinuingEducation = () => {
  const { t } = useTranslation(['continuingEducation', 'common']);
  const perm = usePermission('DSP_MANAGEMENT');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [expandedDspIds, setExpandedDspIds] = useState<Set<string>>(
    () => new Set()
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [editingRow, setEditingRow] =
    useState<ContinuingEducationRowDto | null>(null);
  const [rowToDelete, setRowToDelete] =
    useState<ContinuingEducationRowDto | null>(null);
  const [formState, setFormState] = useState<FormState>(initialFormState);
  const [supportingFile, setSupportingFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const listQuery = useGetContinuingEducation({ page, limit, search });
  const { data: dspOptionsData } = useGetUserList({
    userType: USER_ROLE.DSP,
    optionsOnly: 'true',
    status: 'ACTIVE'
  });

  const { mutateAsync: createRecord } = useCreateContinuingEducation();
  const { mutateAsync: updateRecord } = useUpdateContinuingEducation();
  const { mutateAsync: deleteRecord, isPending: isDeleting } =
    useDeleteContinuingEducation();

  const groups = ((
    listQuery.data as {
      rows?: ContinuingEducationDspGroupDto[];
    }
  )?.rows ?? []) as ContinuingEducationDspGroupDto[];
  const total = ((listQuery.data as { total?: number })?.total as number) ?? 0;
  const isSearching = search.trim().length > 0;

  useEffect(() => {
    if (!isSearching) {
      setExpandedDspIds(new Set());
      return;
    }
    const nextIds = new Set(
      (
        (listQuery.data as { rows?: ContinuingEducationDspGroupDto[] })?.rows ??
        []
      ).map((group) => group.dspUserId)
    );
    setExpandedDspIds(nextIds);
  }, [isSearching, listQuery.data, listQuery.dataUpdatedAt]);

  const dspOptions = useMemo(() => {
    const users = Array.isArray(dspOptionsData)
      ? (dspOptionsData as UserDTO[])
      : [];
    return users.map((user) => ({
      value: user.id ?? '',
      label:
        `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() ||
        t('form.unnamedDsp')
    }));
  }, [dspOptionsData, t]);

  const toggleExpanded = (dspUserId: string) => {
    setExpandedDspIds((prev) => {
      const next = new Set(prev);
      if (next.has(dspUserId)) {
        next.delete(dspUserId);
      } else {
        next.add(dspUserId);
      }
      return next;
    });
  };

  const resetForm = () => {
    setFormState(initialFormState);
    setSupportingFile(null);
    setEditingRow(null);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const openCreate = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEdit = (row: ContinuingEducationRowDto) => {
    setEditingRow(row);
    setFormState({
      dspUserId: row.dspUserId,
      submissionDate: row.submissionDate,
      description: row.description,
      hours: String(row.hours ?? ''),
      expirationDate: row.expirationDate
    });
    setSupportingFile(null);
    setIsModalOpen(true);
  };

  const uploadSupportingDoc = async (dspUserId: string) => {
    if (!supportingFile) return editingRow?.supportingFileId ?? undefined;

    const validation = await validateFilesMagicBytes(
      [supportingFile],
      FILE_MAGIC_PROFILE.documentsAndImages
    );
    if (validation.rejected.length > 0) {
      throw new Error(validation.rejected[0].message);
    }

    const formData = new FormData();
    formData.append('relatedEntityType', 'DSP');
    formData.append('relatedEntityId', dspUserId);
    formData.append('documentType', 'CONTINUING_EDUCATION');
    formData.append('files', supportingFile);
    const uploadResponse = await filesRepository.upload(formData);
    const fileIds = (uploadResponse as { data?: { fileIds?: string[] } })?.data
      ?.fileIds;
    return fileIds?.[0];
  };

  const onSave = async () => {
    if (
      !formState.dspUserId ||
      !formState.submissionDate ||
      !formState.description.trim() ||
      !formState.hours ||
      !formState.expirationDate
    ) {
      toast.error('Please complete all required fields.');
      return;
    }
    const parsedHours = Number(formState.hours);
    if (Number.isNaN(parsedHours) || parsedHours < 0) {
      toast.error('Hours must be 0 or greater.');
      return;
    }

    setIsSaving(true);
    try {
      const supportingFileId = await uploadSupportingDoc(formState.dspUserId);
      const payload: UpsertContinuingEducationDto = {
        dspUserId: formState.dspUserId,
        submissionDate: formState.submissionDate,
        description: formState.description.trim(),
        hours: parsedHours,
        expirationDate: formState.expirationDate,
        ...(supportingFileId ? { supportingFileId } : {})
      };

      if (editingRow?.id) {
        await updateRecord({ id: editingRow.id, data: payload });
        toast.success('Continuing education entry updated.');
      } else {
        await createRecord(payload);
        toast.success('Continuing education entry created.');
      }
      closeModal();
    } catch (error) {
      if (error instanceof Error) {
        toast.error(error.message);
      } else {
        handleAxiosError(error);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const onDelete = async () => {
    if (!rowToDelete?.id) return;
    try {
      await deleteRecord(rowToDelete.id);
      toast.success('Continuing education entry deleted.');
      setIsDeleteOpen(false);
      setRowToDelete(null);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleDownloadSupportingDoc = async (
    fileId: string,
    suffix: string
  ) => {
    try {
      await downloadFile(fileId, `continuing-education-${suffix}`);
    } catch {
      toast.error('Could not download file.');
    }
  };

  const handleSupportingFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSupportingFile(event.target.files?.[0] ?? null);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const droppedFile = event.dataTransfer.files?.[0] ?? null;
    if (droppedFile) {
      setSupportingFile(droppedFile);
    }
  };

  const renderRowActions = (row: ContinuingEducationRowDto) => (
    <div className="flex shrink-0 items-center justify-end gap-1">
      {perm.canEdit && (
        <Button
          type="button"
          variant="none"
          isIconFirst
          tooltip={t('tooltips.edit')}
          icon={<Icon name="edit" className="icon-wrapper h-4 w-4" />}
          className="min-w-0 p-1.5!"
          onClick={() => openEdit(row)}
        >
          <span className="sr-only">{t('tooltips.edit')}</span>
        </Button>
      )}
      {perm.canDelete && (
        <Button
          type="button"
          variant="none"
          isIconFirst
          tooltip={t('tooltips.delete')}
          icon={
            <Icon name="delete" className="icon-wrapper h-4 w-4 text-red" />
          }
          className="min-w-0 p-1.5!"
          onClick={() => {
            setRowToDelete(row);
            setIsDeleteOpen(true);
          }}
        >
          <span className="sr-only">{t('tooltips.delete')}</span>
        </Button>
      )}
    </div>
  );

  const renderDocumentCell = (row: ContinuingEducationRowDto) =>
    row.supportingFileId ? (
      <button
        type="button"
        className="inline-flex max-w-full items-center gap-1 text-primary hover:underline"
        onClick={() =>
          void handleDownloadSupportingDoc(
            row.supportingFileId as string,
            row.id
          )
        }
      >
        <Icon name="download" className="icon-wrapper h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{t('download')}</span>
      </button>
    ) : (
      <span className="text-muted-foreground">{t('notUploaded')}</span>
    );

  return (
    <div className="border border-border p-4 sm:p-5 rounded-14px bg-card flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground uppercase tracking-0.3px">
            {t('title')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('description')}</p>
        </div>
        {perm.canCreate && (
          <Button
            type="button"
            variant="filled"
            title={t('addNew')}
            className="rounded-10px w-full sm:w-auto"
            onClick={openCreate}
          />
        )}
      </div>

      <InputField
        type="text"
        placeholder={t('search')}
        value={search}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        parentClassName="w-full md:w-80"
      />

      <div className="overflow-hidden rounded-14px border border-border">
        <div className="hidden grid-cols-[40px_minmax(0,1.2fr)_minmax(0,0.8fr)] gap-3 bg-muted px-4 py-3 text-xs font-semibold text-muted-foreground lg:grid">
          <span className="sr-only">Expand</span>
          <span>{t('columns.dsp')}</span>
          <span>{t('columns.records')}</span>
        </div>
        {listQuery.isLoading ? (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            {t('loading')}
          </div>
        ) : groups.length ? (
          groups.map((group) => {
            const isExpanded = expandedDspIds.has(group.dspUserId);
            const name = dspDisplayName(group.dspUser, t('form.unnamedDsp'));
            const count = group.recordCount ?? group.records?.length ?? 0;

            return (
              <div key={group.dspUserId} className="border-t border-border">
                <div className="flex items-center gap-2 px-3 py-3 sm:px-4 lg:grid lg:grid-cols-[40px_minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-3">
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-8px text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-expanded={isExpanded}
                    aria-label={isExpanded ? t('collapseDsp') : t('expandDsp')}
                    onClick={() => toggleExpanded(group.dspUserId)}
                  >
                    <Icon
                      name={isExpanded ? 'chevronDown' : 'chevronRight'}
                      className="icon-wrapper h-4 w-4"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground lg:hidden">
                      {t('recordCount', { count })}
                    </p>
                  </div>
                  <span className="hidden text-sm text-muted-foreground lg:inline">
                    {t('recordCount', { count })}
                  </span>
                </div>

                {isExpanded ? (
                  <div className="border-t border-border bg-muted/30">
                    <div className="hidden grid-cols-[140px_minmax(0,1.4fr)_80px_140px_140px_120px] gap-3 px-4 py-2 pl-14 text-xs font-semibold text-muted-foreground lg:grid">
                      <span>{t('columns.submissionDate')}</span>
                      <span>{t('columns.description')}</span>
                      <span>{t('columns.hours')}</span>
                      <span>{t('columns.expirationDate')}</span>
                      <span>{t('columns.document')}</span>
                      <span className="text-right">{t('columns.action')}</span>
                    </div>
                    {(group.records ?? []).map((row) => (
                      <div
                        key={row.id}
                        className="border-t border-border/70 px-3 py-3 sm:px-4 lg:grid lg:grid-cols-[140px_minmax(0,1.4fr)_80px_140px_140px_120px] lg:items-center lg:gap-3 lg:pl-14"
                      >
                        <div className="space-y-3 lg:hidden">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 break-words text-sm font-medium text-foreground">
                              {row.description}
                            </p>
                            {renderRowActions(row)}
                          </div>
                          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                            <div className="min-w-0">
                              <dt className="text-xs text-muted-foreground">
                                {t('columns.submissionDate')}
                              </dt>
                              <dd className="mt-0.5 break-words text-foreground">
                                {row.submissionDate}
                              </dd>
                            </div>
                            <div className="min-w-0">
                              <dt className="text-xs text-muted-foreground">
                                {t('columns.expirationDate')}
                              </dt>
                              <dd className="mt-0.5 break-words text-foreground">
                                {row.expirationDate}
                              </dd>
                            </div>
                            <div className="min-w-0">
                              <dt className="text-xs text-muted-foreground">
                                {t('columns.hours')}
                              </dt>
                              <dd className="mt-0.5 break-words text-foreground">
                                {row.hours}
                              </dd>
                            </div>
                            <div className="min-w-0">
                              <dt className="text-xs text-muted-foreground">
                                {t('columns.document')}
                              </dt>
                              <dd className="mt-0.5">
                                {renderDocumentCell(row)}
                              </dd>
                            </div>
                          </dl>
                        </div>

                        <span className="hidden lg:inline">
                          {row.submissionDate}
                        </span>
                        <span className="hidden truncate lg:inline">
                          {row.description}
                        </span>
                        <span className="hidden lg:inline">{row.hours}</span>
                        <span className="hidden lg:inline">
                          {row.expirationDate}
                        </span>
                        <span className="hidden truncate lg:inline">
                          {renderDocumentCell(row)}
                        </span>
                        <div className="hidden lg:flex lg:justify-end">
                          {renderRowActions(row)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })
        ) : (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            {t('noRecords')}
          </div>
        )}
      </div>

      <ServerListPagination
        enabled
        isLoading={listQuery.isLoading}
        totalCount={total}
        pageIndex={page}
        pageSize={limit}
        onPageChange={setPage}
        onPageSizeChange={setLimit}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingRow ? t('editTitle') : t('addTitle')}
        width="md"
        id="continuing-education-modal"
        footerClassName="shrink-0 bg-card"
        footer={
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              title={t('common:buttons.cancel')}
              className="rounded-10px w-full sm:w-auto"
              onClick={closeModal}
            />
            <Button
              type="button"
              variant="filled"
              title={t('common:buttons.save')}
              className="rounded-10px w-full sm:w-auto"
              isLoading={isSaving}
              onClick={() => void onSave()}
            />
          </div>
        }
      >
        <div className="grid gap-4">
          <Select
            label={t('form.dsp')}
            isRequired
            placeholder={t('form.selectDsp')}
            options={dspOptions}
            value={
              dspOptions.find(
                (option) => option.value === formState.dspUserId
              ) ?? null
            }
            onChange={(value) =>
              setFormState((prev) => ({
                ...prev,
                dspUserId: String(
                  (value as { value: string } | null)?.value ?? ''
                )
              }))
            }
            portalRootId={true}
            isSearchable
          />
          <CustomDatePicker
            label={t('form.submissionDate')}
            isRequired
            selected={parsePickerDate(formState.submissionDate)}
            onChange={(date) => {
              if (!date) {
                setFormState((prev) => ({ ...prev, submissionDate: '' }));
                return;
              }
              setFormState((prev) => ({
                ...prev,
                submissionDate: formatApiDate(date)
              }));
            }}
            placeholderText={t('form.datePlaceholder')}
            dateFormat="MM/dd/yyyy"
            minDate={getDatePickerMinDate()}
            maxDate={new Date()}
            showIcon
            preferOpenBelow
            scrollIntoViewOnOpen
          />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-muted-foreground">
              {t('form.description')} <span className="text-red-500">*</span>
            </label>
            <textarea
              className="w-full min-h-24 rounded-10px border border-border bg-card px-3 py-2.5 text-sm text-foreground"
              value={formState.description}
              onChange={(event) =>
                setFormState((prev) => ({
                  ...prev,
                  description: event.target.value
                }))
              }
              placeholder={t('form.descriptionPlaceholder')}
            />
          </div>
          <InputField
            label={t('form.hours')}
            type="number"
            value={formState.hours}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, hours: event.target.value }))
            }
            isRequired
            min={0}
            step="0.01"
          />
          <CustomDatePicker
            label={t('form.expirationDate')}
            isRequired
            selected={parsePickerDate(formState.expirationDate)}
            onChange={(date) => {
              if (!date) {
                setFormState((prev) => ({ ...prev, expirationDate: '' }));
                return;
              }
              setFormState((prev) => ({
                ...prev,
                expirationDate: formatApiDate(date)
              }));
            }}
            placeholderText={t('form.datePlaceholder')}
            dateFormat="MM/dd/yyyy"
            minDate={
              parsePickerDate(formState.submissionDate) ??
              getDatePickerMinDate()
            }
            maxDate={getDatePickerMaxFutureDate()}
            showIcon
            preferOpenBelow
            scrollIntoViewOnOpen
          />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-muted-foreground">
              {t('form.supportingDocument')}
            </label>
            <div
              role="button"
              tabIndex={0}
              className={`w-full rounded-10px border-2 border-dashed bg-card p-4 text-sm transition-colors ${
                isDragOver
                  ? 'border-primary bg-surface'
                  : 'border-border hover:border-primary'
              }`}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
            >
              <p className="text-foreground">
                {t('form.dragDrop')}{' '}
                <span className="text-primary underline">
                  {t('form.chooseFile')}
                </span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('form.acceptedFormats')}
              </p>
              {supportingFile ? (
                <div className="mt-2 flex items-center justify-between gap-3 rounded-8px bg-muted px-3 py-2">
                  <span className="truncate text-xs text-foreground">
                    {supportingFile.name}
                  </span>
                  <Button
                    type="button"
                    variant="none"
                    className="min-w-0 px-2 py-1 text-xs text-red"
                    onClick={(event) => {
                      event.stopPropagation();
                      setSupportingFile(null);
                    }}
                    title={t('form.remove')}
                  />
                </div>
              ) : null}
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleSupportingFileChange}
                className="hidden"
              />
            </div>
            {editingRow?.supportingFileId && !supportingFile ? (
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
                  onClick={() =>
                    void handleDownloadSupportingDoc(
                      editingRow.supportingFileId as string,
                      editingRow.id
                    )
                  }
                >
                  <Icon name="download" className="icon-wrapper w-3.5 h-3.5" />
                  <span>{t('form.downloadExisting')}</span>
                </button>
                <span className="text-xs text-muted-foreground">
                  {t('form.uploadToReplace')}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </Modal>

      <DeleteModal
        isOpen={isDeleteOpen}
        onClose={() => {
          setIsDeleteOpen(false);
          setRowToDelete(null);
        }}
        onConfirm={() => void onDelete()}
        title={t('deleteTitle')}
        description={t('deleteDescription')}
        isLoading={isDeleting}
      />
    </div>
  );
};

export default ContinuingEducation;
