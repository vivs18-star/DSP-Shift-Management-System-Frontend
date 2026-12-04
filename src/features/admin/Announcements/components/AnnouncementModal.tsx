import { useEffect, useMemo, useRef, useState } from 'react';

import {
  useCreateAnnouncement,
  useGetAnnouncementById,
  useUpdateAnnouncement
} from '@api/announcements';
import { useUploadAdminFile } from '@api/files';
import { AnnouncementPriority } from '@api/types/announcement.dto';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';
import { format } from 'date-fns';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';
import {
  AnnouncementSchema,
  type AnnouncementSchemaType
} from '@/schema/announcementSchema';

import { useAnnouncementImageUrl } from '../hooks/useAnnouncementImageUrl';
import {
  getMinimumAnnouncementExpirationDatetimeLocal,
  isAnnouncementExpirationSelectable
} from '../utils/announcementExpirationPicker';
import { ANNOUNCEMENT_PRIORITY_OPTIONS } from '../utils/announcementTokens';

import AnnouncementStatusPill from './AnnouncementStatusPill';
import AudienceSelector, { type AudienceValue } from './AudienceSelector';

const EMPTY_AUDIENCE: AudienceValue = {
  targetAllUsers: true,
  userIds: [],
  roleIds: [],
  groupIds: []
};

function getUploadedFileIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const payload =
    'data' in (res as Record<string, unknown>)
      ? ((res as { data?: unknown }).data as unknown)
      : res;
  if (!payload || typeof payload !== 'object') return undefined;

  const directFileIds = (payload as { fileIds?: unknown }).fileIds;
  if (
    Array.isArray(directFileIds) &&
    typeof directFileIds[0] === 'string' &&
    directFileIds[0].length > 0
  ) {
    return directFileIds[0];
  }

  const nested = (payload as { data?: unknown }).data;
  if (!nested || typeof nested !== 'object') return undefined;
  const nestedFileIds = (nested as { fileIds?: unknown }).fileIds;
  if (
    Array.isArray(nestedFileIds) &&
    typeof nestedFileIds[0] === 'string' &&
    nestedFileIds[0].length > 0
  ) {
    return nestedFileIds[0];
  }
  return undefined;
}

interface AnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
  announcementId?: string | null;
}

