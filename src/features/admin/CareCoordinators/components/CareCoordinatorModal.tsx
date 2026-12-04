import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  useCreateCareCoordinator,
  useGetCareCoordinatorById,
  useUpdateCareCoordinator,
  useUploadCareCoordinatorFiles
} from '@api/careCoordinator';
import {
  downloadCareCoordinatorFile,
  type FileListRowDTO,
  type FilesListPayload,
  useCareCoordinatorFilesList,
  useDeleteFile
} from '@api/files';
import { useGetPatientList } from '@api/patient';
import { tagsRepository } from '@api/repositories/tags';
import { useGetRoles } from '@api/roles';
import { invalidateTagAssignments, useGetTagAssignments } from '@api/tags';
import {
  CareCoordinatorDTO,
  COORDINATOR_TYPES,
  COORDINATOR_TYPE_LABELS,
  CoordinatorType
} from '@api/types/careCoordinator.dto';
import { USER_ROLE } from '@api/types/user.dto';
import { UserModalSectionHeading } from '@features/admin/AllUsers/components/userModalShared';
import { resolveRoleIdBySlug } from '@helper/resolveRoleId';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import {
  FILE_MAGIC_PROFILE,
  validateFilesMagicBytes
} from '@lib/fileValidation';
import {
  createCareCoordinatorFormSchema,
  CareCoordinatorFormValues
} from '@schema/careCoordinatorSchema';
import clsx from 'clsx';
import { Controller, Resolver, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import TagMultiSelect from '@/components/TagMultiSelect';
import { UserAddressFields } from '@/components/UserAddressFields';
import { showToast, formatPhoneInput } from '@/helper';
import {
  runSubmitAddressZipValidation,
  useUsStateNameResolver
} from '@/helper/addressZipValidation';
import { formatDateTime12Hour } from '@/helper/dateUtils';
import { handleEntityPhoneSubmitError } from '@/helper/entityPhoneValidation';
import { LOCATION_COUNTY_REQUIRED_FIELD } from '@/schema/userSchema';

interface CareCoordinatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  coordinatorId: string | null;
}

const defaultForm: CareCoordinatorFormValues = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  type: '' as CareCoordinatorFormValues['type'],
  clientIds: [],
  address: '',
  city: '',
  zipCode: '',
  state: '',
  county: '',
  [LOCATION_COUNTY_REQUIRED_FIELD]: false
};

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

/**
 * Create API may return id as `data.id`, top-level `id`, or `data` as the id string.
 */
function getCreatedIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const r = res as Record<string, unknown>;

  if (typeof r.id === 'string' && r.id.length > 0) {
    return r.id;
  }

  const inner = r.data;
  if (typeof inner === 'string' && inner.length > 0) {
    return inner;
  }
  if (inner && typeof inner === 'object' && inner !== null) {
    const id = (inner as { id?: unknown }).id;
    if (typeof id === 'string' && id.length > 0) {
      return id;
    }
  }

  return undefined;
}

/**
 * Detail API may expose assignments as `clientIds`, nested `clients`, etc.
 * Normalize to string[] so react-select options (string values) match.
 */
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

