import { useEffect, useMemo, useState, type ChangeEvent } from 'react';

import { tagsRepository } from '@api/repositories/tags';
import { useGetRoles } from '@api/roles';
import {
  useCreateTag,
  useDeleteTag,
  useGetTagsPaginated,
  useUpdateTag
} from '@api/tags';
import { GRID_VIEW_PAGE_SIZE } from '@constant/index';
import { formatRoleDisplayName, handleAxiosError } from '@helper/index';
import { yupResolver } from '@hookform/resolvers/yup';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import Select, { type SelectOption } from '@lib/Common/Select';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import { useTableManagement } from '@lib/Common/Table';
import { toast } from '@lib/Common/Toast/toast';
import Tooltip from '@lib/Common/Tooltip';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { tagFormSchema, type TagFormSchemaType } from '@/schema/tagSchema';

import type { TagDto } from '@api/types/tags.dto';

interface TagsTabProps {
  description: string;
}

type SortColumn = 'label' | 'expirationDays' | 'createdAt';
type SortOrder = 'ASC' | 'DESC';

function readTagsPage(payload: unknown): { rows: TagDto[]; total: number } {
  if (Array.isArray(payload)) {
    return { rows: payload as TagDto[], total: payload.length };
  }
  if (!payload || typeof payload !== 'object') {
    return { rows: [], total: 0 };
  }
  const page = payload as { rows?: TagDto[]; total?: number };
  return {
    rows: Array.isArray(page.rows) ? page.rows : [],
    total: typeof page.total === 'number' ? page.total : 0
  };
}

const formatExpiration = (
  days: number | null,
  t: (key: string, options?: Record<string, unknown>) => string
): string => {
  if (days == null) return t('tags.permanent');
  return t('tags.days', { count: days });
};

function resolveTagRoleNames(
  roleIds: string[] | undefined,
  roleIdToName: Map<string, string>
): string[] {
  return (roleIds ?? []).map((id) => roleIdToName.get(id) ?? 'Unknown');
}