const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  isOpen,
  onClose,
  announcementId
}) => {
  const { t } = useTranslation(['announcements', 'common', 'events']);
  const isEditMode = Boolean(announcementId);

  const [audience, setAudience] = useState<AudienceValue>(EMPTY_AUDIENCE);
  const [audienceTouched, setAudienceTouched] = useState(false);
  const [createCalendarEvent, setCreateCalendarEvent] = useState(false);
  const [linkedTitle, setLinkedTitle] = useState('');
  const [linkedLocation, setLinkedLocation] = useState('');
  const [linkedIsAllDay, setLinkedIsAllDay] = useState(false);
  const [linkedStartsAt, setLinkedStartsAt] = useState('');
  const [linkedEndsAt, setLinkedEndsAt] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [clearExistingImage, setClearExistingImage] = useState(false);
  const [existingImageFileId, setExistingImageFileId] = useState<string | null>(
    null
  );
  const originalExpiresAtRef = useRef<string | null>(null);
  const [expirationMinTick, setExpirationMinTick] = useState(0);
  const expirationMin = useMemo(() => {
    void expirationMinTick;
    return getMinimumAnnouncementExpirationDatetimeLocal();
  }, [isOpen, expirationMinTick]);

  const refreshExpirationMin = () => {
    setExpirationMinTick((tick) => tick + 1);
  };

  useEffect(() => {
    if (isOpen) {
      refreshExpirationMin();
    }
  }, [isOpen]);

  const { data: detail } = useGetAnnouncementById(
    announcementId || '',
    isEditMode && isOpen
  );

  const { mutateAsync: createAnnouncement, isPending: isCreating } =
    useCreateAnnouncement();
  const { mutateAsync: updateAnnouncement, isPending: isUpdating } =
    useUpdateAnnouncement(announcementId || '');
  const { mutateAsync: uploadAdminFile, isPending: isUploading } =
    useUploadAdminFile();
  const isPending = isCreating || isUpdating || isUploading;

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { errors }
  } = useForm<AnnouncementSchemaType>({
    resolver: yupResolver(
      AnnouncementSchema
    ) as Resolver<AnnouncementSchemaType>,
    defaultValues: {
      title: '',
      body: '',
      priority: 'NORMAL',
      requireAcknowledgement: false,
      expiresAt: null
    }
  });

  const announcementTitle = watch('title');
  const expiresAtValue = watch('expiresAt');

  const showExistingImage =
    Boolean(existingImageFileId) && !clearExistingImage && !imageFile;
  const { url: existingImageUrl, isLoading: isExistingImageLoading } =
    useAnnouncementImageUrl(detail?.imageUrl, showExistingImage);

  const localImagePreviewUrl = useMemo(() => {
    if (!imageFile) return null;
    return URL.createObjectURL(imageFile);
  }, [imageFile]);

  useEffect(() => {
    return () => {
      if (localImagePreviewUrl) URL.revokeObjectURL(localImagePreviewUrl);
    };
  }, [localImagePreviewUrl]);

  const imagePreviewUrl = localImagePreviewUrl || existingImageUrl;

  useEffect(() => {
    if (isEditMode && detail) {
      originalExpiresAtRef.current = detail.expiresAt ?? null;
      reset({
        title: detail.title || '',
        body: detail.body || '',
        priority: detail.priority || 'NORMAL',
        requireAcknowledgement: Boolean(detail.requireAcknowledgement),
        expiresAt: detail.expiresAt ? detail.expiresAt.slice(0, 16) : null
      });
      const targets = detail.targets ?? [];
      setAudience({
        targetAllUsers: Boolean(detail.targetAllUsers),
        userIds: targets
          .filter((item) => item.targetType === 'USER')
          .map((item) => item.targetId),
        roleIds: targets
          .filter((item) => item.targetType === 'ROLE')
          .map((item) => item.targetId),
        groupIds: targets
          .filter((item) => item.targetType === 'GROUP')
          .map((item) => item.targetId)
      });
      setCreateCalendarEvent(false);
      setExistingImageFileId(detail.imageFileId ?? null);
      setClearExistingImage(false);
      setImageFile(null);
    } else if (!isEditMode && isOpen) {
      originalExpiresAtRef.current = null;
      reset({
        title: '',
        body: '',
        priority: 'NORMAL',
        requireAcknowledgement: false,
        expiresAt: null
      });
      setAudience(EMPTY_AUDIENCE);
      setCreateCalendarEvent(false);
      setLinkedTitle('');
      setLinkedLocation('');
      setLinkedIsAllDay(false);
      const start = format(new Date(), "yyyy-MM-dd'T'12:00");
      const end = format(new Date(), "yyyy-MM-dd'T'14:00");
      setLinkedStartsAt(start);
      setLinkedEndsAt(end);
      setExistingImageFileId(null);
      setClearExistingImage(false);
      setImageFile(null);
    }
  }, [detail, isEditMode, isOpen, reset]);

  useEffect(() => {
    if (!isOpen) setAudienceTouched(false);
  }, [isOpen]);

  useEffect(() => {
    if (createCalendarEvent && !linkedTitle && announcementTitle) {
      setLinkedTitle(announcementTitle);
    }
  }, [announcementTitle, createCalendarEvent, linkedTitle]);

  const hasAudience =
    audience.targetAllUsers ||
    audience.userIds.length > 0 ||
    audience.roleIds.length > 0 ||
    audience.groupIds.length > 0;

  const onSubmit = async (data: AnnouncementSchemaType) => {
    setAudienceTouched(true);
    if (!hasAudience) return;

    if (!isEditMode && createCalendarEvent && linkedStartsAt && linkedEndsAt) {
      const startCmp = linkedIsAllDay
        ? linkedStartsAt.slice(0, 10)
        : new Date(linkedStartsAt).getTime();
      const endCmp = linkedIsAllDay
        ? linkedEndsAt.slice(0, 10)
        : new Date(linkedEndsAt).getTime();
      if (endCmp < startCmp) return;
    }

    if (!isEditMode && createCalendarEvent && !linkedTitle.trim()) return;

    if (data.expiresAt) {
      const unchangedExpiredEdit =
        isEditMode &&
        originalExpiresAtRef.current &&
        data.expiresAt === originalExpiresAtRef.current.slice(0, 16);
      if (
        !unchangedExpiredEdit &&
        !isAnnouncementExpirationSelectable(data.expiresAt)
      ) {
        showToast(
          t('form.expiresAtMustBeFuture', {
            defaultValue: 'Expiration must be in the future.'
          }),
          'ERROR'
        );
        return;
      }
    }

    let imageFileId: string | null | undefined = undefined;
    if (imageFile) {
      const formData = new FormData();
      formData.append('relatedEntityType', 'SYSTEM');
      formData.append('documentType', 'Announcement Image');
      formData.append('files', imageFile);
      const uploadResponse = await uploadAdminFile(formData);
      const uploadedId = getUploadedFileIdFromResponse(uploadResponse);
      if (!uploadedId) {
        showToast(
          t('form.imageUploadFailed', {
            defaultValue: 'Image uploaded but no file id was returned.'
          }),
          'ERROR'
        );
        return;
      }
      imageFileId = uploadedId;
    } else if (clearExistingImage) {
      imageFileId = null;
    }

    const payload = {
      title: data.title,
      body: data.body,
      priority: data.priority as AnnouncementPriority,
      requireAcknowledgement: Boolean(data.requireAcknowledgement),
      targetAllUsers: audience.targetAllUsers,
      userIds: audience.targetAllUsers ? [] : audience.userIds,
      roleIds: audience.targetAllUsers ? [] : audience.roleIds,
      groupIds: audience.targetAllUsers ? [] : audience.groupIds,
      expiresAt: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
      ...(imageFileId !== undefined ? { imageFileId } : {}),
      ...(!isEditMode &&
      createCalendarEvent &&
      linkedTitle &&
      linkedStartsAt &&
      linkedEndsAt
        ? {
            linkedEvent: {
              title: linkedTitle,
              location: linkedLocation || undefined,
              isAllDay: linkedIsAllDay,
              // UTC noon preserves the intended calendar day across timezones.
              startsAt: linkedIsAllDay
                ? new Date(
                    `${linkedStartsAt.slice(0, 10)}T12:00:00.000Z`
                  ).toISOString()
                : new Date(linkedStartsAt).toISOString(),
              endsAt: linkedIsAllDay
                ? new Date(
                    `${linkedEndsAt.slice(0, 10)}T12:00:00.000Z`
                  ).toISOString()
                : new Date(linkedEndsAt).toISOString()
            }
          }
        : {})
    };

    try {
      if (isEditMode) {
        await updateAnnouncement(payload);
      } else {
        await createAnnouncement(payload);
      }
      handleClose();
    } catch {
      // Toast handled by mutation wrapper; avoid logging payload (may contain PHI-ish text).
    }
  };

  const handleClose = () => {
    reset();
    setAudience(EMPTY_AUDIENCE);
    setAudienceTouched(false);
    setCreateCalendarEvent(false);
    setImageFile(null);
    setClearExistingImage(false);
    setExistingImageFileId(null);
    onClose();
  };

  const footer = (
    <div className="flex w-full items-center gap-4">
      <Button
        variant="outline"
        title={t('common:buttons.cancel')}
        onClick={handleClose}
        className="w-full rounded-xl font-bold! whitespace-nowrap"
        parentClassName="flex-1"
      />
      <Button
        variant="filled"
        title={isEditMode ? t('updateAnnouncement') : t('createAnnouncement')}
        isLoading={isPending}
        isDisabled={isPending}
        onClick={handleSubmit(onSubmit)}
        className="w-full rounded-xl font-bold! whitespace-nowrap"
        parentClassName="flex-1"
      />
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditMode ? t('editAnnouncement') : t('createNewAnnouncement')}
      footer={footer}
      width="sm"
      className="rounded-20px"
    >
      <div className="flex flex-col gap-5">
        {isEditMode ? (
          <div className="flex flex-wrap items-center gap-2">
            <AnnouncementStatusPill expiresAt={expiresAtValue} />
          </div>
        ) : null}

        <InputField<AnnouncementSchemaType>
          label={t('form.title')}
          placeholder={t('form.titlePlaceholder')}
          isRequired
          register={register}
          name="title"
          type="text"
          error={errors.title?.message}
        />

        <TextArea<AnnouncementSchemaType>
          label={t('form.body')}
          placeholder={t('form.bodyPlaceholder')}
          isRequired
          register={register}
          name="body"
          rows={4}
          error={errors.body?.message}
        />

        <Controller
          name="priority"
          control={control}
          render={({ field }) => (
            <Select
              label={t('form.priority')}
              isRequired
              options={ANNOUNCEMENT_PRIORITY_OPTIONS.map((opt) => ({
                label: t(`priority.${opt.value}`, { defaultValue: opt.label }),
                value: opt.value
              }))}
              value={ANNOUNCEMENT_PRIORITY_OPTIONS.map((opt) => ({
                label: t(`priority.${opt.value}`, { defaultValue: opt.label }),
                value: opt.value
              })).find((opt) => opt.value === field.value)}
              onChange={(val: unknown) =>
                field.onChange(
                  (val as { value: string } | null)?.value || 'NORMAL'
                )
              }
              error={errors.priority?.message}
            />
          )}
        />

        <Controller
          name="requireAcknowledgement"
          control={control}
          render={({ field }) => (
            <label className="flex items-start gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                className="accent-primary mt-0.5"
                checked={Boolean(field.value)}
                onChange={(event) => field.onChange(event.target.checked)}
              />
              <span>
                {t('form.requireAcknowledgement')}
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t('form.requireAcknowledgementHint')}
                </span>
              </span>
            </label>
          )}
        />

        <InputField<AnnouncementSchemaType>
          label={t('form.expiresAt', { defaultValue: 'Expiration' })}
          placeholder={t('form.expiresAtPlaceholder', {
            defaultValue: 'Optional expiration date/time'
          })}
          register={register}
          name="expiresAt"
          type="datetime-local"
          min={expirationMin}
          step={60}
          onFocus={refreshExpirationMin}
          onClick={refreshExpirationMin}
          error={errors.expiresAt?.message}
        />

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-foreground">
            {t('form.image', { defaultValue: 'Carousel image' })}
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setImageFile(file);
              setClearExistingImage(false);
            }}
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-dsp-brand/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-dsp-brand"
          />
          {(imagePreviewUrl ||
            isExistingImageLoading ||
            (existingImageFileId && !clearExistingImage)) && (
            <div className="flex flex-col gap-2">
              {isExistingImageLoading && !localImagePreviewUrl ? (
                <div className="flex h-[72px] w-1/2 items-center justify-center rounded-lg border border-border bg-muted/40 text-xs text-muted-foreground">
                  {t('form.imageLoading', {
                    defaultValue: 'Loading image preview…'
                  })}
                </div>
              ) : imagePreviewUrl ? (
                <img
                  src={imagePreviewUrl}
                  alt={t('form.imagePreviewAlt', {
                    defaultValue: 'Announcement image preview'
                  })}
                  className="h-auto max-h-36 w-1/2 rounded-lg border border-border object-cover"
                />
              ) : existingImageFileId && !clearExistingImage ? (
                <span className="text-xs text-muted-foreground">
                  {t('form.existingImageLoadFailed', {
                    defaultValue:
                      'Image is attached but preview could not be loaded.'
                  })}
                </span>
              ) : null}
              <button
                type="button"
                className="self-start text-xs font-medium text-destructive"
                onClick={() => {
                  setImageFile(null);
                  if (existingImageFileId) setClearExistingImage(true);
                }}
              >
                {t('form.removeImage', { defaultValue: 'Remove image' })}
              </button>
            </div>
          )}
        </div>

        <AudienceSelector
          value={audience}
          onChange={setAudience}
          error={
            audienceTouched && !hasAudience
              ? t('form.audienceRequired')
              : undefined
          }
        />

        {!isEditMode ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                className="accent-primary"
                checked={createCalendarEvent}
                onChange={(e) => setCreateCalendarEvent(e.target.checked)}
              />
              {t('form.createCalendarEvent', {
                defaultValue: 'Also create a calendar event'
              })}
            </label>

            {createCalendarEvent ? (
              <div className="flex flex-col gap-3">
                <InputField
                  label={t('events:form.title')}
                  type="text"
                  value={linkedTitle}
                  onChange={(e) => setLinkedTitle(e.target.value)}
                  isRequired
                />
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="accent-primary"
                    checked={linkedIsAllDay}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setLinkedIsAllDay(next);
                      if (next) {
                        setLinkedStartsAt(linkedStartsAt.slice(0, 10));
                        setLinkedEndsAt(
                          linkedEndsAt.slice(0, 10) ||
                            linkedStartsAt.slice(0, 10)
                        );
                      } else {
                        setLinkedStartsAt(
                          linkedStartsAt.length === 10
                            ? `${linkedStartsAt}T12:00`
                            : linkedStartsAt
                        );
                        setLinkedEndsAt(
                          linkedEndsAt.length === 10
                            ? `${linkedEndsAt}T14:00`
                            : linkedEndsAt
                        );
                      }
                    }}
                  />
                  {t('events:form.allDay')}
                </label>
                <InputField
                  label={t('events:form.startsAt')}
                  type={linkedIsAllDay ? 'date' : 'datetime-local'}
                  value={linkedStartsAt}
                  onChange={(e) => setLinkedStartsAt(e.target.value)}
                  isRequired
                />
                <InputField
                  label={t('events:form.endsAt')}
                  type={linkedIsAllDay ? 'date' : 'datetime-local'}
                  value={linkedEndsAt}
                  onChange={(e) => setLinkedEndsAt(e.target.value)}
                  isRequired
                />
                <InputField
                  label={t('events:form.location')}
                  type="text"
                  value={linkedLocation}
                  onChange={(e) => setLinkedLocation(e.target.value)}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Modal>
  );
};

export default AnnouncementModal;
