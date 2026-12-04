import { useEffect, useMemo, useRef, useState } from 'react';

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type DragOverEvent,
  type Modifier
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { getEventCoordinates } from '@dnd-kit/utilities';
import { ACTION_ITEM_KEY_NAME } from '@features/admin/ActionCenter/api/query-keys';
import {
  clearPendingCarePlanRenewal,
  getPendingCarePlanRenewal
} from '@features/admin/ActionCenter/utils/carePlanRenewalFlow';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import Select, {
  type DefaultStylesConfig,
  SelectOption
} from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import { useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useTranslation } from 'react-i18next';

import { formatDateShort, formatDateTime12Hour } from '@/helper/dateUtils';

import { useFormFolderTree } from '../api/form-folder-hooks';
import {
  useFormTemplateDetail,
  useUpdateFormTemplate,
  usePublishFormTemplate,
  useCreateNewVersionFormTemplate,
  useUpdateVersion,
  usePublishVersion,
  useCreateFormTemplate
} from '../api/hooks';
import {
  isClientAudienceTemplateType,
  isEmergencyPlanTemplateType,
  type FormField,
  type FormFieldType,
  type FormTemplateTargetAudience,
  type FormTemplateType,
  type FormTemplateSchema
} from '../api/types';
import {
  VERSION_NOTES_MAX_LENGTH,
  isRenderableField,
  normalizeVersionNotes
} from '../utils/versionUtils';

import BuilderCanvas from './components/BuilderCanvas';
import DragOverlayContent from './components/DragOverlayContent';
import FieldLibrary from './components/FieldLibrary';
import PropertiesPanel from './components/PropertiesPanel';
import UserRoleSelector, {
  RoleSelectionField
} from './components/UserRoleSelector';
import { useFormBuilder } from './hooks/useFormBuilder';

import type { FormFolderDTO } from '../api/form-folder-types';
import type { TFunction } from 'i18next';

const customCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) return pointerCollisions;
  return rectIntersection(args);
};

const snapCenterToCursor: Modifier = ({
  activatorEvent,
  draggingNodeRect,
  transform
}) => {
  if (!draggingNodeRect || !activatorEvent) return transform;
  const coords = getEventCoordinates(activatorEvent);
  if (!coords) return transform;

  const offsetX = coords.x - draggingNodeRect.left;
  const offsetY = coords.y - draggingNodeRect.top;

  return {
    ...transform,
    x: transform.x + offsetX - draggingNodeRect.width / 2,
    y: transform.y + offsetY - draggingNodeRect.height / 2
  };
};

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

function getCleanOptionLabels(field: FormField) {
  return (field.options ?? [])
    .map((option) => (typeof option === 'string' ? option : option?.label))
    .map((label) => (typeof label === 'string' ? label.trim() : ''))
    .filter(Boolean);
}

function hasDuplicateChoiceOptions(field: FormField) {
  if (
    field.type !== 'radio' &&
    field.type !== 'checkbox' &&
    field.type !== 'select'
  )
    return false;

  const normalizedOptions = getCleanOptionLabels(field).map((label) =>
    label.toLowerCase()
  );
  return new Set(normalizedOptions).size !== normalizedOptions.length;
}

function isInputField(field: FormField) {
  return field.type !== 'section_header' && field.type !== 'instructions';
}