function TagRolesCell({
  roleIds,
  roleIdToName
}: {
  roleIds: string[] | undefined;
  roleIdToName: Map<string, string>;
}) {
  const names = resolveTagRoleNames(roleIds, roleIdToName);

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

const emptyDefaults: TagFormSchemaType = {
  label: '',
  expirationDays: '',
  roleIds: []
};

const useTagsPage = (params: object) => useGetTagsPaginated(params);

const TagsTab = ({ description }: TagsTabProps) => {
  const { t } = useTranslation('systemSettings');
  const perm = usePermission('SETTINGS');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editingTagExpirationDays, setEditingTagExpirationDays] = useState<
    number | null
  >(null);
  const [isExpirationConfirmOpen, setIsExpirationConfirmOpen] = useState(false);
  const [pendingSubmitValues, setPendingSubmitValues] =
    useState<TagFormSchemaType | null>(null);
  const [isLoadingRoleAssignments, setIsLoadingRoleAssignments] =
    useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [tagToDelete, setTagToDelete] = useState<TagDto | null>(null);

  const {
    apiData,
    currentPage: pageIndex,
    pageSize,
    setCurrentPage: setPageIndex,
    setPageSize,
    searchQuery,
    setSearchQuery,
    sorting,
    onSortingChange
  } = useTableManagement<TagDto[], object>({
    apiCall: useTagsPage,
    initialQueryParams: {
      page: 1,
      sortColumn: 'createdAt',
      sortOrder: 'desc',
      limit: GRID_VIEW_PAGE_SIZE
    },
    defaultPageSize: GRID_VIEW_PAGE_SIZE
  });

  const { data: rolesData } = useGetRoles();

  const roleOptions = useMemo<SelectOption[]>(() => {
    return (
      rolesData?.data?.map((role) => ({
        value: role.id,
        label: formatRoleDisplayName(role.name, role.slug)
      })) ?? []
    );
  }, [rolesData?.data]);

  const roleIdToName = useMemo(() => {
    const map = new Map<string, string>();
    for (const role of rolesData?.data ?? []) {
      map.set(role.id, formatRoleDisplayName(role.name, role.slug));
    }
    return map;
  }, [rolesData?.data]);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<TagFormSchemaType>({
    resolver: yupResolver(tagFormSchema) as Resolver<TagFormSchemaType>,
    defaultValues: emptyDefaults
  });

  const { mutateAsync: createTag, isPending: isCreating } = useCreateTag();
  const { mutateAsync: updateTag, isPending: isUpdating } = useUpdateTag();
  const { mutateAsync: deleteTag, isPending: isDeleting } = useDeleteTag();

  const { rows: tags, total } = readTagsPage(apiData?.data);
  const isLoading = apiData?.isLoading ?? false;
  const isSaving = isCreating || isUpdating;

  const activeSortColumn =
    (sorting[0]?.id as SortColumn | undefined) ?? 'createdAt';
  const activeSortOrder: SortOrder = sorting[0]?.desc ? 'DESC' : 'ASC';

  const handleSort = (column: SortColumn) => {
    const isActive = activeSortColumn === column;
    onSortingChange([
      {
        id: column,
        desc: isActive ? activeSortOrder === 'ASC' : column === 'createdAt'
      }
    ]);
  };

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
    setPageIndex(1);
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
        {activeSortColumn === column
          ? activeSortOrder === 'ASC'
            ? '↑'
            : '↓'
          : '↕'}
      </span>
    </button>
  );

  const isShorteningExpiration = (
    oldDays: number | null,
    newDays: number | null
  ): boolean => {
    if (oldDays == null || newDays == null) return false;
    return newDays < oldDays;
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTagId(null);
    setEditingTagExpirationDays(null);
    setIsExpirationConfirmOpen(false);
    setPendingSubmitValues(null);
    setIsLoadingRoleAssignments(false);
    reset(emptyDefaults);
  };

  const openCreate = () => {
    setEditingTagId(null);
    setEditingTagExpirationDays(null);
    reset(emptyDefaults);
    setIsModalOpen(true);
  };

  const openEdit = async (tag: TagDto) => {
    setEditingTagId(tag.id);
    setEditingTagExpirationDays(tag.expirationDays);
    setIsModalOpen(true);
    setIsLoadingRoleAssignments(true);

    let roleIds = tag.roleIds ?? [];
    try {
      if (roleIds.length === 0) {
        const envelope = await tagsRepository.getOne(tag.id);
        roleIds = envelope.data?.roleIds ?? [];
      }
      reset({
        label: tag.label,
        expirationDays:
          tag.expirationDays == null ? '' : String(tag.expirationDays),
        roleIds
      });
    } catch (error) {
      console.error('Failed to load tag roles', error);
    } finally {
      setIsLoadingRoleAssignments(false);
    }
  };

  const parseExpirationForApi = (raw: string): number | null => {
    if (raw.trim() === '') return null;
    return Number.parseInt(raw.trim(), 10);
  };

  const saveTag = async (values: TagFormSchemaType) => {
    const label = values.label.trim();
    const expirationDays = parseExpirationForApi(values.expirationDays);
    const roleIds = values.roleIds ?? [];

    if (editingTagId) {
      const result = await updateTag({
        id: editingTagId,
        body: { label, expirationDays, roleIds }
      });
      const payload =
        result && typeof result === 'object' && 'data' in result
          ? (result as { data: { expirationRecalc?: { removed?: number } } })
              .data
          : (result as { expirationRecalc?: { removed?: number } });
      const recalc = payload?.expirationRecalc;
      if (recalc?.removed && recalc.removed > 0) {
        toast.info(
          `Expiration updated. ${recalc.removed} assignment(s) were removed because they fell outside the new duration.`
        );
      }
    } else {
      await createTag({
        label,
        expirationDays: expirationDays ?? undefined,
        roleIds
      });
    }

    toast.success(editingTagId ? 'Tag updated' : 'Tag added');
    if (!editingTagId) setPageIndex(1);
    closeModal();
  };

  const onSubmit = async (values: TagFormSchemaType) => {
    const expirationDays = parseExpirationForApi(values.expirationDays);

    if (
      editingTagId &&
      isShorteningExpiration(editingTagExpirationDays, expirationDays)
    ) {
      setPendingSubmitValues(values);
      setIsExpirationConfirmOpen(true);
      return;
    }

    try {
      await saveTag(values);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleConfirmExpirationChange = async () => {
    if (!pendingSubmitValues) return;
    try {
      await saveTag(pendingSubmitValues);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setIsExpirationConfirmOpen(false);
      setPendingSubmitValues(null);
    }
  };

  const handleDeleteClick = (tag: TagDto) => {
    setTagToDelete(tag);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!tagToDelete) return;
    try {
      await deleteTag(tagToDelete.id);
      toast.success(`"${tagToDelete.label}" removed successfully`);
      setIsDeleteModalOpen(false);
      setTagToDelete(null);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    if (!isModalOpen) return;
    if (editingTagId) return;
    reset(emptyDefaults);
  }, [isModalOpen, editingTagId, reset]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-muted-foreground">{description}</p>
        {perm.canCreate ? (
          <Button
            type="button"
            variant="filled"
            title={t('tags.addTag')}
            className="rounded-10px"
            onClick={openCreate}
          />
        ) : null}
      </div>

      <InputField
        type="text"
        placeholder={t('tags.searchTags')}
        value={searchQuery}
        onChange={handleSearchChange}
        parentClassName="md:w-80"
      />

      <div className="overflow-x-auto rounded-14px border border-border">
        <div className="grid min-w-[720px] grid-cols-[minmax(160px,1fr)_minmax(160px,1fr)_minmax(100px,0.7fr)_180px] gap-3 bg-muted px-4 py-3 text-xs font-semibold text-muted-foreground">
          {renderSortHeader(t('tags.columns.name'), 'label')}
          <span>{t('tags.columns.roles')}</span>
          {renderSortHeader(t('tags.columns.expiration'), 'expirationDays')}
          <span className="text-right">{t('tags.columns.action')}</span>
        </div>
        {isLoading ? (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            {t('tags.loading')}
          </div>
        ) : tags.length ? (
          tags.map((tag) => (
            <div
              key={tag.id}
              className="grid min-w-[720px] grid-cols-[minmax(160px,1fr)_minmax(160px,1fr)_minmax(100px,0.7fr)_180px] items-center gap-3 border-t border-border px-4 py-3 text-sm"
            >
              <div className="min-w-0 truncate font-medium text-foreground">
                {tag.label}
              </div>
              <TagRolesCell roleIds={tag.roleIds} roleIdToName={roleIdToName} />
              <span className="text-muted-foreground">
                {formatExpiration(tag.expirationDays, t)}
              </span>
              <div className="flex justify-end gap-2">
                {perm.canEdit ? (
                  <Button
                    type="button"
                    variant="outline"
                    title={t('tags.edit')}
                    className="rounded-10px"
                    parentClassName="shrink-0"
                    onClick={() => void openEdit(tag)}
                  />
                ) : null}
                {perm.canDelete ? (
                  <Button
                    type="button"
                    variant="outline"
                    title={t('tags.delete')}
                    className="rounded-10px text-red"
                    parentClassName="shrink-0"
                    onClick={() => handleDeleteClick(tag)}
                  />
                ) : null}
              </div>
            </div>
          ))
        ) : (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            {t('tags.empty')}
          </div>
        )}
      </div>

      <ServerListPagination
        enabled
        isLoading={isLoading}
        totalCount={total}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={setPageIndex}
        onPageSizeChange={setPageSize}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingTagId ? t('tags.editTag') : t('tags.addTag')}
        width="xs"
        className="rounded-20px"
        contentClassName="overflow-y-auto pr-1"
        footerClassName="shrink-0 bg-card"
        footer={
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <Button
              type="button"
              variant="outline"
              title={t('tags.cancel')}
              className="rounded-10px font-semibold! px-6 w-full sm:w-auto"
              parentClassName="w-full min-w-0 sm:w-auto"
              onClick={closeModal}
            />
            <Button
              type="button"
              variant="filled"
              title={t('tags.save')}
              className="rounded-10px font-semibold! px-8 w-full sm:w-auto"
              parentClassName="w-full min-w-0 sm:w-auto"
              isLoading={isSaving}
              isDisabled={isSaving || isLoadingRoleAssignments}
              onClick={handleSubmit(onSubmit)}
            />
          </div>
        }
      >
        {isLoadingRoleAssignments ? (
          <div className="flex justify-center py-10">
            <SectionLoader />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <InputField
              type="text"
              label={t('tags.tagName')}
              placeholder={t('tags.tagNamePlaceholder')}
              isRequired
              register={register}
              name="label"
              error={errors.label?.message}
            />
            <InputField
              type="number"
              label={t('tags.expirationDays')}
              placeholder={t('tags.expirationPlaceholder')}
              register={register}
              name="expirationDays"
              min={1}
              error={errors.expirationDays?.message}
            />
            <Controller
              name="roleIds"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('tags.roles')}
                  isRequired
                  isMulti
                  isClearable
                  options={roleOptions}
                  value={roleOptions.filter((option) =>
                    (field.value ?? []).includes(String(option.value))
                  )}
                  onChange={(value) =>
                    field.onChange(
                      (value as SelectOption[] | null)?.map((option) =>
                        String(option.value)
                      ) ?? []
                    )
                  }
                  placeholder={t('tags.selectRoles')}
                  error={errors.roleIds?.message}
                  portalRootId
                />
              )}
            />
            <p className="text-xs text-muted-foreground -mt-2">
              {t('tags.rolesHint')}
            </p>
          </div>
        )}
      </Modal>

      <DeleteModal
        isOpen={isExpirationConfirmOpen}
        onClose={() => {
          setIsExpirationConfirmOpen(false);
          setPendingSubmitValues(null);
        }}
        onConfirm={handleConfirmExpirationChange}
        title={t('tags.confirmExpirationTitle')}
        description={t('tags.confirmExpirationDescription')}
        confirmButtonText={t('tags.confirm')}
        cancelButtonText={t('tags.cancel')}
        confirmButtonVariant="filled"
        iconName="info"
        iconContainerClassName="bg-amber-50 dark:bg-amber-900/30"
        iconClassName="icon-wrapper w-6 h-6 text-amber-600"
        parentClassName="z-[60]"
        isLoading={isSaving}
      />

      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setTagToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title={t('tags.deleteTitle')}
        description={
          tagToDelete
            ? t('tags.deleteDescription', { label: tagToDelete.label })
            : t('tags.deleteDescriptionGeneric')
        }
        isLoading={isDeleting}
      />
    </div>
  );
};

export default TagsTab;
