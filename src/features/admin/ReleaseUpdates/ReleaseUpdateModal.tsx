import { useEffect, useRef, useState } from 'react';

import {
  useCreateReleaseAdmin,
  useGetReleaseAdmin,
  useRemoveReleaseUpdateVideo,
  useUpdateReleaseAdmin,
  useUploadReleaseUpdateVideo
} from '@api/release-updates';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import {
  FILE_MAGIC_PROFILE,
  validateFileMagicBytes
} from '@lib/fileValidation';
import { useFieldArray, useForm, type Resolver } from 'react-hook-form';

import { showToast } from '@/helper';
import { getCurrentDateISO } from '@/helper/dateUtils';
import { toTrustedVideoEmbedUrl } from '@/lib/releaseVideo';
import {
  ReleaseUpdateSchema,
  type ReleaseUpdateSchemaType,
  type ReleaseVideoSource
} from '@/schema/releaseUpdateSchema';

import { buildReleasePreview } from './releasePreview';
import ReleasePreviewOverlay from './ReleasePreviewOverlay';
import ReleaseRoleAudienceFields from './ReleaseRoleAudienceFields';
import ReleaseUpdateCard, {
  type ReleaseUpdateItemErrors
} from './ReleaseUpdateCard';

import type {
  CreateReleasePayload,
  ReleaseUpdateCategory
} from '@api/types/release-update.dto';

type ReleaseFormValues = {
  version: string;
  title: string;
  releasedAt: string;
  targetAllUsers: boolean;
  roleIds: string[];
  updates: Array<{
    id?: string;
    title: string;
    summary: string;
    category: ReleaseUpdateCategory;
    module: string;
    videoSource: ReleaseVideoSource;
    videoUrl: string;
    embedCode: string;
    docsUrl: string;
  }>;
};

const createEmptyUpdate = (): ReleaseFormValues['updates'][number] => ({
  title: '',
  summary: '',
  category: 'New Feature',
  module: '',
  videoSource: 'none',
  videoUrl: '',
  embedCode: '',
  docsUrl: ''
});

const resolveVideoSource = (update: {
  videoUploaded: boolean;
  videoUrl?: string | null;
}): ReleaseVideoSource => {
  if (update.videoUploaded) return 'upload';
  if (!update.videoUrl) return 'none';
  return toTrustedVideoEmbedUrl(update.videoUrl) ? 'embed' : 'url';
};

const DEFAULT_VALUES: ReleaseFormValues = {
  version: '',
  title: '',
  releasedAt: getCurrentDateISO(),
  targetAllUsers: true,
  roleIds: [],
  updates: [createEmptyUpdate()]
};

type Props = {
  isOpen: boolean;
  releaseId: string | null;
  onClose: () => void;
};