function getPublishValidationMessage(
  schema: FormTemplateSchema,
  t: TFunction<'formBuilder'>
) {
  const fields = schema?.fields ?? [];

  if (!fields.some(isInputField)) {
    return t('editor.validation.addInputField');
  }

  for (const field of fields) {
    if (!isRenderableField(field)) {
      return t('editor.validation.unsupportedFieldType', {
        label: field.label || String(field.type ?? 'unknown'),
        type: String(field.type ?? 'unknown')
      });
    }

    if (!(field.label ?? '').trim()) {
      return t('editor.validation.allFieldsNeedLabel');
    }

    const min = getChoiceOptionMin(field);
    if (min > 0 && getCleanOptionLabels(field).length < min) {
      return t('editor.validation.fieldMinOptions', {
        label: field.label,
        count: min
      });
    }

    if (hasDuplicateChoiceOptions(field)) {
      return t('editor.validation.fieldOptionsUnique', { label: field.label });
    }

    if (
      (field.type === 'text' || field.type === 'textarea') &&
      field.validations?.minLength !== undefined &&
      field.validations?.maxLength !== undefined &&
      field.validations.minLength > field.validations.maxLength
    ) {
      return t('editor.validation.minLengthGreaterThanMax', {
        label: field.label
      });
    }

    if (
      field.type === 'number' &&
      field.validations?.min !== undefined &&
      field.validations?.max !== undefined &&
      field.validations.min > field.validations.max
    ) {
      return t('editor.validation.minValueGreaterThanMax', {
        label: field.label
      });
    }

    if (
      field.type === 'date' &&
      field.validations?.minDate &&
      field.validations?.maxDate &&
      field.validations.minDate > field.validations.maxDate
    ) {
      return t('editor.validation.minDateAfterMax', { label: field.label });
    }

    if (
      field.type === 'time' &&
      field.validations?.minTime &&
      field.validations?.maxTime &&
      field.validations.minTime > field.validations.maxTime
    ) {
      return t('editor.validation.minTimeAfterMax', { label: field.label });
    }

    if (
      field.type === 'time' &&
      field.validations?.timeStep !== undefined &&
      field.validations.timeStep <= 0
    ) {
      return t('editor.validation.timeStepInvalid', { label: field.label });
    }

    if (field.type === 'file_upload') {
      if (!field.validations?.accept) {
        return t('editor.validation.fileTypeRequired', { label: field.label });
      }
      if (
        field.validations?.maxFileSizeMb !== undefined &&
        field.validations.maxFileSizeMb <= 0
      ) {
        return t('editor.validation.maxSizeInvalid', { label: field.label });
      }
      if (
        field.validations?.maxFiles !== undefined &&
        field.validations.maxFiles <= 0
      ) {
        return t('editor.validation.maxFilesInvalid', { label: field.label });
      }
    }
  }

  return null;
}

interface BackendErrorResponse {
  message?: string;
}

function getDuplicateTemplateNameMessage(
  error: unknown,
  t: TFunction<'formBuilder'>
) {
  if (!axios.isAxiosError<BackendErrorResponse>(error)) {
    return null;
  }

  const message = error.response?.data?.message;
  const status = error.response?.status;
  if (status === 409) {
    return message || t('toast.duplicateTemplateName');
  }

  if (typeof message !== 'string') {
    return null;
  }

  const normalizedMessage = message.toLowerCase();
  return normalizedMessage.includes('template') &&
    normalizedMessage.includes('name') &&
    normalizedMessage.includes('already exists')
    ? message
    : null;
}

const EDITOR_HEADER_FIELD_SELECT_STYLES: DefaultStylesConfig<SelectOption> = {
  control: (base) => ({
    ...base,
    minHeight: '36px',
    height: '36px',
    borderRadius: '6px',
    background: 'var(--card)'
  }),
  valueContainer: (base) => ({
    ...base,
    padding: '0 8px',
    height: '34px'
  }),
  singleValue: (base) => ({
    ...base,
    fontSize: '14px',
    lineHeight: '20px'
  }),
  placeholder: (base) => ({
    ...base,
    fontSize: '14px'
  }),
  dropdownIndicator: (base) => ({
    ...base,
    paddingRight: '8px'
  })
};

function flattenFoldersForSelect(
  folders: FormFolderDTO[],
  depth = 0
): SelectOption[] {
  const options: SelectOption[] = [];
  for (const folder of folders) {
    options.push({
      value: folder.id,
      label: `${depth > 0 ? `${'— '.repeat(depth)}` : ''}${folder.name}`
    });
    if (folder.children?.length) {
      options.push(...flattenFoldersForSelect(folder.children, depth + 1));
    }
  }
  return options;
}

interface EditorPageProps {
  templateId: string;
  initialFolderId?: string;
  onBack: () => void;
  onPreview: (templateId?: string) => void;
  onVersions: (templateId?: string) => void;
  onTemplateCreated?: (templateId: string) => void;
}

