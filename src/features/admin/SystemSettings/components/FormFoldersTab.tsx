import { useEffect, useMemo, useState } from 'react';

import { useGetRoles } from '@api/roles';
import { USER_ROLE } from '@api/types/user.dto';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import FolderTreeView, {
  type FolderTreeItem
} from '@lib/Common/FolderTreeView';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select, { SelectOption } from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';

import { formatDateISO } from '@/helper/dateUtils';
import { formatRoleDisplayName } from '@/helper/roleDisplayName';

import {
  useCreateFormFolder,
  useDeleteFormFolder,
  useFormFolderList,
  useUpdateFormFolder
} from '../../FormBuilder/api/form-folder-hooks';
import { useFormTemplateList } from '../../FormBuilder/api/hooks';

import type { FormFolderDTO } from '../../FormBuilder/api/form-folder-types';
import type {
  FormTemplateDTO,
  FormTemplateStatus
} from '../../FormBuilder/api/types';
import type { RoleDto } from '@api/repositories/roles';

const STATUS_BADGE_CLASS: Record<FormTemplateStatus, string> = {
  PUBLISHED: 'bg-green-100 text-green-800 dark:text-green-300',
  DRAFT: 'bg-yellow-100 text-yellow-800',
  RETIRED: 'bg-muted text-foreground'
};

type FolderDraft = { name: string; roleIds: string[] };

function buildFolderTree(
  flat: FormFolderDTO[],
  formCounts: Record<string, number>
): FolderTreeItem[] {
  const byParent = new Map<string | null, FormFolderDTO[]>();
  for (const folder of flat) {
    const key = folder.parentId;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key)!.push(folder);
  }

  const sortFolders = (items: FormFolderDTO[]) =>
    [...items].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
    );

  const toTreeItem = (folder: FormFolderDTO): FolderTreeItem => ({
    id: folder.id,
    name: folder.name,
    depth: folder.depth,
    isSystem: folder.isSystem,
    templateCount: formCounts[folder.id] ?? folder.templateCount ?? 0,
    roleCount: folder.roleIds.length,
    children: sortFolders(byParent.get(folder.id) ?? []).map(toTreeItem)
  });

  return sortFolders(byParent.get(null) ?? []).map(toTreeItem);
}