const ReleaseUpdateModal: React.FC<Props> = ({
  isOpen,
  releaseId,
  onClose
}) => {
  const [createdReleaseId, setCreatedReleaseId] = useState<string | null>(null);
  const activeReleaseId = releaseId ?? createdReleaseId;
  const isEdit = Boolean(releaseId);
  const initializedKeyRef = useRef<string | null>(null);
  const [selectedVideos, setSelectedVideos] = useState<Record<string, File>>(
    {}
  );
  const [removedUploadedIds, setRemovedUploadedIds] = useState<Set<string>>(
    new Set()
  );
  const { data: detail } = useGetReleaseAdmin(
    releaseId ?? '',
    isOpen && isEdit
  );
  const { mutateAsync: createRelease, isPending: isCreating } =
    useCreateReleaseAdmin();
  const { mutateAsync: updateRelease, isPending: isUpdating } =
    useUpdateReleaseAdmin(activeReleaseId ?? '');
  const { mutateAsync: uploadVideo, isPending: isUploading } =
    useUploadReleaseUpdateVideo();
  const { mutateAsync: removeVideo, isPending: isRemoving } =
    useRemoveReleaseUpdateVideo();

  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors }
  } = useForm<ReleaseUpdateSchemaType>({
    resolver: yupResolver(
      ReleaseUpdateSchema
    ) as Resolver<ReleaseUpdateSchemaType>,
    defaultValues: DEFAULT_VALUES
  });
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'updates'
  });

  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const pendingExpandRef = useRef<'first' | 'last' | null>(null);
  const fieldIdsKey = fields.map((field) => field.id).join('|');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  );

  // Field ids are regenerated on reset and append, so expansion state is keyed
  // to the live ids and pruned whenever the underlying array changes.
  useEffect(() => {
    const ids = fieldIdsKey ? fieldIdsKey.split('|') : [];
    const pending = pendingExpandRef.current;
    setExpandedIds((current) => {
      const kept = current.filter((id) => ids.includes(id));
      if (pending && ids.length > 0) {
        pendingExpandRef.current = null;
        const target = pending === 'first' ? ids[0] : ids[ids.length - 1];
        return kept.includes(target) ? kept : [...kept, target];
      }
      return kept.length === current.length ? current : kept;
    });
  }, [fieldIdsKey]);

  const toggleExpanded = (fieldKey: string) => {
    setExpandedIds((current) =>
      current.includes(fieldKey)
        ? current.filter((id) => id !== fieldKey)
        : [...current, fieldKey]
    );
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = fields.map((field) => field.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    move(from, to);
  };

  useEffect(() => {
    if (!isOpen) {
      initializedKeyRef.current = null;
      setCreatedReleaseId(null);
      return;
    }
    const key = releaseId ?? 'new';
    if (initializedKeyRef.current === key || (isEdit && !detail)) return;

    setSelectedVideos({});
    setRemovedUploadedIds(new Set());
    initializedKeyRef.current = key;
    pendingExpandRef.current = 'first';
    if (!detail) {
      reset(DEFAULT_VALUES);
      return;
    }
    reset({
      version: detail.version,
      title: detail.title ?? '',
      releasedAt: detail.releasedAt.slice(0, 10),
      targetAllUsers: detail.targetAllUsers,
      roleIds: detail.roleIds ?? [],
      updates: detail.updates.map((update) => {
        const videoSource = resolveVideoSource(update);
        const embedUrl =
          videoSource === 'embed' && update.videoUrl
            ? toTrustedVideoEmbedUrl(update.videoUrl)
            : null;
        return {
          id: update.id,
          title: update.title,
          summary: update.summary,
          category: update.category as ReleaseUpdateCategory,
          module: update.module ?? '',
          videoSource,
          videoUrl: videoSource === 'url' ? (update.videoUrl ?? '') : '',
          embedCode: embedUrl ?? '',
          docsUrl: update.docsUrl ?? ''
        };
      })
    });
  }, [detail, isEdit, isOpen, releaseId, reset]);

  const handleVideoPick = async (
    fieldKey: string,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      showToast('Video must be 50 MB or smaller.', 'ERROR');
      return;
    }
    const result = await validateFileMagicBytes(
      file,
      FILE_MAGIC_PROFILE.releaseVideo
    );
    if (!result.ok) {
      showToast(result.message, 'ERROR');
      return;
    }
    setSelectedVideos((current) => ({ ...current, [fieldKey]: file }));
  };

  const submit = handleSubmit(
    async (values) => {
      const missingUpload = values.updates.findIndex((update, index) => {
        if (update.videoSource !== 'upload') return false;
        const fieldKey = fields[index]?.id;
        if (fieldKey && selectedVideos[fieldKey]) return false;
        const updateId = update.id;
        const existingVideo = detail?.updates.find(
          (row) => row.id === updateId
        );
        const hasExistingUpload =
          Boolean(existingVideo?.videoUploaded) &&
          Boolean(updateId) &&
          !removedUploadedIds.has(updateId ?? '');
        return !hasExistingUpload;
      });
      if (missingUpload >= 0) {
        showToast(
          `Update ${missingUpload + 1}: choose a video file to upload.`,
          'ERROR'
        );
        const fieldKey = fields[missingUpload]?.id;
        if (fieldKey) {
          setExpandedIds((current) =>
            current.includes(fieldKey) ? current : [...current, fieldKey]
          );
        }
        return;
      }

      const selectedFiles = fields
        .map((field, index) => ({
          fieldKey: field.id,
          index,
          file: selectedVideos[field.id]
        }))
        .filter(
          (
            selection
          ): selection is { fieldKey: string; index: number; file: File } =>
            Boolean(selection.file) &&
            values.updates[selection.index]?.videoSource === 'upload'
        );
      const payload: CreateReleasePayload = {
        version: values.version,
        title: values.title || null,
        releasedAt: new Date(`${values.releasedAt}T12:00:00`).toISOString(),
        targetAllUsers: values.targetAllUsers,
        roleIds: values.targetAllUsers
          ? []
          : (values.roleIds ?? []).filter((id): id is string => Boolean(id)),
        updates: values.updates.map((update) => {
          let videoUrl: string | null = null;
          if (update.videoSource === 'url') {
            videoUrl = update.videoUrl || null;
          } else if (update.videoSource === 'embed') {
            videoUrl = toTrustedVideoEmbedUrl(update.embedCode ?? '') || null;
          }
          return {
            ...(update.id ? { id: update.id } : {}),
            title: update.title,
            summary: update.summary,
            category: update.category,
            module: update.module || null,
            videoUrl,
            docsUrl: update.docsUrl || null
          };
        })
      };

      try {
        const saved = activeReleaseId
          ? await updateRelease(payload)
          : await createRelease(payload);
        const savedRelease = saved.data;
        if (!activeReleaseId && savedRelease?.id) {
          setCreatedReleaseId(savedRelease.id);
        }

        if (selectedFiles.length > 0) {
          try {
            const uploadedKeys: string[] = [];
            for (const selection of selectedFiles) {
              const sourceUpdateId = values.updates[selection.index]?.id;
              const savedUpdate =
                savedRelease.updates.find(
                  (update) => update.id === sourceUpdateId
                ) ?? savedRelease.updates[selection.index];
              if (!savedUpdate) throw new Error('Missing saved update');
              await uploadVideo({
                updateId: savedUpdate.id,
                video: selection.file
              });
              uploadedKeys.push(selection.fieldKey);
            }
            setSelectedVideos((current) => {
              const next = { ...current };
              for (const key of uploadedKeys) {
                delete next[key];
              }
              return next;
            });
          } catch {
            showToast(
              'The release was saved, but a video could not be uploaded. Review the files and try again.',
              'ERROR'
            );
            return;
          }
        }

        onClose();
      } catch {
        // API mutation hooks already display a safe error toast.
      }
    },
    (formErrors) => {
      const updateErrors = formErrors.updates;
      if (!Array.isArray(updateErrors)) return;
      const invalidIds = fields
        .filter((_, index) => Boolean(updateErrors[index]))
        .map((field) => field.id);
      if (invalidIds.length === 0) return;
      setExpandedIds((current) => [
        ...current,
        ...invalidIds.filter((id) => !current.includes(id))
      ]);
    }
  );

  const handleRemoveExistingVideo = async (updateId: string) => {
    try {
      await removeVideo(updateId);
      setRemovedUploadedIds((current) => new Set(current).add(updateId));
    } catch {
      // API mutation hook displays a safe error toast.
    }
  };

  const discardSelectedVideo = (fieldKey: string) => {
    setSelectedVideos((current) => {
      const next = { ...current };
      delete next[fieldKey];
      return next;
    });
  };

  const removeUpdate = (index: number) => {
    discardSelectedVideo(fields[index].id);
    remove(index);
  };

  const isPending = isCreating || isUpdating || isUploading || isRemoving;

  const [preview, setPreview] = useState<ReturnType<
    typeof buildReleasePreview
  > | null>(null);

  /**
   * Snapshots the current form values (saved or not) into the learner shape.
   * The form stays mounted underneath, so closing the preview keeps every edit.
   * Passing an index previews only that update, as ReleaseUpdateCard does.
   */
  const openPreview = (onlyIndex?: number) => {
    const values = getValues();
    const meta = fields.map((field, index) => {
      const updateId = values.updates?.[index]?.id;
      const existingVideo = detail?.updates.find(
        (update) => update.id === updateId
      );
      return {
        fieldKey: field.id,
        selectedVideo: selectedVideos[field.id],
        hasExistingUpload:
          Boolean(existingVideo?.videoUploaded) &&
          Boolean(updateId) &&
          !removedUploadedIds.has(updateId ?? '')
      };
    });
    const built = buildReleasePreview(values, meta, activeReleaseId);
    if (typeof onlyIndex === 'number') {
      const only = built.release.updates[onlyIndex];
      built.release = {
        ...built.release,
        updates: only ? [only] : []
      };
    }
    setPreview(built);
  };

  useEffect(() => {
    if (!isOpen) setPreview(null);
  }, [isOpen]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isPending) onClose();
      }}
      width="xl"
      title={isEdit ? 'Edit release' : 'Create release'}
      modalBodyRGClassName="max-h-[calc(100vh-12rem)] overflow-y-auto"
      footer={
        <div className="flex w-full flex-col-reverse justify-end gap-3 sm:flex-row">
          <Button
            title="Cancel"
            variant="outline"
            onClick={onClose}
            isDisabled={isPending}
          />
          <Button
            title="Preview"
            variant="outline"
            onClick={() => openPreview()}
            isDisabled={isPending}
          />
          <Button
            title={isEdit ? 'Save changes' : 'Create release'}
            variant="filled"
            onClick={() => void submit()}
            isLoading={isPending}
          />
        </div>
      }
    >
      <form
        className="flex flex-col gap-6"
        onSubmit={(event) => void submit(event)}
      >
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
          <InputField
            type="text"
            label="Version"
            placeholder="1.2.0"
            isRequired
            register={register}
            name="version"
            error={errors.version?.message}
          />
          <InputField
            type="date"
            label="Release date"
            isRequired
            register={register}
            name="releasedAt"
            error={errors.releasedAt?.message}
          />
          <InputField
            type="text"
            label="Release title"
            placeholder="September platform release"
            register={register}
            name="title"
            error={errors.title?.message}
          />
          <ReleaseRoleAudienceFields
            control={control}
            errorMessage={errors.roleIds?.message}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <h4 className="font-semibold text-foreground">
              Release updates
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                ({fields.length})
              </span>
            </h4>
            <p className="text-sm text-muted-foreground">
              Drag the handle to reorder. Order controls how updates appear to
              users.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            title="Add update"
            icon={<Icon name="plus" className="size-4" />}
            isIconFirst
            isDisabled={isPending}
            onClick={() => {
              pendingExpandRef.current = 'last';
              append(createEmptyUpdate());
            }}
          />
        </div>

        {typeof errors.updates?.message === 'string' ? (
          <p className="text-sm text-red-500">{errors.updates.message}</p>
        ) : null}

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={fields.map((field) => field.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex flex-col gap-3">
              {fields.map((field, index) => {
                const updateId = getValues(`updates.${index}.id`);
                const existingVideo = detail?.updates.find(
                  (update) => update.id === updateId
                );
                const hasExistingUpload =
                  Boolean(existingVideo?.videoUploaded) &&
                  Boolean(updateId) &&
                  !removedUploadedIds.has(updateId ?? '');
                const selectedVideo = selectedVideos[field.id];
                const itemErrors = errors.updates?.[index];

                return (
                  <ReleaseUpdateCard
                    key={field.id}
                    fieldId={field.id}
                    index={index}
                    isExpanded={expandedIds.includes(field.id)}
                    canRemove={fields.length > 1}
                    isPending={isPending}
                    register={register}
                    control={control}
                    setValue={setValue}
                    itemErrors={
                      itemErrors as ReleaseUpdateItemErrors | undefined
                    }
                    selectedVideo={selectedVideo}
                    hasExistingUpload={hasExistingUpload}
                    existingVideoName={existingVideo?.videoOriginalName}
                    existingVideoByteSize={existingVideo?.videoByteSize}
                    existingUpdateId={updateId}
                    onToggle={() => toggleExpanded(field.id)}
                    onRemove={() => removeUpdate(index)}
                    onPickVideo={(event) =>
                      void handleVideoPick(field.id, event)
                    }
                    onDiscardSelectedVideo={() =>
                      discardSelectedVideo(field.id)
                    }
                    onRemoveExistingVideo={(id) =>
                      void handleRemoveExistingVideo(id)
                    }
                    onPreview={() => openPreview(index)}
                  />
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      </form>
      {preview ? (
        <ReleasePreviewOverlay
          isOpen={Boolean(preview)}
          onBack={() => setPreview(null)}
          release={preview.release}
          filesById={preview.filesById}
        />
      ) : null}
    </Modal>
  );
};

export default ReleaseUpdateModal;