const CareCoordinatorModal = ({
  isOpen,
  onClose,
  coordinatorId
}: CareCoordinatorModalProps) => {
  const { t } = useTranslation(['careCoordinators', 'common']);
  const isEditMode = Boolean(coordinatorId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stagedFilesListRef = useRef<HTMLDivElement>(null);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [filePendingDelete, setFilePendingDelete] =
    useState<FileListRowDTO | null>(null);
  /** Set after first successful create in this session (enables update + retry upload without duplicate create). */
  const [createdCoordinatorId, setCreatedCoordinatorId] = useState<
    string | null
  >(null);
  const [isSaveInProgress, setIsSaveInProgress] = useState(false);

  const updateHookId = coordinatorId ?? createdCoordinatorId ?? '';
  const excludeCoordinatorIdRef = useRef<string | undefined>(undefined);
  excludeCoordinatorIdRef.current = updateHookId || undefined;
  const coordinatorSchema = useMemo(
    () =>
      createCareCoordinatorFormSchema(() => excludeCoordinatorIdRef.current),
    []
  );

  const { data: ccAssignmentRows = [] } = useGetTagAssignments(
    'care-coordinator',
    coordinatorId,
    isOpen && Boolean(coordinatorId)
  );
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [originalTagIds, setOriginalTagIds] = useState<string[]>([]);

  useEffect(() => {
    if (!coordinatorId) return;
    if (!Array.isArray(ccAssignmentRows)) return;
    const next = ccAssignmentRows.map((r) => r.tagId);
    setTagIds(next);
    setOriginalTagIds(next);
  }, [coordinatorId, ccAssignmentRows]);

  useEffect(() => {
    if (!isOpen) {
      setTagIds([]);
      setOriginalTagIds([]);
      setIsSaveInProgress(false);
    }
  }, [isOpen]);

  const { data: rolesData } = useGetRoles();
  const careCoordinatorRoleId = useMemo(
    () => resolveRoleIdBySlug(USER_ROLE.CARE_COORDINATOR, rolesData?.data),
    [rolesData?.data]
  );

  const { data: coordinator, isLoading: isCoordinatorLoading } =
    useGetCareCoordinatorById(coordinatorId, isOpen && isEditMode);

  const { data: filesPage, isFetching: isFilesFetching } =
    useCareCoordinatorFilesList(
      coordinatorId,
      isOpen && isEditMode && Boolean(coordinatorId)
    );

  const uploadedFiles: FileListRowDTO[] =
    (filesPage as FilesListPayload | undefined)?.data ?? [];

  const { data: patientList } = useGetPatientList({ optionsOnly: true });

  const clientOptions = useMemo(() => {
    const rows = Array.isArray(patientList) ? patientList : [];
    return rows
      .map((c) => {
        const id = c?.id != null ? String(c.id) : '';
        return {
          label: `${c?.firstName ?? ''} ${c?.lastName ?? ''}`.trim(),
          value: id
        };
      })
      .filter((o) => o.value.length > 0);
  }, [patientList]);

  const typeOptions = useMemo(
    () =>
      COORDINATOR_TYPES.map((t) => ({
        value: t,
        label: COORDINATOR_TYPE_LABELS[t]
      })),
    []
  );

  const { mutateAsync: createCoordinator, isPending: isCreatePending } =
    useCreateCareCoordinator();
  const { mutateAsync: updateCoordinator, isPending: isUpdatePending } =
    useUpdateCareCoordinator(updateHookId);
  const { mutateAsync: uploadCoordinatorFiles, isPending: isUploadPending } =
    useUploadCareCoordinatorFiles();
  const { mutateAsync: deletePersistedFile, isPending: isDeleteFilePending } =
    useDeleteFile();

  const resolveStateName = useUsStateNameResolver();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isValid }
  } = useForm<CareCoordinatorFormValues>({
    mode: 'onChange',
    reValidateMode: 'onChange',
    resolver: yupResolver(
      coordinatorSchema
    ) as Resolver<CareCoordinatorFormValues>,
    defaultValues: defaultForm
  });

  useEffect(() => {
    if (!isOpen) setFilePendingDelete(null);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !isEditMode) {
      reset(defaultForm);
    }
  }, [isOpen, isEditMode, reset]);

  useEffect(() => {
    if (!isOpen) {
      setStagedFiles([]);
      setCreatedCoordinatorId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (stagedFiles.length > 0) {
      stagedFilesListRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [stagedFiles.length]);

  useEffect(() => {
    if (!isEditMode || !coordinator) return;
    const c = coordinator as Partial<CareCoordinatorDTO> &
      Record<string, unknown>;
    reset({
      firstName: coordinator.firstName ?? '',
      lastName: coordinator.lastName ?? '',
      email: coordinator.email ?? '',
      phone: coordinator.phone ?? '',
      type: (coordinator.type as CoordinatorType) ?? '',
      clientIds: normalizeCoordinatorClientIds(c),
      address: coordinator.address ?? '',
      city: coordinator.city ?? '',
      zipCode: coordinator.zipCode ?? '',
      state: coordinator.state ?? '',
      county: coordinator.county ?? ''
    });
  }, [coordinator, isEditMode, reset]);

  const onSubmit = async (values: CareCoordinatorFormValues) => {
    setIsSaveInProgress(true);
    try {
      await submitCoordinator(values);
    } finally {
      setIsSaveInProgress(false);
    }
  };

  const submitCoordinator = async (values: CareCoordinatorFormValues) => {
    const zipValidationMessage = await runSubmitAddressZipValidation({
      input: {
        street: values.address,
        zip: values.zipCode,
        city: values.city,
        state: values.state
      },
      resolveStateName,
      setError,
      clearErrors,
      zipField: 'zipCode',
      cityField: 'city',
      stateField: 'state'
    });
    if (zipValidationMessage) {
      showToast(zipValidationMessage, 'ERROR');
      return;
    }

    const clientIds = (values.clientIds ?? [])
      .map((id) => String(id))
      .filter((id) => id.length > 0);

    const isUpdate = Boolean(coordinatorId || createdCoordinatorId);

    const payload = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      type: values.type as CoordinatorType,
      address: values.address.trim(),
      city: values.city.trim(),
      zipCode: values.zipCode.trim(),
      state: values.state.trim(),
      county: values.county?.trim() || undefined,
      // Updates must always send clientIds (including []) so the server replaces assignments.
      // Creates omit an empty list to match optional payload fields.
      ...(isUpdate || clientIds.length > 0 ? { clientIds } : {})
    };

    let targetId: string | undefined =
      coordinatorId ?? createdCoordinatorId ?? undefined;

    try {
      if (coordinatorId) {
        await updateCoordinator(payload);
        targetId = coordinatorId;
      } else if (createdCoordinatorId) {
        await updateCoordinator(payload);
        targetId = createdCoordinatorId;
      } else {
        const created = await createCoordinator(payload);
        const newId = getCreatedIdFromResponse(created);
        if (!newId) {
          showToast(
            'Care coordinator was saved but the server response did not include an id.',
            'ERROR'
          );
          return;
        }
        setCreatedCoordinatorId(newId);
        targetId = newId;
      }

      // Only update tags if they have changed from the original state
      if (
        targetId &&
        JSON.stringify([...originalTagIds].sort()) !==
          JSON.stringify([...tagIds].sort())
      ) {
        try {
          await tagsRepository.replaceAssignments(
            'care-coordinator',
            targetId,
            tagIds
          );
          invalidateTagAssignments('care-coordinator', targetId);
        } catch (e) {
          console.error('Failed to save care coordinator tags', e);
          showToast(
            'Care coordinator was saved, but tags could not be updated. Please try again.',
            'ERROR'
          );
          return;
        }
      }

      if (stagedFiles.length > 0) {
        if (!targetId) {
          showToast(
            'Cannot upload files without a care coordinator id.',
            'ERROR'
          );
          return;
        }
        const formData = new FormData();
        formData.append('documentType', 'Other');
        stagedFiles.forEach((file) => {
          formData.append('files', file);
        });
        await uploadCoordinatorFiles({ id: targetId, formData });
      }

      setStagedFiles([]);
      setCreatedCoordinatorId(null);
      onClose();
    } catch (error) {
      handleEntityPhoneSubmitError(error, setError, { showToast: false });
    }
  };

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files?.length) return;
    const picked = Array.from(files);
    const { accepted, rejected } = await validateFilesMagicBytes(
      picked,
      FILE_MAGIC_PROFILE.documentsAndImages
    );
    rejected.forEach(({ file, message }) => {
      showToast(`${file.name}: ${message}`, 'ERROR');
    });
    if (accepted.length > 0) {
      setStagedFiles((prev) => [...prev, ...accepted]);
    }
    e.target.value = '';
  };

  const removeStagedFile = (index: number) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDownloadPersisted = async (row: FileListRowDTO) => {
    try {
      await downloadCareCoordinatorFile(row.id, row.originalFilename);
    } catch {
      showToast('Could not download file.', 'ERROR');
    }
  };

  const handleConfirmRemovePersisted = async () => {
    if (!filePendingDelete) return;
    try {
      await deletePersistedFile(filePendingDelete.id);
      setFilePendingDelete(null);
    } catch {
      /* error toast from mutation */
    }
  };

  const isSavePending =
    isSaveInProgress ||
    isCreatePending ||
    isUpdatePending ||
    isUploadPending ||
    isDeleteFilePending;
  const showFormSkeleton = isEditMode && isCoordinatorLoading;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={isEditMode ? t('editCoordinator') : t('addCoordinator')}
        width="sm"
        className="rounded-lg shadow-xl"
        id="care-coordinator-modal"
        modalBodyRGClassName="max-h-[min(70dvh,560px)]"
        contentClassName={clsx(
          showFormSkeleton && 'flex flex-col min-h-[240px]'
        )}
        footer={
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={onClose}
              className="w-full rounded-md font-medium text-sm text-foreground bg-card border-border hover:bg-muted/50! whitespace-nowrap sm:min-w-[120px] sm:w-auto"
              parentClassName="w-full sm:w-auto"
            />
            <Button
              variant="filled"
              title={t('common:buttons.save')}
              isLoading={isSavePending}
              isDisabled={showFormSkeleton || isSavePending || !isValid}
              onClick={handleSubmit(onSubmit)}
              className="w-full rounded-md font-medium text-sm bg-primary text-white hover:bg-primary/90! whitespace-nowrap sm:min-w-[140px] sm:w-auto"
              parentClassName="w-full sm:w-auto"
            />
          </div>
        }
      >
        {showFormSkeleton ? (
          <div className="relative flex-1 min-h-[320px]">
            <SectionLoader className="bg-card/90" />
          </div>
        ) : (
          <form
            className="flex flex-col gap-6"
            onSubmit={(e) => e.preventDefault()}
          >
            <section className="flex flex-col gap-4">
              <UserModalSectionHeading
                title={t('formSections.personalInformation')}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                <InputField
                  name="firstName"
                  isRequired
                  register={register}
                  type="text"
                  label={t('form.firstName')}
                  placeholder={t('form.firstNamePlaceholder')}
                  error={errors.firstName?.message}
                />
                <InputField
                  name="lastName"
                  isRequired
                  register={register}
                  type="text"
                  label={t('form.lastName')}
                  placeholder={t('form.lastNamePlaceholder')}
                  error={errors.lastName?.message}
                />
                <Controller
                  name="phone"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      name="phone"
                      isRequired
                      type="text"
                      label={t('form.phone')}
                      placeholder={t('form.phonePlaceholder')}
                      value={field.value ?? ''}
                      error={errors.phone?.message as string | undefined}
                      onChange={(e) =>
                        field.onChange(formatPhoneInput(e.target.value))
                      }
                      onBlur={field.onBlur}
                    />
                  )}
                />
                <InputField
                  name="email"
                  isRequired
                  register={register}
                  type="text"
                  label={t('form.email')}
                  placeholder={t('form.emailPlaceholder')}
                  error={errors.email?.message}
                />
                <Controller
                  name="type"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label={t('form.type')}
                      isRequired
                      placeholder={t('form.selectType')}
                      options={typeOptions}
                      value={
                        typeOptions.find((o) => o.value === field.value) ?? null
                      }
                      onChange={(val) => {
                        const v = (val as OptionTypeGlobal | null)?.value;
                        field.onChange(v ?? '');
                      }}
                      error={errors.type?.message}
                      portalRootId="care-coordinator-modal"
                    />
                  )}
                />
                <Controller
                  name="clientIds"
                  control={control}
                  render={({ field: { onChange, value } }) => (
                    <Select
                      label={t('form.assignClients')}
                      placeholder={t('form.selectClient')}
                      options={clientOptions}
                      error={errors.clientIds?.message as string | undefined}
                      value={clientOptions.filter((opt) =>
                        (value as string[] | undefined)?.some(
                          (id) => String(id) === opt.value
                        )
                      )}
                      onChange={(val) =>
                        onChange(
                          (val as OptionTypeGlobal[] | null)?.map((c) =>
                            String(c.value)
                          ) ?? []
                        )
                      }
                      portalRootId="care-coordinator-modal"
                      isMulti
                    />
                  )}
                />
                <div className="sm:col-span-2">
                  <TagMultiSelect
                    roleId={careCoordinatorRoleId}
                    value={tagIds}
                    onChange={setTagIds}
                    label={t('form.tagsOptional')}
                  />
                </div>
              </div>
            </section>

            <section className="flex flex-col gap-4">
              <UserModalSectionHeading title={t('formSections.address')} />
              <UserAddressFields
                control={control}
                register={register}
                setValue={setValue}
                clearErrors={clearErrors}
                errors={errors}
                addressLabel={t('form.address')}
                addressPlaceholder={t('form.addressPlaceholder')}
                cityLabel={t('form.city')}
                cityPlaceholder={t('form.cityPlaceholder')}
                zipLabel={t('form.zipCode')}
                zipPlaceholder={t('form.zipCodePlaceholder')}
                portalRootId="care-coordinator-modal"
                syncLocationCountyRequired
              />
            </section>

            <section className="flex flex-col gap-4">
              <UserModalSectionHeading
                title={t('formSections.careCoordinatorFiles')}
              />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-muted-foreground">
                    {t('form.filesSectionDescription')}
                  </p>
                </div>
                {/* `display:none` breaks `change` when opening via .click() in several browsers; use screen-reader-only instead */}
                <input
                  ref={fileInputRef}
                  id="care-coordinator-file-input"
                  type="file"
                  className="sr-only"
                  multiple
                  onChange={handleFileInputChange}
                  aria-label={t('form.selectFilesUpload')}
                />
                <Button
                  type="button"
                  variant="outline"
                  title={t('form.uploadFiles')}
                  isDisabled={isSavePending}
                  onClick={handleUploadClick}
                  icon={<Icon name="upload" className="icon-wrapper w-4 h-4" />}
                  isIconFirst
                  className="rounded-10px shrink-0"
                />
              </div>
              {isEditMode && coordinatorId && (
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
                      {t('form.noFilesUploadedYet')}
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
                          <div className="flex items-center gap-1 shrink-0 max-sm:ml-auto">
                            <Button
                              type="button"
                              variant="none"
                              isIconFirst
                              onClick={() => void handleDownloadPersisted(row)}
                              isDisabled={isDeleteFilePending}
                              icon={
                                <Icon
                                  name="download"
                                  className="icon-wrapper w-4 h-4 text-teal-900"
                                />
                              }
                              className="p-1.5! min-w-0"
                            >
                              <span className="sr-only">
                                Download {row.originalFilename}
                              </span>
                            </Button>
                            <Button
                              type="button"
                              variant="none"
                              isIconFirst
                              onClick={() => setFilePendingDelete(row)}
                              isDisabled={isDeleteFilePending}
                              icon={
                                <Icon
                                  name="delete"
                                  className="icon-wrapper w-4 h-4 text-red"
                                />
                              }
                              className="p-1.5! min-w-0"
                            >
                              <span className="sr-only">
                                Remove {row.originalFilename}
                              </span>
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {stagedFiles.length > 0 && (
                <div
                  ref={stagedFilesListRef}
                  className="rounded-lg border border-border bg-muted overflow-hidden"
                  role="region"
                  aria-label={t('form.filesSelectedUpload')}
                >
                  <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b border-border bg-card/80">
                    {t('form.selectedFilesCount', {
                      count: stagedFiles.length
                    })}
                  </p>
                  <ul className="divide-y divide-border max-h-48 overflow-y-auto">
                    {stagedFiles.map((file, index) => (
                      <li
                        key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                        className="flex items-center gap-3 px-3 py-2.5 text-sm bg-card"
                      >
                        <span className="min-w-0 flex-1 truncate text-foreground">
                          {file.name}
                        </span>
                        <span className="shrink-0 text-muted-foreground tabular-nums">
                          {formatFileSize(file.size)}
                        </span>
                        <Button
                          type="button"
                          variant="none"
                          onClick={() => removeStagedFile(index)}
                          icon={
                            <Icon
                              name="close"
                              className="icon-wrapper w-4 h-4 text-muted-foreground"
                            />
                          }
                          className="p-1! shrink-0"
                          aria-label={`Remove ${file.name}`}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                {t('form.filesUploadHint')}
              </p>
            </section>
          </form>
        )}
      </Modal>
      <DeleteModal
        isOpen={!!filePendingDelete}
        onClose={() => setFilePendingDelete(null)}
        onConfirm={() => void handleConfirmRemovePersisted()}
        title={t('form.removeFile')}
        description={
          filePendingDelete
            ? `Remove "${filePendingDelete.originalFilename}" from this care coordinator? This action cannot be undone.`
            : ''
        }
        isLoading={isDeleteFilePending}
        parentClassName="z-[60]"
      />
    </>
  );
};

export default CareCoordinatorModal;