function findFolderPath(flat: FormFolderDTO[], folderId: string): string {
  const byId = new Map(flat.map((folder) => [folder.id, folder]));
  const segments: string[] = [];
  let current = byId.get(folderId);
  while (current) {
    segments.unshift(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return segments.join(' / ');
}

function getParentLabel(
  flat: FormFolderDTO[],
  parentId: string | null,
  rootLabel: string
): string {
  if (!parentId) return rootLabel;
  return flat.find((folder) => folder.id === parentId)?.name ?? '—';
}

function formatRoleCategory(role: RoleDto, t: (key: string) => string): string {
  if (role.isSystem || role.is_system)
    return t('formFolders.roleCategorySystem');
  if (!role.category) return t('formFolders.roleCategoryOther');
  return role.category.replace(/_/g, ' ');
}

function formatRoleOptionLabel(
  role: RoleDto,
  t: (key: string) => string
): string {
  return `${formatRoleDisplayName(role.name, role.slug)} (${formatRoleCategory(role, t)})`;
}

const FormFoldersTab = ({ description }: { description: string }) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const [newName, setNewName] = useState('');
  const [newParentId, setNewParentId] = useState<string>('');
  const [newRoleIds, setNewRoleIds] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, FolderDraft>>({});
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<FormFolderDTO | null>(
    null
  );

  const { data: folders = [], isLoading } = useFormFolderList();
  const { data: formTemplates = [], isLoading: isLoadingForms } =
    useFormTemplateList();
  const { data: rolesData } = useGetRoles();
  const { mutate: createFolder, isPending: isCreating } = useCreateFormFolder();
  const { mutate: updateFolder, isPending: isUpdating } = useUpdateFormFolder();
  const { mutate: deleteFolder, isPending: isDeleting } = useDeleteFormFolder();

  const roleOptions = useMemo<SelectOption[]>(() => {
    return (
      rolesData?.data
        ?.filter((role) => role.slug !== USER_ROLE.SUPERADMIN)
        .map((role) => ({
          value: role.id,
          label: formatRoleOptionLabel(role, t)
        })) ?? []
    );
  }, [rolesData?.data, t]);

  const parentOptions = useMemo<SelectOption[]>(() => {
    const rootOption: SelectOption = {
      value: '',
      label: t('formFolders.rootNoParent')
    };
    const nested = folders
      .filter((folder) => folder.depth < 3)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map((folder) => ({
        value: folder.id,
        label: `${folder.depth > 1 ? `${'— '.repeat(folder.depth - 1)}` : ''}${folder.name}`
      }));
    return [rootOption, ...nested];
  }, [folders, t]);

  const getDraft = (folder: FormFolderDTO): FolderDraft =>
    drafts[folder.id] ?? {
      name: folder.name,
      roleIds: folder.roleIds ?? []
    };

  const folderFormCounts = useMemo(() => {
    return formTemplates.reduce<Record<string, number>>((counts, template) => {
      if (!template.folderId) return counts;
      counts[template.folderId] = (counts[template.folderId] ?? 0) + 1;
      return counts;
    }, {});
  }, [formTemplates]);

  const folderTree = useMemo(
    () => buildFolderTree(folders, folderFormCounts),
    [folders, folderFormCounts]
  );

  const selectedFolder =
    folders.find((folder) => folder.id === selectedFolderId) ??
    folders[0] ??
    null;

  const selectedDraft = selectedFolder ? getDraft(selectedFolder) : null;

  const childFolders = useMemo(() => {
    if (!selectedFolder) return [];
    return folders
      .filter((folder) => folder.parentId === selectedFolder.id)
      .sort(
        (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
      );
  }, [folders, selectedFolder]);

  const selectedFolderTemplates = useMemo(
    () =>
      selectedFolder
        ? formTemplates.filter(
            (template) => template.folderId === selectedFolder.id
          )
        : [],
    [formTemplates, selectedFolder]
  );

  const formatDate = (dateStr: string) => formatDateISO(dateStr);

  useEffect(() => {
    if (!folders.length) {
      setSelectedFolderId(null);
      return;
    }
    if (
      !selectedFolderId ||
      !folders.some((folder) => folder.id === selectedFolderId)
    ) {
      setSelectedFolderId(folders[0].id);
    }
  }, [folders, selectedFolderId]);

  useEffect(() => {
    if (!newParentId) return;
    const parent = folders.find((folder) => folder.id === newParentId);
    if (parent) {
      setNewRoleIds(parent.roleIds ?? []);
    }
  }, [newParentId, folders]);

  const handleAdd = () => {
    const name = newName.trim();
    if (!name) {
      toast.error(t('formFolders.errors.folderNameRequired'));
      return;
    }
    if (newRoleIds.length === 0) {
      toast.error(t('formFolders.errors.selectAtLeastOneRole'));
      return;
    }
    createFolder(
      {
        name,
        parentId: newParentId || undefined,
        roleIds: newRoleIds
      },
      {
        onSuccess: (response) => {
          const created = response.data as FormFolderDTO;
          setNewName('');
          setNewParentId('');
          setNewRoleIds([]);
          if (created?.id) setSelectedFolderId(created.id);
          toast.success(t('formFolders.toast.folderAdded', { name }));
        },
        onError: (err) => {
          toast.error(
            isAxiosError<{ message?: string }>(err)
              ? err.response?.data?.message || t('formFolders.errors.addFailed')
              : t('formFolders.errors.addFailed')
          );
        }
      }
    );
  };

  const handleSave = (folder: FormFolderDTO) => {
    const draft = getDraft(folder);
    const name = draft.name.trim();
    if (!name) {
      toast.error(t('formFolders.errors.folderNameRequired'));
      return;
    }
    if (draft.roleIds.length === 0) {
      toast.error(t('formFolders.errors.selectAtLeastOneRole'));
      return;
    }
    updateFolder(
      {
        id: folder.id,
        data: { name, roleIds: draft.roleIds }
      },
      {
        onSuccess: () =>
          toast.success(t('formFolders.toast.folderUpdated', { name })),
        onError: (err) => {
          toast.error(
            isAxiosError<{ message?: string }>(err)
              ? err.response?.data?.message ||
                  t('formFolders.errors.updateFailed')
              : t('formFolders.errors.updateFailed')
          );
        }
      }
    );
  };

  const handleConfirmDelete = () => {
    if (!folderToDelete) return;
    deleteFolder(folderToDelete.id, {
      onSuccess: () => {
        toast.success(
          t('formFolders.toast.folderRemoved', { name: folderToDelete.name })
        );
        setFolderToDelete(null);
        setSelectedFolderId(null);
      },
      onError: (err) => {
        toast.error(
          isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message ||
                t('formFolders.errors.removeFailed')
            : t('formFolders.errors.removeFailed')
        );
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm leading-5">{description}</p>
      <p className="text-xs text-muted-foreground">
        {t('formFolders.roleAccessHint')}
      </p>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">
          {t('formFolders.loading')}
        </p>
      ) : (
        <div className="grid grid-cols-1 overflow-hidden rounded-14px border border-border lg:grid-cols-[280px_1fr]">
          <div className="border-b border-border bg-muted/20 lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-0.3px text-muted-foreground">
                  {t('formFolders.folders')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('formFolders.total', { count: folders.length })}
                </p>
              </div>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2">
              {folderTree.length ? (
                <FolderTreeView
                  folders={folderTree}
                  selectedId={selectedFolderId}
                  onSelect={setSelectedFolderId}
                  showStats
                />
              ) : (
                <div className="px-3 py-8 text-center text-sm text-muted-foreground">
                  {t('formFolders.noFoldersYet')}
                </div>
              )}
            </div>

            {perm.canCreate && (
              <div className="border-t border-border p-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  {t('formFolders.newFolder')}
                </p>
                <div className="flex flex-col gap-2">
                  <InputField
                    type="text"
                    name="newFormFolder"
                    placeholder={t('formFolders.folderNamePlaceholder')}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                  <Select
                    placeholder={t('formFolders.parentFolderPlaceholder')}
                    options={parentOptions}
                    value={
                      parentOptions.find(
                        (option) => String(option.value) === newParentId
                      ) ?? parentOptions[0]
                    }
                    onChange={(option) =>
                      setNewParentId(
                        String((option as SelectOption | null)?.value ?? '')
                      )
                    }
                    portalRootId
                  />
                  <Select
                    isMulti
                    isClearable
                    options={roleOptions}
                    value={roleOptions.filter((option) =>
                      newRoleIds.includes(String(option.value))
                    )}
                    onChange={(value) =>
                      setNewRoleIds(
                        (value as SelectOption[] | null)?.map((option) =>
                          String(option.value)
                        ) ?? []
                      )
                    }
                    placeholder={t('formFolders.visibleToRoles')}
                    portalRootId
                  />
                  <Button
                    type="button"
                    variant="filled"
                    title={t('formFolders.addFolder')}
                    icon={
                      <Icon
                        name="plus"
                        className="icon-wrapper h-4 w-4 text-white"
                      />
                    }
                    isIconFirst
                    onClick={handleAdd}
                    isDisabled={isCreating}
                    className="w-full rounded-10px! gap-1.5!"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="bg-card p-4">
            {selectedFolder && selectedDraft ? (
              <div className="flex h-full flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon name="doc" className="icon-wrapper h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-foreground">
                          {selectedDraft.name ||
                            t('formFolders.untitledFolder')}
                        </h3>
                        {selectedFolder.isSystem && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                            {t('formFolders.system')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t('formFolders.formsInFolder', {
                          count: selectedFolderTemplates.length
                        })}
                      </p>
                    </div>
                  </div>
                  {!selectedFolder.isSystem && perm.canDelete && (
                    <Button
                      variant="none"
                      onClick={() => setFolderToDelete(selectedFolder)}
                      className="p-2! rounded-md! text-red-500 hover:bg-red-50 dark:hover:bg-red-900/40"
                      tooltip={t('formFolders.removeFolderTooltip', {
                        name: selectedFolder.name
                      })}
                    >
                      <Icon
                        name="close"
                        className="icon-wrapper h-4 w-4 text-red-400 hover:text-red-600 dark:text-red-400"
                      />
                    </Button>
                  )}
                </div>

                <div className="rounded-lg bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
                  {findFolderPath(folders, selectedFolder.id)}
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_2fr]">
                  <InputField
                    type="text"
                    label={t('formFolders.folderNameLabel')}
                    name={`folder-${selectedFolder.id}`}
                    value={selectedDraft.name}
                    onChange={(e) =>
                      setDrafts((current) => ({
                        ...current,
                        [selectedFolder.id]: {
                          ...selectedDraft,
                          name: e.target.value
                        }
                      }))
                    }
                    isDisabled={!perm.canEdit || selectedFolder.isSystem}
                  />
                  <Select
                    label={t('formFolders.visibleToRolesLabel')}
                    isMulti
                    isClearable
                    options={roleOptions}
                    value={roleOptions.filter((option) =>
                      selectedDraft.roleIds.includes(String(option.value))
                    )}
                    onChange={(value) =>
                      setDrafts((current) => ({
                        ...current,
                        [selectedFolder.id]: {
                          ...selectedDraft,
                          roleIds:
                            (value as SelectOption[] | null)?.map((option) =>
                              String(option.value)
                            ) ?? []
                        }
                      }))
                    }
                    isDisabled={!perm.canEdit}
                    placeholder={t('formFolders.selectRolesPlaceholder')}
                    portalRootId
                  />
                </div>

                <div>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">
                    {t('formFolders.parentFolder')}
                  </p>
                  <p className="text-sm text-foreground">
                    {getParentLabel(
                      folders,
                      selectedFolder.parentId,
                      t('shared.root')
                    )}
                  </p>
                </div>

                <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                  {t('formFolders.visibilityHint')}
                </div>

                {childFolders.length > 0 && (
                  <div className="rounded-lg border border-border">
                    <div className="border-b border-border px-3 py-2">
                      <p className="text-sm font-medium text-foreground">
                        {t('formFolders.childFolders')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t('formFolders.childFoldersHint')}
                      </p>
                    </div>
                    <div className="divide-y divide-border">
                      {childFolders.map((child) => (
                        <div
                          key={child.id}
                          className="flex items-center justify-between px-3 py-2.5"
                        >
                          <span className="text-sm text-foreground">
                            {child.name}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {t('formFolders.formCount', {
                              count: folderFormCounts[child.id] ?? 0
                            })}{' '}
                            ·{' '}
                            {t('formFolders.roleCount', {
                              count: child.roleIds.length
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-lg border border-border">
                  <div className="flex items-center justify-between border-b border-border px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {t('formFolders.formsInThisFolder')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t('formFolders.formsVisibilityHint')}
                      </p>
                    </div>
                    <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                      {selectedFolderTemplates.length}
                    </span>
                  </div>

                  {isLoadingForms ? (
                    <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                      {t('formFolders.loadingForms')}
                    </div>
                  ) : selectedFolderTemplates.length === 0 ? (
                    <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                      {t('formFolders.noFormsInFolder')}
                    </div>
                  ) : (
                    <div className="max-h-[260px] divide-y divide-border overflow-y-auto">
                      {selectedFolderTemplates.map(
                        (template: FormTemplateDTO) => (
                          <div
                            key={template.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-3 py-3"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {template.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {t('formFolders.updated', {
                                  date: formatDate(template.updatedAt)
                                })}
                                {template.currentVersion > 0
                                  ? ` · ${t('formFolders.version', { version: template.currentVersion })}`
                                  : ` · ${t('formFolders.draft')}`}
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2 py-1 text-xs ${
                                STATUS_BADGE_CLASS[template.status] ?? ''
                              }`}
                            >
                              {template.status === 'PUBLISHED'
                                ? t('formFolders.statusPublished')
                                : template.status === 'DRAFT'
                                  ? t('formFolders.statusDraft')
                                  : t('formFolders.statusRetired')}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>

                {perm.canEdit && (
                  <div className="mt-auto flex justify-end">
                    <Button
                      type="button"
                      variant="filled"
                      title={t('formFolders.saveChanges')}
                      onClick={() => handleSave(selectedFolder)}
                      isDisabled={isUpdating}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
                <Icon
                  name="doc"
                  className="icon-wrapper mb-3 h-8 w-8 text-muted-foreground"
                />
                <p className="text-sm font-medium text-foreground">
                  {t('formFolders.selectFolder')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('formFolders.selectFolderHint')}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <DeleteModal
        isOpen={!!folderToDelete}
        onClose={() => setFolderToDelete(null)}
        onConfirm={handleConfirmDelete}
        title={t('formFolders.deleteTitle')}
        description={
          folderToDelete
            ? t('formFolders.deleteDescription', { name: folderToDelete.name })
            : undefined
        }
        isLoading={isDeleting}
        confirmButtonText={t('formFolders.deleteConfirm')}
      />
    </div>
  );
};

export default FormFoldersTab;
