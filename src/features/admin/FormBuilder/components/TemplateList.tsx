import { useCallback, useEffect, useMemo, useState } from 'react';

import { useGetRoles } from '@api/roles';
import usePermission from '@hooks/usePermission';
import { BackendPagination } from '@lib/Common/BackendPagination';
import Breadcrumb from '@lib/Common/Breadcrumb';
import Button from '@lib/Common/Button';
import { CheckboxField } from '@lib/Common/CheckBox';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import Select, { type SelectOption } from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { formatDateISO } from '@/helper/dateUtils';
import { formatRoleDisplayName } from '@/helper/roleDisplayName';

import {
  usePaginatedFormTemplateList,
  usePublishFormTemplate,
  useRetireFormTemplate
} from '../api/hooks';
import { getTemplateAudienceLabel } from '../utils/templateAudienceLabel';

import BulkActionBar from './BulkActionBar';
import FolderCard from './FolderCard';
import FolderPickerModal from './FolderPickerModal';
import {
  useBulkMoveTemplates,
  useFormFolderTree,
  useMoveTemplate
} from './form-folder-hooks';

import type { FormFolderDTO } from '../api/form-folder-types';
import type {
  FormField,
  FormTemplateDTO,
  FormTemplateStatus,
  ListFormTemplatesFilters
} from '../api/types';
import type { RoleDto } from '@api/repositories/roles';
import type { FolderTreeItem } from '@lib/Common/FolderTreeView';

const STATUS_BADGE_CLASS: Record<FormTemplateStatus, string> = {
  PUBLISHED: 'bg-green-100 text-green-800 dark:text-green-300',
  DRAFT: 'bg-yellow-100 text-yellow-800',
  RETIRED: 'bg-muted text-foreground'
};

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;

type FolderPathSegment = { id: string; name: string };

type FlatFolder = FolderPathSegment & { parentId: string | null };

function flattenFolderTree(
  nodes: FormFolderDTO[],
  acc: FlatFolder[] = []
): FlatFolder[] {
  for (const node of nodes) {
    acc.push({
      id: node.id,
      name: node.name,
      parentId: node.parentId
    });
    if (node.children?.length) {
      flattenFolderTree(node.children, acc);
    }
  }
  return acc;
}