const EditorPage = ({
  templateId,
  initialFolderId,
  onBack,
  onPreview,
  onVersions,
  onTemplateCreated
}: EditorPageProps) => {
  const { t } = useTranslation('formBuilder');
  const { t: tCommon } = useTranslation('common');
  const { isMobileLayout } = useResponsiveLayout();
  const queryClient = useQueryClient();
  const isNewTemplate = templateId === 'new';
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(
    isNewTemplate && !isMobileLayout
  );
  const [createdTemplateId, setCreatedTemplateId] = useState<string | null>(
    null
  );
  const activeTemplateId =
    createdTemplateId ?? (isNewTemplate ? '' : templateId);
  const {
    data: detail,
    isLoading,
    isError,
    refetch
  } = useFormTemplateDetail(activeTemplateId, { enabled: !!activeTemplateId });
  const { mutateAsync: createTemplate, isPending: isCreatingTemplate } =
    useCreateFormTemplate();
  const { data: folderTree = [] } = useFormFolderTree();
  const { mutateAsync: updateTemplate, isPending: isSaving } =
    useUpdateFormTemplate();
  const { mutateAsync: publishTemplate, isPending: isPublishing } =
    usePublishFormTemplate();
  const { mutateAsync: createNewVersion, isPending: isCreatingNewVersion } =
    useCreateNewVersionFormTemplate();
  const { mutateAsync: updateVersionMut, isPending: isSavingVersion } =
    useUpdateVersion();
  const { mutateAsync: publishVersionMut, isPending: isPublishingVersion } =
    usePublishVersion();

  const {
    fields,
    selectedFieldId,
    selectedField,
    addField,
    insertFieldAt,
    removeField,
    updateField,
    reorderFields,
    selectField,
    getSchema,
    loadSchema
  } = useFormBuilder();

  const [draggingFieldType, setDraggingFieldType] =
    useState<FormFieldType | null>(null);
  const [draggingExistingField, setDraggingExistingField] =
    useState<FormField | null>(null);
  const [isOverCanvas, setIsOverCanvas] = useState(false);
  const [activeDropIndicator, setActiveDropIndicator] = useState<string | null>(
    null
  );
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishNotes, setPublishNotes] = useState('');
  const [folderId, setFolderId] = useState('');
  const mobilePropertiesRef = useRef<HTMLDivElement>(null);

  const template = detail?.template;
  const draftVersion = detail?.draftVersion ?? null;

  const isUnsavedTemplate = isNewTemplate && !activeTemplateId;
  const isInitialDraft =
    isUnsavedTemplate ||
    (template?.status === 'DRAFT' && template.currentVersion === 0);
  const hasDraftVersion = draftVersion != null;
  const isEditable = isInitialDraft || hasDraftVersion;
  const folderOptions = flattenFoldersForSelect(folderTree);
  const templateTypeOptions = useMemo<SelectOption[]>(
    () => [
      { label: t('templateType.genericForm'), value: 'GENERIC_FORM' },
      { label: t('templateType.carePlan'), value: 'CARE_PLAN' },
      { label: t('templateType.emergencyPlan'), value: 'EMERGENCY_PLAN' }
    ],
    [t]
  );
  const selectedFolderLabel =
    folderOptions.find((option) => option.value === folderId)?.label || '—';

  const isReadOnly = !isEditable;

  useEffect(() => {
    if (!template || !detail) return;

    let schema: FormTemplateSchema | null = null;

    if (hasDraftVersion) {
      schema = draftVersion.schema;
    } else if (isInitialDraft && template.draftSchema) {
      schema = template.draftSchema;
    } else if (detail.latestPublishedVersion?.schema) {
      schema = detail.latestPublishedVersion.schema;
    }

    if (schema) {
      loadSchema(schema);
    } else {
      loadSchema({ fields: [] });
    }
  }, [
    template?.id,
    template?.status,
    draftVersion?.version,
    detail?.latestPublishedVersion?.version
  ]);

  useEffect(() => {
    if (!isMobileLayout || !selectedFieldId) return;

    const frame = window.requestAnimationFrame(() => {
      mobilePropertiesRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isMobileLayout, selectedFieldId]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 }
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  );

  const getMetadataValidationMessage = () => {
    if (!editName.trim()) {
      return t('editor.validation.templateNameRequired');
    }
    if (isInitialDraft && !folderId) {
      return t('editor.validation.folderRequired');
    }
    if (!isClientAudienceTemplateType(templateType) && userRoles.length === 0) {
      return t('editor.validation.roleRequired');
    }
    if (
      !isEmergencyPlanTemplateType(templateType) &&
      targetAudience === 'INDIVIDUAL_USER' &&
      targetEntityIds.length === 0
    ) {
      return t('editor.validation.selectUserFromRole');
    }
    return null;
  };

  const getAudiencePublishValidationMessage = () => {
    if (!isClientAudienceTemplateType(templateType) && userRoles.length === 0) {
      return t('editor.validation.roleRequired');
    }
    if (
      !isEmergencyPlanTemplateType(templateType) &&
      selectedRoleUserCount === 0
    ) {
      return t('editor.validation.roleNoUsers');
    }
    if (
      !isEmergencyPlanTemplateType(templateType) &&
      targetAudience === 'INDIVIDUAL_USER' &&
      targetEntityIds.length === 0
    ) {
      return t('editor.validation.selectUserFromRole');
    }
    return null;
  };

  const getAudienceSelectionValidationMessage = () => {
    if (!isClientAudienceTemplateType(templateType) && userRoles.length === 0) {
      return t('editor.validation.roleRequired');
    }
    if (
      !isEmergencyPlanTemplateType(templateType) &&
      targetAudience === 'INDIVIDUAL_USER' &&
      targetEntityIds.length === 0
    ) {
      return t('editor.validation.selectUserFromRole');
    }
    return null;
  };

  const getAudiencePayload = () => {
    if (isEmergencyPlanTemplateType(templateType)) {
      return {
        userRoles: [] as string[],
        targetAudience: 'USER_ROLES' as FormTemplateTargetAudience,
        targetAllEntities: true,
        targetEntityIds: [] as string[]
      };
    }
    return {
      userRoles: isClientAudienceTemplateType(templateType) ? [] : userRoles,
      targetAudience,
      targetAllEntities: targetAudience === 'USER_ROLES',
      targetEntityIds:
        targetAudience === 'INDIVIDUAL_USER' ? targetEntityIds : []
    };
  };

  const persistInitialTemplate = async (schema?: FormTemplateSchema) => {
    const validationMessage = getMetadataValidationMessage();
    if (validationMessage) {
      toast.error(validationMessage);
      return null;
    }

    const audience = getAudiencePayload();
    const payload = {
      name: editName.trim(),
      description: editDescription.trim(),
      folderId,
      templateType,
      ...audience,
      ...(schema ? { draftSchema: schema } : {})
    };

    try {
      if (!activeTemplateId) {
        const response = await createTemplate({
          ...payload,
          draftSchema: schema ?? { fields: [] }
        });
        const createdId =
          typeof response?.data?.id === 'string' ? response.data.id : null;
        if (!createdId) {
          toast.error(t('toast.templateCreatedNoOpen'));
          return null;
        }
        setCreatedTemplateId(createdId);
        onTemplateCreated?.(createdId);
        return createdId;
      }

      await updateTemplate({
        id: activeTemplateId,
        data: payload
      });
      return activeTemplateId;
    } catch (error) {
      const duplicateMessage = getDuplicateTemplateNameMessage(error, t);
      if (duplicateMessage) {
        toast.error(duplicateMessage);
        return null;
      }
      throw error;
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data?.type === 'library-field') {
      setDraggingFieldType(data.fieldType as FormFieldType);
    } else {
      const existing = fields.find((f) => f.id === String(event.active.id));
      if (existing) {
        setDraggingExistingField(existing);
      }
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;
    const overId = over?.id ? String(over.id) : null;

    const isDropIndicator = overId?.startsWith('drop-indicator-');
    const isCanvasZone = overId === 'builder-canvas-drop-zone';
    const isExistingField = fields.some((f) => f.id === overId);

    setIsOverCanvas(isDropIndicator || isCanvasZone || isExistingField);
    setActiveDropIndicator(isDropIndicator ? overId : null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const data = active.data.current;
    const overId = over?.id ? String(over.id) : null;

    if (data?.type === 'library-field' && over) {
      const fieldType = data.fieldType as FormFieldType;

      if (overId?.startsWith('drop-indicator-')) {
        const index = parseInt(overId.replace('drop-indicator-', ''), 10);
        insertFieldAt(fieldType, index);
      } else if (overId === 'builder-canvas-drop-zone') {
        addField(fieldType);
      } else if (fields.some((f) => f.id === overId)) {
        const targetIndex = fields.findIndex((f) => f.id === overId);
        insertFieldAt(fieldType, targetIndex + 1);
      }
    } else if (over && active.id !== over.id && !data?.type) {
      const activeId = String(active.id);
      if (overId?.startsWith('drop-indicator-')) {
        const targetIndex = parseInt(overId.replace('drop-indicator-', ''), 10);
        const currentIndex = fields.findIndex((f) => f.id === activeId);
        if (
          currentIndex !== -1 &&
          targetIndex !== currentIndex &&
          targetIndex !== currentIndex + 1
        ) {
          const adjustedIndex =
            targetIndex > currentIndex ? targetIndex - 1 : targetIndex;
          const targetField = fields[adjustedIndex];
          if (targetField) {
            reorderFields(activeId, targetField.id);
          }
        }
      } else {
        reorderFields(activeId, String(over.id));
      }
    }

    setDraggingFieldType(null);
    setDraggingExistingField(null);
    setIsOverCanvas(false);
    setActiveDropIndicator(null);
  };

  const handleDragCancel = () => {
    setDraggingFieldType(null);
    setDraggingExistingField(null);
    setIsOverCanvas(false);
    setActiveDropIndicator(null);
  };

  const handleSaveDraft = async () => {
    try {
      if (hasDraftVersion) {
        const validationMessage = getAudienceSelectionValidationMessage();
        if (validationMessage) {
          toast.error(validationMessage);
          return;
        }
        await updateVersionMut({
          templateId: activeTemplateId,
          version: draftVersion.version,
          data: {
            draftSchema: getSchema(),
            ...getAudiencePayload()
          }
        });
      } else {
        const savedId = await persistInitialTemplate(getSchema());
        if (!savedId) return;
      }
      toast.success(t('toast.draftSaved'));
    } catch (error) {
      const duplicateMessage = getDuplicateTemplateNameMessage(error, t);
      toast.error(duplicateMessage || t('toast.saveDraftFailed'));
    }
  };

  const openPublishModal = () => {
    setPublishNotes('');
    setPublishModalOpen(true);
  };

  const handlePublishConfirm = async () => {
    if (publishNotes.trim().length > VERSION_NOTES_MAX_LENGTH) {
      toast.error(
        t('versions.notesTooLong', { max: VERSION_NOTES_MAX_LENGTH })
      );
      return;
    }
    const schema = getSchema();
    const validationMessage = getPublishValidationMessage(schema, t);
    if (validationMessage) {
      toast.error(validationMessage);
      return;
    }
    const audienceValidationMessage = getAudiencePublishValidationMessage();
    if (audienceValidationMessage) {
      toast.error(audienceValidationMessage);
      return;
    }
    setPublishModalOpen(false);
    try {
      if (hasDraftVersion) {
        await updateVersionMut({
          templateId: activeTemplateId,
          version: draftVersion.version,
          data: {
            draftSchema: getSchema(),
            ...getAudiencePayload()
          }
        });
        await publishVersionMut({
          templateId: activeTemplateId,
          version: draftVersion.version,
          notes: normalizeVersionNotes(publishNotes)
        });
      } else {
        const savedId = await persistInitialTemplate(getSchema());
        if (!savedId) return;
        await publishTemplate({
          id: savedId,
          notes: normalizeVersionNotes(publishNotes)
        });
      }
      toast.success(t('toast.published'));
      const pendingRenewal = getPendingCarePlanRenewal(activeTemplateId);
      if (pendingRenewal) {
        clearPendingCarePlanRenewal();
        await queryClient.invalidateQueries({
          queryKey: [ACTION_ITEM_KEY_NAME.LIST]
        });
        toast.success(t('toast.carePlanRenewed'));
      }
      await refetch();
      onBack();
    } catch {
      /* wrapper handles error toast */
      toast.error(t('toast.publishFailed'));
    }
  };

  const handleCreateNewVersion = async () => {
    try {
      await createNewVersion(activeTemplateId);
      toast.success(t('toast.newDraftVersionCreated'));
      await refetch();
    } catch {
      /* wrapper handles error toast */
    }
  };

  const handleBack = () => {
    onBack();
  };

  const handlePreviewClick = async () => {
    try {
      const savedId = isInitialDraft
        ? await persistInitialTemplate(getSchema())
        : activeTemplateId;
      if (!savedId) return;
      onPreview(savedId);
    } catch {
      toast.error(t('toast.previewSaveFailed'));
    }
  };

  const handleVersionsClick = () => {
    if (!activeTemplateId) return;
    onVersions(activeTemplateId);
  };

  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [targetAudience, setTargetAudience] =
    useState<FormTemplateTargetAudience>('USER_ROLES');
  const [templateType, setTemplateType] =
    useState<FormTemplateType>('GENERIC_FORM');
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [, setTargetAllEntities] = useState(true);
  const [targetEntityIds, setTargetEntityIds] = useState<string[]>([]);
  const [selectedRoleUserCount, setSelectedRoleUserCount] = useState<
    number | undefined
  >();

  useEffect(() => {
    if (isNewTemplate) {
      setIsDetailsExpanded(true);
    } else if (!createdTemplateId) {
      setIsDetailsExpanded(false);
    }
  }, [createdTemplateId, isNewTemplate, templateId]);

  useEffect(() => {
    if (isNewTemplate && initialFolderId) {
      setFolderId(initialFolderId);
    }
  }, [isNewTemplate, initialFolderId]);

  useEffect(() => {
    if (template) {
      setEditName(template.name);
      setEditDescription(template.description ?? '');
      setFolderId(template.folderId ?? '');
      const nextType = template.templateType ?? 'GENERIC_FORM';
      setTemplateType(nextType);
      setUserRoles(template.userRoles ?? []);
      if (isEmergencyPlanTemplateType(nextType)) {
        setTargetAudience('USER_ROLES');
        setTargetAllEntities(true);
        setTargetEntityIds([]);
      } else {
        setTargetAudience(template.targetAudience ?? 'USER_ROLES');
        setTargetAllEntities(template.targetAllEntities ?? false);
        setTargetEntityIds(template.targetEntityIds ?? []);
      }
    }
  }, [draftVersion?.id, hasDraftVersion, template?.id]);

  useEffect(() => {
    if (isClientAudienceTemplateType(templateType)) {
      setUserRoles([]);
    }
    if (isEmergencyPlanTemplateType(templateType)) {
      setTargetAudience('USER_ROLES');
      setTargetAllEntities(true);
      setTargetEntityIds([]);
    }
  }, [templateType]);

  const handleTargetAudienceChange = (
    nextAudience: FormTemplateTargetAudience
  ) => {
    setTargetAudience(nextAudience);
    if (nextAudience === 'USER_ROLES') {
      setTargetAllEntities(true);
      setTargetEntityIds([]);
    } else {
      setTargetAllEntities(false);
    }
  };

  if (!isNewTemplate && isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-sm text-muted-foreground">
          {t('editor.loadingTemplate')}
        </p>
      </div>
    );
  }

  if (!isNewTemplate && (isError || !template)) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <p className="text-sm text-red-600 dark:text-red-400">
          {t('editor.loadError')}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="px-4 py-2 text-sm border border-border rounded hover:bg-muted"
        >
          {t('editor.retry')}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          {t('editor.backToList')}
        </button>
      </div>
    );
  }

  const templateStatus = template?.status ?? 'DRAFT';
  const isDraft = templateStatus === 'DRAFT';
  const isPublished = templateStatus === 'PUBLISHED';

  const statusBadgeClass = isDraft
    ? 'bg-yellow-100 text-yellow-800'
    : isPublished
      ? 'bg-green-100 text-green-800 dark:text-green-300'
      : 'bg-muted text-foreground';

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    return formatDateShort(dateStr) || '—';
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '—';
    return formatDateTime12Hour(dateStr) || '—';
  };

  const statusLabel =
    templateStatus === 'PUBLISHED'
      ? t('statusPublished')
      : templateStatus === 'RETIRED'
        ? t('statusRetired')
        : t('statusDraft');

  const displayStatus = hasDraftVersion
    ? t('editor.displayStatusEditingDraft', {
        status: statusLabel,
        version: draftVersion?.version
      })
    : isNewTemplate && !activeTemplateId
      ? t('editor.displayStatusUnsaved')
      : statusLabel;

  const fieldLibrarySidebar = isReadOnly ? (
    <div className="hidden xl:flex xl:h-full w-64 shrink-0 flex-col gap-2 border-r border-border bg-card p-4 text-sm text-muted-foreground">
      <p className="font-medium text-foreground">{t('editor.viewOnly')}</p>
      <p>{t('editor.viewOnlyDescription')}</p>
    </div>
  ) : (
    <div className="hidden xl:flex xl:h-full shrink-0">
      <FieldLibrary onAddField={addField} layout="sidebar" />
    </div>
  );

  const fieldLibraryMobile = !isReadOnly ? (
    <div className="xl:hidden shrink-0">
      <FieldLibrary onAddField={addField} layout="mobile" />
    </div>
  ) : null;

  const propertiesPanelProps = {
    field: selectedField,
    onUpdateField: updateField,
    onDeleteField: removeField,
    readOnly: isReadOnly
  };

  const mainLayout = (
    <div className="flex flex-col xl:flex-row min-h-0 xl:h-[calc(100dvh-4rem)] -m-3 sm:-m-4 lg:-m-5 bg-background min-w-0 xl:overflow-hidden">
      {fieldLibrarySidebar}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="bg-card border-b border-border shrink-0">
          <div className="px-4 py-3 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => void handleBack()}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              >
                <Icon name="backarrow" className="icon-wrapper w-4 h-4" />
                {t('editor.backToFormsBuilder')}
              </button>
              <div className="h-4 w-px bg-border" />
              <div className="flex items-center gap-2">
                <span className="text-sm text-foreground">
                  {t('editor.formTemplateEditor')}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs ${statusBadgeClass}`}
                >
                  {displayStatus}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleVersionsClick}
                disabled={!activeTemplateId}
                className="flex items-center gap-2 px-3 py-1.5 border border-border rounded text-sm hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Icon name="timer" className="icon-wrapper w-4 h-4" />
                {t('editor.versions')}
              </button>
              <button
                type="button"
                onClick={() => void handlePreviewClick()}
                className="flex items-center gap-2 px-3 py-1.5 border border-border rounded text-sm hover:bg-muted"
              >
                <Icon name="passwordvisible" className="icon-wrapper w-4 h-4" />
                {t('editor.preview')}
              </button>
              {isEditable && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleSaveDraft()}
                    disabled={isSaving || isSavingVersion || isCreatingTemplate}
                    className="flex items-center gap-2 px-3 py-1.5 border border-border rounded text-sm hover:bg-muted disabled:opacity-50"
                  >
                    <Icon name="edit" className="icon-wrapper w-4 h-4" />
                    {isSaving || isSavingVersion || isCreatingTemplate
                      ? t('editor.saving')
                      : t('editor.saveDraft')}
                  </button>
                  <button
                    type="button"
                    onClick={openPublishModal}
                    disabled={
                      isPublishing || isPublishingVersion || isCreatingTemplate
                    }
                    className="flex items-center gap-2 px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm hover:bg-primary/90 disabled:opacity-50"
                  >
                    <Icon name="success" className="icon-wrapper w-4 h-4" />
                    {isPublishing || isPublishingVersion
                      ? t('editor.publishing')
                      : t('editor.publish')}
                  </button>
                </>
              )}
              {isReadOnly && (
                <button
                  type="button"
                  onClick={() => void handleCreateNewVersion()}
                  disabled={isCreatingNewVersion}
                  className="flex items-center gap-2 px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm hover:bg-primary/90 disabled:opacity-50"
                >
                  <Icon name="plus" className="icon-wrapper w-4 h-4" />
                  {isCreatingNewVersion
                    ? t('editor.creating')
                    : t('editor.createNewVersion')}
                </button>
              )}
            </div>
          </div>

          <div className="px-4 pb-3 border-t border-border pt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-3 items-start">
              <div className="min-w-0">
                <label className="block text-xs text-muted-foreground mb-1">
                  {t('editor.templateName')}
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  disabled={!isInitialDraft}
                  placeholder={t('editor.templateNamePlaceholder')}
                  className="w-full h-9 px-2 border border-border rounded-md text-sm bg-card focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-muted/50 disabled:cursor-not-allowed"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs text-muted-foreground mb-1">
                  {t('editor.templateType')}
                </label>
                <Select
                  options={templateTypeOptions}
                  value={
                    templateTypeOptions.find(
                      (option) => option.value === templateType
                    ) ?? null
                  }
                  onChange={(option) =>
                    setTemplateType(
                      String(
                        (option as SelectOption | null)?.value ?? 'GENERIC_FORM'
                      ) as FormTemplateType
                    )
                  }
                  isDisabled={!isEditable}
                  className="w-full"
                  parentClassName="!gap-0 w-full"
                  StylesConfig={EDITOR_HEADER_FIELD_SELECT_STYLES}
                  portalRootId
                />
              </div>
              {!isDetailsExpanded && (
                <>
                  <div className="min-w-0">
                    <label className="block text-xs text-muted-foreground mb-1">
                      {t('editor.folder')}
                    </label>
                    <div className="h-9 flex items-center px-2 text-sm text-foreground border border-border rounded-md bg-card">
                      {selectedFolderLabel}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs text-muted-foreground mb-1">
                      {t('editor.status')}
                    </label>
                    <div className="h-9 flex items-center px-2 text-sm text-foreground border border-border rounded-md bg-card">
                      {displayStatus}
                    </div>
                  </div>
                </>
              )}
              <div
                className={
                  isDetailsExpanded
                    ? 'xl:col-start-3 xl:col-span-3 flex justify-end'
                    : ''
                }
              >
                <button
                  type="button"
                  onClick={() => setIsDetailsExpanded((current) => !current)}
                  className="inline-flex h-9 items-center justify-center gap-2 px-3 border border-border rounded-md text-sm hover:bg-muted w-full xl:w-auto"
                >
                  <Icon
                    name="downarrow"
                    className={`icon-wrapper w-3 h-3 transition-transform ${
                      isDetailsExpanded ? 'rotate-180' : ''
                    }`}
                  />
                  {isDetailsExpanded
                    ? t('editor.hideDetails')
                    : t('editor.editDetails')}
                </button>
              </div>
            </div>

            {isDetailsExpanded && (
              <div className="mt-3 rounded-lg border border-border bg-muted/20 p-3">
                <div className="grid grid-cols-1 gap-3">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-stretch">
                    <div className="flex flex-col gap-3">
                      <Select
                        label={t('editor.folder')}
                        isRequired
                        placeholder={t('editor.selectFolder')}
                        options={folderOptions}
                        value={
                          folderOptions.find(
                            (option) => option.value === folderId
                          ) ?? null
                        }
                        onChange={(option) =>
                          setFolderId(
                            String((option as SelectOption | null)?.value ?? '')
                          )
                        }
                        isDisabled={!isInitialDraft}
                        portalRootId
                      />
                      {folderOptions.length === 0 && (
                        <p className="-mt-2 text-xs text-red-600 dark:text-red-400">
                          {t('editor.noFoldersHint')}
                        </p>
                      )}
                      <RoleSelectionField
                        templateType={templateType}
                        userRoles={userRoles}
                        disabled={!isEditable}
                        onChange={setUserRoles}
                        onTargetEntityIdsChange={setTargetEntityIds}
                      />
                      <div className="flex-1">
                        <label className="block text-xs text-muted-foreground mb-1">
                          {t('editor.description')}
                        </label>
                        <textarea
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          disabled={!isInitialDraft}
                          rows={5}
                          placeholder={t('editor.descriptionPlaceholder')}
                          className="w-full h-[calc(100%-1.25rem)] min-h-28 px-2 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-muted/50 disabled:cursor-not-allowed resize-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col">
                      <UserRoleSelector
                        templateType={templateType}
                        targetAudience={targetAudience}
                        userRoles={userRoles}
                        targetEntityIds={targetEntityIds}
                        disabled={!isEditable}
                        onTargetAudienceChange={handleTargetAudienceChange}
                        onChange={setUserRoles}
                        onSelectedRoleUserCountChange={setSelectedRoleUserCount}
                        onTargetAllEntitiesChange={setTargetAllEntities}
                        onTargetEntityIdsChange={setTargetEntityIds}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 border-t border-border pt-3 text-xs">
                    <div>
                      <span className="text-muted-foreground">
                        {t('editor.currentVersion')}:{' '}
                      </span>
                      <span className="text-foreground">
                        {template?.currentVersion
                          ? `v${template.currentVersion}`
                          : t('editor.draft')}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('editor.createdBy')}:{' '}
                      </span>
                      <span className="text-foreground">
                        {template?.createdBy
                          ? `${template.createdBy.firstName} ${template.createdBy.lastName}`
                          : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('editor.createdDate')}:{' '}
                      </span>
                      <span className="text-foreground">
                        {formatDate(template?.createdAt)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        {t('editor.lastUpdated')}:{' '}
                      </span>
                      <span className="text-foreground">
                        {formatDateTime(template?.updatedAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {fieldLibraryMobile}

        <div className="flex shrink-0 flex-col xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
          <BuilderCanvas
            fields={fields}
            selectedFieldId={selectedFieldId}
            onSelectField={selectField}
            onRemoveField={removeField}
            onAddField={addField}
            isOverCanvas={isReadOnly ? false : isOverCanvas}
            activeDropIndicator={activeDropIndicator}
            readOnly={isReadOnly}
          />
        </div>

        <div
          ref={mobilePropertiesRef}
          className="xl:hidden shrink-0 scroll-mt-3 pb-2"
        >
          <PropertiesPanel {...propertiesPanelProps} placement="inline" />
        </div>
      </div>

      <div className="hidden xl:flex xl:h-full shrink-0">
        <PropertiesPanel {...propertiesPanelProps} placement="sidebar" />
      </div>
    </div>
  );

  const publishModal = (
    <Modal
      isOpen={publishModalOpen}
      onClose={() => setPublishModalOpen(false)}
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
          <button
            type="button"
            onClick={() => setPublishModalOpen(false)}
            disabled={isPublishing || isPublishingVersion}
            className="px-4 py-2 border border-border rounded-md text-sm hover:bg-muted disabled:opacity-50"
          >
            {tCommon('buttons.cancel')}
          </button>
          <button
            type="button"
            onClick={() => void handlePublishConfirm()}
            disabled={isPublishing || isPublishingVersion}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm hover:bg-primary/90 disabled:opacity-50"
          >
            {isPublishing || isPublishingVersion
              ? t('publishModal.publishing')
              : t('publishModal.publish')}
          </button>
        </div>
      </div>
    </Modal>
  );

  if (isReadOnly) {
    return (
      <>
        {mainLayout}
        {publishModal}
      </>
    );
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={customCollisionDetection}
        autoScroll
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        {mainLayout}

        <DragOverlay dropAnimation={null} modifiers={[snapCenterToCursor]}>
          {draggingFieldType ? (
            <DragOverlayContent fieldType={draggingFieldType} />
          ) : draggingExistingField ? (
            <div className="p-3 rounded border-2 border-primary bg-card shadow-xl max-w-md">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-primary/10 flex items-center justify-center text-primary text-[10px] font-bold shrink-0">
                  {draggingExistingField.label.charAt(0)}
                </span>
                <span className="text-sm font-medium text-foreground">
                  {draggingExistingField.label}
                </span>
                <span className="text-xs text-muted-foreground ml-auto">
                  {draggingExistingField.type}
                </span>
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {publishModal}
    </>
  );
};

export default EditorPage;