function findFolderPathById(
  tree: FormFolderDTO[],
  folderId: string
): FolderPathSegment[] {
  const byId = new Map(
    flattenFolderTree(tree).map((folder) => [folder.id, folder])
  );
  const path: FolderPathSegment[] = [];
  let current = byId.get(folderId);
  while (current) {
    path.unshift({ id: current.id, name: current.name });
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}

function findFolderNode(
  tree: FormFolderDTO[],
  folderId: string
): FormFolderDTO | null {
  for (const node of tree) {
    if (node.id === folderId) return node;
    if (node.children?.length) {
      const found = findFolderNode(node.children, folderId);
      if (found) return found;
    }
  }
  return null;
}

function formFoldersToTreeItems(folders: FormFolderDTO[]): FolderTreeItem[] {
  return folders.map((folder) => ({
    id: folder.id,
    name: folder.name,
    depth: folder.depth,
    isSystem: folder.isSystem,
    templateCount: folder.templateCount,
    children: folder.children?.length
      ? formFoldersToTreeItems(folder.children)
      : undefined
  }));
}

function getChoiceOptionMin(field: FormField) {
  switch (field.type) {
    case 'checkbox':
    case 'select':
      return 1;
    case 'radio':
      return 2;
    default:
      return 0;
  }
}

function getOptionCount(field: FormField) {
  return (field.options ?? []).filter((option) => {
    const label = typeof option === 'string' ? option : option?.label;
    return (label ?? '').trim() !== '';
  }).length;
}

function hasDuplicateChoiceOptions(field: FormField) {
  if (
    field.type !== 'radio' &&
    field.type !== 'checkbox' &&
    field.type !== 'select'
  )
    return false;

  const normalizedOptions = (field.options ?? [])
    .map((option) => (typeof option === 'string' ? option : option?.label))
    .map((label) =>
      typeof label === 'string' ? label.trim().toLowerCase() : ''
    )
    .filter(Boolean);

  return new Set(normalizedOptions).size !== normalizedOptions.length;
}

function isInputField(field: FormField) {
  return field.type !== 'section_header' && field.type !== 'instructions';
}

function getPublishValidationMessage(template: FormTemplateDTO) {
  const fields = template.draftSchema?.fields ?? [];

  if (!fields.some(isInputField)) {
    return 'Add at least one input field before publishing.';
  }

  for (const field of fields) {
    if (!(field.label ?? '').trim()) {
      return 'All fields must have a label before publishing.';
    }

    const min = getChoiceOptionMin(field);
    if (min > 0 && getOptionCount(field) < min) {
      return `${field.label} must have at least ${min} option${
        min === 1 ? '' : 's'
      } before publishing.`;
    }

    if (hasDuplicateChoiceOptions(field)) {
      return `${field.label} options must be unique before publishing.`;
    }

    if (
      (field.type === 'text' || field.type === 'textarea') &&
      field.validations?.minLength !== undefined &&
      field.validations?.maxLength !== undefined &&
      field.validations.minLength > field.validations.maxLength
    ) {
      return `${field.label}: Min Length cannot be greater than Max Length.`;
    }

    if (
      field.type === 'number' &&
      field.validations?.min !== undefined &&
      field.validations?.max !== undefined &&
      field.validations.min > field.validations.max
    ) {
      return `${field.label}: Min Value cannot be greater than Max Value.`;
    }

    if (
      field.type === 'date' &&
      field.validations?.minDate &&
      field.validations?.maxDate &&
      field.validations.minDate > field.validations.maxDate
    ) {
      return `${field.label}: Min Date cannot be after Max Date.`;
    }

    if (
      field.type === 'time' &&
      field.validations?.minTime &&
      field.validations?.maxTime &&
      field.validations.minTime > field.validations.maxTime
    ) {
      return `${field.label}: Min Time cannot be after Max Time.`;
    }

    if (
      field.type === 'time' &&
      field.validations?.timeStep !== undefined &&
      field.validations.timeStep <= 0
    ) {
      return `${field.label}: Time Step must be greater than 0.`;
    }

    if (field.type === 'file_upload') {
      if (!field.validations?.accept) {
        return `${field.label}: At least one accepted file type is required.`;
      }
      if (
        field.validations?.maxFileSizeMb !== undefined &&
        field.validations.maxFileSizeMb <= 0
      ) {
        return `${field.label}: Max Size must be greater than 0.`;
      }
      if (
        field.validations?.maxFiles !== undefined &&
        field.validations.maxFiles <= 0
      ) {
        return `${field.label}: Max Files must be greater than 0.`;
      }
    }
  }

  return null;
}

interface TemplateListProps {
  onCreateTemplate: (folderId?: string) => void;
  onViewTemplate: (template: FormTemplateDTO) => void;
  onEditTemplate: (template: FormTemplateDTO) => void;
  onViewVersions: (template: FormTemplateDTO) => void;
  onViewSubmissions: (template: FormTemplateDTO) => void;
}

const TemplateList = ({
  onCreateTemplate,
  onViewTemplate,
  onEditTemplate,
  onViewVersions,
  onViewSubmissions
}: TemplateListProps) => {
  const { t } = useTranslation('formBuilder');
  const [searchParams, setSearchParams] = useSearchParams();
  const folderId = searchParams.get('folderId') ?? '';
  const page = Math.max(
    DEFAULT_PAGE,
    Number(searchParams.get('page')) || DEFAULT_PAGE
  );
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Number(searchParams.get('limit')) || DEFAULT_PAGE_SIZE
  );
  const searchQuery = searchParams.get('search') ?? '';
  const userRoleFilter = searchParams.get('userRole') ?? '';
  const statusFilter = searchParams.get('status') ?? '';
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<Set<string>>(
    new Set()
  );
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [moveTargetIds, setMoveTargetIds] = useState<string[]>([]);
  const [moveTargetName, setMoveTargetName] = useState('');

  const [publishTarget, setPublishTarget] = useState<FormTemplateDTO | null>(
    null
  );
  const [publishNotes, setPublishNotes] = useState('');
  const [retireTarget, setRetireTarget] = useState<FormTemplateDTO | null>(
    null
  );

  const perm = usePermission('WORKFLOWS');
  const { data: rolesData } = useGetRoles();
  const { data: folderTree = [], isLoading: isLoadingFolders } =
    useFormFolderTree();

  const isInsideFolder = !!folderId;
  const currentFolder = isInsideFolder
    ? findFolderNode(folderTree, folderId)
    : null;

  const updateListParams = useCallback(
    (
      patch: Record<string, string | number | null | undefined>,
      options: { resetPage?: boolean } = {}
    ) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(patch).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      });
      if (options.resetPage) {
        next.set('page', String(DEFAULT_PAGE));
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  useEffect(() => {
    if (!folderId || isLoadingFolders) return;
    if (!currentFolder) {
      toast.error(t('toast.folderNotFound'));
      setSearchParams({});
    }
  }, [folderId, isLoadingFolders, currentFolder, setSearchParams, t]);

  const filters: ListFormTemplatesFilters = useMemo(() => {
    const next: ListFormTemplatesFilters = {
      page,
      limit: pageSize
    };
    if (searchQuery.trim()) {
      next.search = searchQuery.trim();
    }
    if (userRoleFilter) {
      next.userRole = userRoleFilter;
    }
    if (statusFilter) {
      next.status = statusFilter as FormTemplateStatus;
    }
    if (folderId) {
      next.folderId = folderId;
    }
    return next;
  }, [folderId, page, pageSize, searchQuery, statusFilter, userRoleFilter]);

  const { data: paginatedTemplates, isLoading } = usePaginatedFormTemplateList(
    filters,
    {
      enabled: isInsideFolder
    }
  );
  const templates = paginatedTemplates?.data ?? [];
  const totalTemplates = paginatedTemplates?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalTemplates / pageSize));
  const { mutateAsync: publishTemplate, isPending: isPublishing } =
    usePublishFormTemplate();
  const { mutateAsync: retireTemplate, isPending: isRetiring } =
    useRetireFormTemplate();
  const { mutateAsync: moveTemplate, isPending: isMovingSingle } =
    useMoveTemplate();
  const { mutateAsync: bulkMoveTemplates, isPending: isMovingBulk } =
    useBulkMoveTemplates();

  useEffect(() => {
    setSelectedTemplateIds(new Set());
  }, [folderId, page, pageSize, searchQuery, statusFilter, userRoleFilter]);

  useEffect(() => {
    if (isLoading || !isInsideFolder) return;
    if (page > totalPages) {
      updateListParams({ page: totalPages });
    }
  }, [isInsideFolder, isLoading, page, totalPages, updateListParams]);

  const roleOptions = useMemo(
    () =>
      (rolesData?.data ?? []).map((role: RoleDto) => ({
        label: formatRoleDisplayName(role.name, role.slug),
        value: role.id
      })),
    [rolesData]
  );

  const roleNameById = useMemo(() => {
    return new Map(roleOptions.map((role) => [role.value, role.label]));
  }, [roleOptions]);

  const roleFilterOptions = useMemo<SelectOption[]>(
    () => [
      { label: t('allRoles'), value: '' },
      { label: t('adminOnly'), value: 'ADMIN_ONLY' },
      ...roleOptions
    ],
    [roleOptions, t]
  );

  const statusFilterOptions = useMemo<SelectOption[]>(
    () => [
      { label: t('allStatuses'), value: '' },
      { label: t('statusDraft'), value: 'DRAFT' },
      { label: t('statusPublished'), value: 'PUBLISHED' },
      { label: t('statusRetired'), value: 'RETIRED' }
    ],
    [t]
  );

  const folderPickerTree = useMemo(
    () => formFoldersToTreeItems(folderTree),
    [folderTree]
  );

  const topLevelFolders = useMemo(
    () => folderTree.filter((folder) => folder.parentId === null),
    [folderTree]
  );

  const subfolders = useMemo(() => {
    if (!isInsideFolder || !currentFolder) return [];
    return currentFolder.children ?? [];
  }, [isInsideFolder, currentFolder]);

  const breadcrumbSegments = useMemo(() => {
    const segments: { label: string; onClick?: () => void }[] = [
      {
        label: t('allFolders'),
        onClick: () => setSearchParams({})
      }
    ];
    if (folderId && currentFolder) {
      const path = findFolderPathById(folderTree, folderId);
      path.forEach((segment, index) => {
        const isLast = index === path.length - 1;
        segments.push({
          label: segment.name,
          onClick: isLast
            ? undefined
            : () =>
                updateListParams({ folderId: segment.id }, { resetPage: true })
        });
      });
    }
    return segments;
  }, [
    folderId,
    currentFolder,
    folderTree,
    setSearchParams,
    updateListParams,
    t
  ]);

  const allFilteredSelected =
    templates.length > 0 &&
    templates.every((template) => selectedTemplateIds.has(template.id));

  const clearSelection = () => setSelectedTemplateIds(new Set());

  const toggleTemplateSelection = (templateId: string, checked: boolean) => {
    setSelectedTemplateIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(templateId);
      } else {
        next.delete(templateId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      clearSelection();
      return;
    }
    setSelectedTemplateIds(new Set(templates.map((template) => template.id)));
  };

  const openMoveModal = (templateIds: string[], label: string) => {
    setMoveTargetIds(templateIds);
    setMoveTargetName(label);
    setMoveModalOpen(true);
  };

  const handleMoveConfirm = async (targetFolderId: string) => {
    try {
      if (moveTargetIds.length === 1) {
        await moveTemplate({
          templateId: moveTargetIds[0],
          data: { folderId: targetFolderId }
        });
        toast.success(t('toast.moved'));
      } else {
        await bulkMoveTemplates({
          templateIds: moveTargetIds,
          folderId: targetFolderId
        });
        toast.success(t('toast.bulkMoved', { count: moveTargetIds.length }));
      }
      setMoveModalOpen(false);
      setMoveTargetIds([]);
      setMoveTargetName('');
      clearSelection();
    } catch {
      /* wrapper handles error toast */
    }
  };

  const handlePublish = async () => {
    if (!publishTarget) return;
    const validationMessage = getPublishValidationMessage(publishTarget);
    if (validationMessage) {
      toast.error(validationMessage);
      return;
    }

    try {
      await publishTemplate({
        id: publishTarget.id,
        notes: publishNotes || undefined
      });
      toast.success(t('toast.published'));
      setPublishTarget(null);
      setPublishNotes('');
    } catch {
      /* wrapper handles error toast */
    }
  };

  const handleRetire = async () => {
    if (!retireTarget) return;
    try {
      await retireTemplate(retireTarget.id);
      toast.success(t('toast.retired'));
      setRetireTarget(null);
    } catch {
      /* wrapper handles error toast */
    }
  };

  const formatDate = (dateStr: string) => formatDateISO(dateStr);

  const getCreatedByName = (t: FormTemplateDTO) => {
    if (t.createdBy) return `${t.createdBy.firstName} ${t.createdBy.lastName}`;
    return '—';
  };

  const getAudienceLabel = (t: FormTemplateDTO) =>
    getTemplateAudienceLabel(t, roleNameById);

  const navigateToFolder = (id: string) => {
    updateListParams({ folderId: id }, { resetPage: true });
    clearSelection();
  };

  const renderFolderGrid = (folders: FormFolderDTO[], label?: string) => {
    if (folders.length === 0) return null;

    return (
      <div className="mb-6">
        {label && (
          <p className="text-xs uppercase text-muted-foreground font-semibold tracking-wider mb-3">
            {label}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {folders.map((folder) => (
            <FolderCard
              key={folder.id}
              name={folder.name}
              templateCount={folder.templateCount ?? 0}
              subfolderCount={folder.childCount ?? folder.children?.length ?? 0}
              isSystem={folder.isSystem}
              onClick={() => navigateToFolder(folder.id)}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl text-foreground mb-2">{t('title')}</h2>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>

        {perm.canEdit && (
          <BulkActionBar
            selectedCount={selectedTemplateIds.size}
            onMoveClick={() =>
              openMoveModal(
                Array.from(selectedTemplateIds),
                `${selectedTemplateIds.size} templates`
              )
            }
            onCancel={clearSelection}
          />
        )}
      </div>

      {isInsideFolder && currentFolder && (
        <div className="mb-3">
          <Breadcrumb segments={breadcrumbSegments} />
        </div>
      )}

      {/* Actions Bar */}
      <div className="bg-card border border-border rounded-lg p-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Icon
                name="search"
                className="icon-wrapper absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground z-10"
              />
              <input
                type="text"
                placeholder={t('searchTemplates')}
                value={searchQuery}
                onChange={(e) =>
                  updateListParams(
                    { search: e.target.value },
                    { resetPage: true }
                  )
                }
                className="w-full pl-10 pr-4 py-2 border border-border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="w-44">
            <Select
              options={roleFilterOptions}
              value={
                roleFilterOptions.find(
                  (option) => option.value === userRoleFilter
                ) ?? null
              }
              onChange={(option) =>
                updateListParams(
                  {
                    userRole: String(
                      (option as SelectOption | null)?.value ?? ''
                    )
                  },
                  { resetPage: true }
                )
              }
              placeholder={t('allRoles')}
              parentClassName="!gap-0"
              portalRootId
            />
          </div>

          <div className="w-44">
            <Select
              options={statusFilterOptions}
              value={
                statusFilterOptions.find(
                  (option) => option.value === statusFilter
                ) ?? null
              }
              onChange={(option) =>
                updateListParams(
                  {
                    status: String((option as SelectOption | null)?.value ?? '')
                  },
                  { resetPage: true }
                )
              }
              placeholder={t('allStatuses')}
              parentClassName="!gap-0"
              portalRootId
            />
          </div>

          {perm.canCreate && (
            <Button
              onClick={() =>
                onCreateTemplate(isInsideFolder ? folderId : undefined)
              }
              variant="filled"
              className="ml-auto px-4! py-2!"
              icon={<Icon name="plus" className="icon-wrapper w-4 h-4" />}
              title={t('newTemplate')}
              isIconFirst
            />
          )}

          <Button
            variant="outline"
            className="px-4! py-2! border-border! text-foreground! hover:bg-muted"
            title={t('importTemplate')}
          />
        </div>
      </div>

      {/* Root: top-level folders */}
      {!isInsideFolder && (
        <>
          {isLoadingFolders ? (
            <div className="bg-card border border-border rounded-lg p-12 text-center text-sm text-muted-foreground">
              {t('loadingFolders')}
            </div>
          ) : topLevelFolders.length === 0 ? (
            <div className="bg-card border border-border rounded-lg p-12 text-center">
              <div className="text-muted-foreground text-sm mb-2">
                {t('noFolders')}
              </div>
              <p className="text-xs text-muted-foreground">
                {t('noFoldersHint')}
              </p>
            </div>
          ) : (
            renderFolderGrid(topLevelFolders)
          )}
        </>
      )}

      {/* Inside folder: subfolders + templates */}
      {isInsideFolder && currentFolder && (
        <>
          {renderFolderGrid(
            subfolders,
            subfolders.length > 0
              ? t('foldersCount', { count: subfolders.length })
              : undefined
          )}

          <div className="bg-card border border-border rounded-lg overflow-hidden">
            {isLoading ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                {t('loadingTemplates')}
              </div>
            ) : templates.length === 0 ? (
              <div className="p-12 text-center">
                <div className="text-muted-foreground text-sm mb-2">
                  {t('noTemplates')}
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  {t('noTemplatesHint')}
                </p>
                {perm.canCreate && (
                  <Button
                    onClick={() => onCreateTemplate(folderId)}
                    variant="filled"
                    className="px-4! py-2!"
                    icon={<Icon name="plus" className="icon-wrapper w-4 h-4" />}
                    title={t('createTemplate')}
                    isIconFirst
                  />
                )}
              </div>
            ) : (
              <div className="h-[calc(100dvh-420px)] min-h-[260px] max-h-[420px] overflow-auto pb-2 [scrollbar-gutter:stable]">
                <table className="w-full min-w-[1180px]">
                  <thead className="sticky top-0 z-10 bg-muted border-b border-border">
                    <tr>
                      {perm.canEdit && (
                        <th className="w-10 px-4 py-3">
                          <CheckboxField
                            id="select-all-templates"
                            isChecked={allFilteredSelected}
                            onChange={() => toggleSelectAll()}
                          />
                        </th>
                      )}
                      <th className="text-left px-4 py-3 text-sm text-muted-foreground">
                        {t('columns.templateName')}
                      </th>
                      <th className="text-left px-4 py-3 text-sm text-muted-foreground">
                        {t('columns.type')}
                      </th>
                      <th className="text-left px-4 py-3 text-sm text-muted-foreground">
                        {t('columns.targetAudience')}
                      </th>
                      <th className="text-left px-4 py-3 text-sm text-muted-foreground">
                        {t('columns.currentVersion')}
                      </th>
                      <th className="text-left px-4 py-3 text-sm text-muted-foreground">
                        {t('columns.status')}
                      </th>
                      <th className="text-left px-4 py-3 text-sm text-muted-foreground">
                        {t('columns.lastUpdated')}
                      </th>
                      <th className="text-left px-4 py-3 text-sm text-muted-foreground">
                        {t('columns.updatedBy')}
                      </th>
                      <th className="text-left px-4 py-3 text-sm text-muted-foreground min-w-[280px]">
                        {t('columns.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {templates.map((template) => (
                      <tr
                        key={template.id}
                        className="hover:bg-muted/20 transition-colors"
                      >
                        {perm.canEdit && (
                          <td className="px-4 py-3">
                            <CheckboxField
                              id={`select-template-${template.id}`}
                              isChecked={selectedTemplateIds.has(template.id)}
                              onChange={(e) =>
                                toggleTemplateSelection(
                                  template.id,
                                  e.target.checked
                                )
                              }
                            />
                          </td>
                        )}
                        <td className="px-4 py-3 text-sm text-foreground">
                          {template.name}
                        </td>
                        <td className="px-4 py-3 text-sm text-foreground">
                          {template.templateType === 'CARE_PLAN'
                            ? t('templateType.carePlan')
                            : template.templateType === 'EMERGENCY_PLAN'
                              ? t('templateType.emergencyPlan')
                              : t('templateType.genericForm')}
                        </td>
                        <td className="px-4 py-3 text-sm text-foreground">
                          {getAudienceLabel(template)}
                        </td>
                        <td className="px-4 py-3 text-sm text-foreground">
                          {template.currentVersion > 0
                            ? `${template.currentVersion}.0`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span
                            className={`px-2 py-1 rounded-full text-xs ${STATUS_BADGE_CLASS[template.status] ?? ''}`}
                          >
                            {template.status === 'PUBLISHED'
                              ? t('statusPublished')
                              : template.status === 'DRAFT'
                                ? t('statusDraft')
                                : t('statusRetired')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-foreground">
                          {formatDate(template.updatedAt)}
                        </td>
                        <td className="px-4 py-3 text-sm text-foreground">
                          {getCreatedByName(template)}
                        </td>
                        <td className="px-4 py-3 min-w-[280px]">
                          <div className="flex flex-nowrap items-center gap-1 whitespace-nowrap">
                            <Button
                              onClick={() => onViewTemplate(template)}
                              variant="none"
                              className="gap-1! px-2! py-1! hover:bg-muted rounded text-xs! text-muted-foreground hover:text-foreground"
                              tooltip={t('actions.view')}
                              icon={
                                <Icon
                                  name="passwordvisible"
                                  className="icon-wrapper w-3.5 h-3.5"
                                />
                              }
                              title={t('actions.view')}
                              isIconFirst
                            />
                            {perm.canEdit && template.status === 'DRAFT' && (
                              <Button
                                onClick={() => onEditTemplate(template)}
                                variant="none"
                                className="gap-1! px-2! py-1! hover:bg-muted rounded text-xs! text-muted-foreground hover:text-foreground"
                                tooltip={t('actions.edit')}
                                icon={
                                  <Icon
                                    name="edit"
                                    className="icon-wrapper w-3.5 h-3.5"
                                  />
                                }
                                title={t('actions.edit')}
                                isIconFirst
                              />
                            )}
                            {perm.canEdit && template.status === 'DRAFT' && (
                              <Button
                                onClick={() => setPublishTarget(template)}
                                variant="none"
                                className="gap-1! px-2! py-1! hover:bg-green-50 rounded text-xs! text-green-700 hover:text-green-800"
                                tooltip={t('actions.publish')}
                                icon={
                                  <Icon
                                    name="success"
                                    className="icon-wrapper w-3.5 h-3.5"
                                  />
                                }
                                title={t('actions.publish')}
                                isIconFirst
                              />
                            )}
                            {perm.canEdit &&
                              template.status === 'PUBLISHED' && (
                                <Button
                                  onClick={() => setRetireTarget(template)}
                                  variant="none"
                                  className="gap-1! px-2! py-1! hover:bg-orange-50 rounded text-xs! text-orange-700 hover:text-orange-800"
                                  tooltip={t('actions.retire')}
                                  icon={
                                    <Icon
                                      name="invalidcross"
                                      className="icon-wrapper w-3.5 h-3.5"
                                    />
                                  }
                                  title={t('actions.retire')}
                                  isIconFirst
                                />
                              )}
                            {perm.canEdit && (
                              <Button
                                onClick={() =>
                                  openMoveModal(
                                    [template.id],
                                    template.name ?? 'Template'
                                  )
                                }
                                variant="none"
                                className="gap-1! px-2! py-1! hover:bg-muted rounded text-xs! text-muted-foreground hover:text-foreground"
                                tooltip={t('actions.moveTo')}
                                icon={
                                  <Icon
                                    name="folderopen"
                                    className="icon-wrapper w-3.5 h-3.5"
                                  />
                                }
                                title={t('actions.moveTo')}
                                isIconFirst
                              />
                            )}
                            <Button
                              onClick={() => onViewVersions(template)}
                              variant="none"
                              className="gap-1! px-2! py-1! hover:bg-muted rounded text-xs! text-muted-foreground hover:text-foreground"
                              tooltip={t('actions.versions')}
                              icon={
                                <Icon
                                  name="timer"
                                  className="icon-wrapper w-3.5 h-3.5"
                                />
                              }
                              title={t('actions.versions')}
                              isIconFirst
                            />
                            <Button
                              onClick={() => onViewSubmissions(template)}
                              variant="none"
                              className="gap-1! px-2! py-1! hover:bg-muted rounded text-xs! text-muted-foreground hover:text-foreground"
                              tooltip={t('actions.viewSubmissions')}
                              icon={
                                <Icon
                                  name="doc"
                                  className="icon-wrapper w-3.5 h-3.5"
                                />
                              }
                              title={t('actions.submissions')}
                              isIconFirst
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!isLoading && totalTemplates > 0 && (
              <div className="border-t border-border p-4">
                <BackendPagination
                  pageIndex={page}
                  pageSize={pageSize}
                  totalCount={totalTemplates}
                  onPageChange={(nextPage) =>
                    updateListParams({ page: nextPage })
                  }
                  onPageSizeChange={(nextPageSize) =>
                    updateListParams(
                      { limit: nextPageSize },
                      { resetPage: true }
                    )
                  }
                />
              </div>
            )}
          </div>
        </>
      )}

      <FolderPickerModal
        isOpen={moveModalOpen}
        onClose={() => {
          setMoveModalOpen(false);
          setMoveTargetIds([]);
          setMoveTargetName('');
        }}
        onConfirm={(targetFolderId) => void handleMoveConfirm(targetFolderId)}
        folders={folderPickerTree}
        currentFolderId={folderId || null}
        title={
          moveTargetIds.length > 1
            ? t('moveModal.moveTemplates', { count: moveTargetIds.length })
            : t('moveModal.moveToFolder')
        }
        subtitle={
          moveTargetName
            ? t('moveModal.moving', { name: moveTargetName })
            : undefined
        }
        isLoading={isMovingSingle || isMovingBulk}
      />

      {/* Publish Modal */}
      <Modal
        isOpen={!!publishTarget}
        onClose={() => {
          setPublishTarget(null);
          setPublishNotes('');
        }}
        title={t('publishModal.title')}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {t('publishModal.description')}
          </p>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              {t('publishModal.versionNotes')}{' '}
              <span className="text-muted-foreground font-normal">
                {t('publishModal.optional')}
              </span>
            </label>
            <textarea
              value={publishNotes}
              onChange={(e) => setPublishNotes(e.target.value)}
              placeholder={t('publishModal.notesPlaceholder')}
              rows={3}
              className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex gap-3 justify-end">
            <Button
              onClick={() => {
                setPublishTarget(null);
                setPublishNotes('');
              }}
              isDisabled={isPublishing}
              variant="outline"
              title={t('publishModal.cancel')}
              className="px-4! py-2! border-border! text-foreground! hover:bg-muted disabled:opacity-50"
            />
            <Button
              onClick={() => void handlePublish()}
              isDisabled={isPublishing}
              isLoading={isPublishing}
              variant="filled"
              title={
                isPublishing
                  ? t('publishModal.publishing')
                  : t('publishModal.publish')
              }
              className="px-4! py-2! disabled:opacity-50"
            />
          </div>
        </div>
      </Modal>

      {/* Retire Modal */}
      <Modal
        isOpen={!!retireTarget}
        onClose={() => setRetireTarget(null)}
        title={t('retireModal.title')}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {t('retireModal.description')}
          </p>
          <div className="flex gap-3 justify-end">
            <Button
              onClick={() => setRetireTarget(null)}
              isDisabled={isRetiring}
              variant="outline"
              className="px-4! py-2! border-border! text-foreground! hover:bg-muted disabled:opacity-50"
            >
              {t('retireModal.cancel')}
            </Button>
            <Button
              onClick={() => void handleRetire()}
              isDisabled={isRetiring}
              isLoading={isRetiring}
              variant="none"
              className="px-4! py-2! bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {t('retireModal.retire')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export default TemplateList;
