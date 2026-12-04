import { useEffect, useMemo, useState } from 'react';

import {
  useCreateTrainingContent,
  useGetTrainingHubAdminDetail,
  useGetTrainingHubPreviewMedia,
  useUpdateTrainingContent,
  useUploadTrainingAsset
} from '@api/trainingHub';
import { USER_ROLE } from '@api/types/user.dto';
import { handleAxiosError } from '@helper/index';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';

import { isValidTrainingExternalUrl } from '../utils/externalUrl';
import {
  TRAINING_CONTENT_CATEGORIES,
  TRAINING_CONTENT_TYPES,
  TRAINING_HUB_AUDIENCE_OPTIONS,
  formatUserName,
  splitCsv
} from '../utils/trainingHubShared';
import {
  buildTrainingPreviewItem,
  buildTrainingPreviewMedia
} from '../utils/trainingPreview';

import TrainingPreviewOverlay from './TrainingPreviewOverlay';

import type {
  TrainingContentCategory,
  TrainingContentType,
  UpsertTrainingContentPayload
} from '@api/types/trainingHub.dto';

type Props = {
  isOpen: boolean;
  contentId: string | null;
  onClose: () => void;
};

type FormState = {
  contentType: TrainingContentType;
  category: TrainingContentCategory;
  title: string;
  shortDescription: string;
  ownerName: string;
  audienceRoles: string[];
  keywords: string;
  durationSeconds: string;
  launchPath: string;
  externalUrl: string;
  allowDownload: boolean;
};

const initialForm: FormState = {
  contentType: 'VIDEO',
  category: 'PLATFORM_BASICS',
  title: '',
  shortDescription: '',
  ownerName: '',
  audienceRoles: [USER_ROLE.DSP],
  keywords: '',
  durationSeconds: '',
  launchPath: '/training/dsp?mode=full',
  externalUrl: '',
  allowDownload: true
};

const VIDEO_ACCEPT =
  'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v';
const DOCUMENT_ACCEPT =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf,image/jpeg,image/png';
const CAPTION_ACCEPT = '.vtt,.srt,text/vtt';

/** Local object URL for a picked (not yet uploaded) file; revoked on change. */
const useObjectUrl = (file: File | null) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
};

const TrainingContentModal = ({ isOpen, contentId, onClose }: Props) => {
  const { t } = useTranslation(['trainingHub', 'common']);
  const isEdit = Boolean(contentId);
  const [form, setForm] = useState<FormState>(initialForm);
  const [pendingAsset, setPendingAsset] = useState<File | null>(null);
  const [pendingCaption, setPendingCaption] = useState<File | null>(null);
  const [createdContentId, setCreatedContentId] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const activeId = contentId ?? createdContentId ?? '';
  const needsFile =
    form.contentType === 'VIDEO' ||
    form.contentType === 'SOP_GUIDE' ||
    form.contentType === 'QUICK_RESOURCE';
  const { data: detail } = useGetTrainingHubAdminDetail(
    activeId,
    Boolean(activeId)
  );
  // The preview endpoint 404s when the saved record has neither an uploaded
  // asset nor an external URL, so only ask when there is something to sign.
  const savedHasMedia = Boolean(detail?.assetFileId || detail?.externalUrl);
  const { data: savedPreviewMedia, isFetching: isPreviewMediaLoading } =
    useGetTrainingHubPreviewMedia(
      activeId,
      isPreviewOpen && needsFile && savedHasMedia
    );
  const pendingAssetUrl = useObjectUrl(isPreviewOpen ? pendingAsset : null);
  const pendingCaptionUrl = useObjectUrl(
    isPreviewOpen && form.contentType === 'VIDEO' ? pendingCaption : null
  );
  const { mutateAsync: createContent, isPending: isCreating } =
    useCreateTrainingContent();
  const { mutateAsync: updateContent, isPending: isUpdating } =
    useUpdateTrainingContent(activeId);
  const { mutateAsync: uploadAsset, isPending: isUploading } =
    useUploadTrainingAsset();

  // Check 8 / FE-14: same rule as the API DTO (https only, <= 2000 chars).
  const externalUrlError =
    needsFile && !isValidTrainingExternalUrl(form.externalUrl)
      ? t('form.externalUrlInvalid')
      : undefined;

  useEffect(() => {
    if (!isOpen) {
      setForm(initialForm);
      setPendingAsset(null);
      setPendingCaption(null);
      setCreatedContentId(null);
      setIsPreviewOpen(false);
      return;
    }
    if (detail && contentId) {
      setForm({
        contentType: detail.contentType,
        category: detail.category,
        title: detail.title,
        shortDescription: detail.shortDescription,
        ownerName: detail.ownerName,
        audienceRoles:
          detail.audienceRoles?.length > 0
            ? detail.audienceRoles.map((role) => role.toUpperCase())
            : [USER_ROLE.DSP],
        keywords: (detail.keywords ?? []).join(', '),
        durationSeconds:
          detail.durationSeconds != null ? String(detail.durationSeconds) : '',
        launchPath: detail.launchPath ?? '/training/dsp?mode=full',
        externalUrl: detail.externalUrl ?? '',
        allowDownload: detail.allowDownload
      });
      setPendingAsset(null);
      setPendingCaption(null);
    }
  }, [contentId, detail, isOpen]);

  const typeOptions = useMemo(
    () =>
      TRAINING_CONTENT_TYPES.map((value) => ({
        label: t(`types.${value}`),
        value
      })),
    [t]
  );
  const categoryOptions = useMemo(
    () =>
      TRAINING_CONTENT_CATEGORIES.map((value) => ({
        label: t(`categories.${value}`),
        value
      })),
    [t]
  );
  const audienceOptions = useMemo(
    () =>
      TRAINING_HUB_AUDIENCE_OPTIONS.map((opt) => ({
        value: opt.value,
        label: t(`audienceRoles.${opt.value}`, { defaultValue: opt.label })
      })),
    [t]
  );
  const selectedAudience = useMemo(
    () =>
      audienceOptions.filter((opt) => form.audienceRoles.includes(opt.value)),
    [audienceOptions, form.audienceRoles]
  );

  const toPayload = (): UpsertTrainingContentPayload => ({
    contentType: form.contentType,
    category: form.category,
    title: form.title.trim(),
    shortDescription: form.shortDescription.trim(),
    ownerName: form.ownerName.trim(),
    audienceRoles: form.audienceRoles.map((role) => role.toUpperCase()),
    keywords: splitCsv(form.keywords),
    durationSeconds: form.durationSeconds
      ? Number.parseInt(form.durationSeconds, 10)
      : null,
    launchPath:
      form.contentType === 'SELF_GUIDED'
        ? form.launchPath.trim() || '/training/dsp?mode=full'
        : form.launchPath.trim() || null,
    externalUrl: needsFile ? form.externalUrl.trim() || null : null,
    allowDownload: needsFile ? form.allowDownload : false
  });

  const handleSave = async () => {
    try {
      if (
        !form.title.trim() ||
        !form.shortDescription.trim() ||
        !form.ownerName.trim()
      ) {
        showToast(
          t('common:requiredFields', {
            defaultValue: 'Please fill required fields'
          }),
          'ERROR'
        );
        return;
      }
      if (form.audienceRoles.length === 0) {
        showToast(t('form.audienceRequired'), 'ERROR');
        return;
      }
      if (externalUrlError) {
        showToast(externalUrlError, 'ERROR');
        return;
      }

      let contentIdForUpload = activeId;
      if (activeId) {
        await updateContent(toPayload());
      } else {
        const created = await createContent(toPayload());
        contentIdForUpload = created.data.id;
        if (!contentIdForUpload) {
          throw new Error('Created content id missing');
        }
        setCreatedContentId(contentIdForUpload);
      }

      if (needsFile && contentIdForUpload) {
        if (pendingAsset) {
          await uploadAsset({
            id: contentIdForUpload,
            file: pendingAsset,
            kind: 'asset'
          });
          setPendingAsset(null);
        }
        if (pendingCaption && form.contentType === 'VIDEO') {
          await uploadAsset({
            id: contentIdForUpload,
            file: pendingCaption,
            kind: 'caption'
          });
          setPendingCaption(null);
        }
      }

      showToast(t('actions.save'), 'SUCCESS');
      onClose();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    kind: 'asset' | 'caption'
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    // Create flow: queue file and upload on Save.
    if (!activeId) {
      if (kind === 'caption') {
        setPendingCaption(file);
      } else {
        setPendingAsset(file);
      }
      return;
    }

    // Edit flow: upload immediately.
    try {
      await uploadAsset({ id: activeId, file, kind });
      showToast(
        kind === 'caption'
          ? t('actions.uploadCaption')
          : t('form.uploadSuccessPublish'),
        'SUCCESS'
      );
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const assetAccept =
    form.contentType === 'VIDEO' ? VIDEO_ACCEPT : DOCUMENT_ACCEPT;
  const hasAsset = Boolean(
    detail?.assetFileId || detail?.mediaFilename || pendingAsset
  );
  const hasCaptions = Boolean(
    detail?.captionFileId || detail?.captionsUrl || pendingCaption
  );
  const hasExternal = Boolean(form.externalUrl.trim() || detail?.externalUrl);
  const publishReady =
    form.contentType === 'SELF_GUIDED' || hasAsset || hasExternal;
  const isBusy = isCreating || isUpdating || isUploading;

  const previewPayload = isPreviewOpen ? toPayload() : null;
  const previewMedia = previewPayload
    ? needsFile
      ? buildTrainingPreviewMedia({
          savedMedia: savedPreviewMedia,
          savedHasAsset: Boolean(detail?.assetFileId),
          pendingAsset:
            pendingAsset && pendingAssetUrl
              ? { file: pendingAsset, url: pendingAssetUrl }
              : null,
          pendingCaption:
            pendingCaption && pendingCaptionUrl
              ? { file: pendingCaption, url: pendingCaptionUrl }
              : null,
          externalUrl: previewPayload.externalUrl ?? null,
          allowDownload: previewPayload.allowDownload ?? false
        })
      : null
    : null;
  const previewItem = previewPayload
    ? buildTrainingPreviewItem(previewPayload, detail, previewMedia)
    : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? t('form.editTitle') : t('form.createTitle')}
      width="lg"
    >
      <div className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto p-1">
        <Select
          label={t('form.contentType')}
          options={typeOptions}
          value={
            typeOptions.find((opt) => opt.value === form.contentType) ?? null
          }
          onChange={(option) => {
            const nextType =
              ((option as { value?: string } | null)
                ?.value as TrainingContentType) || 'VIDEO';
            setForm((prev) => ({
              ...prev,
              contentType: nextType
            }));
            setPendingAsset(null);
            setPendingCaption(null);
          }}
          isDisabled={Boolean(activeId)}
        />
        <Select
          label={t('form.category')}
          options={categoryOptions}
          value={
            categoryOptions.find((opt) => opt.value === form.category) ?? null
          }
          onChange={(option) =>
            setForm((prev) => ({
              ...prev,
              category:
                ((option as { value?: string } | null)
                  ?.value as TrainingContentCategory) || 'PLATFORM_BASICS'
            }))
          }
        />
        <InputField
          type="text"
          label={t('form.title')}
          value={form.title}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, title: e.target.value }))
          }
          isRequired
        />
        <TextArea
          label={t('form.shortDescription')}
          value={form.shortDescription}
          rows={3}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, shortDescription: e.target.value }))
          }
          isRequired
        />
        <InputField
          type="text"
          label={t('form.ownerName')}
          value={form.ownerName}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, ownerName: e.target.value }))
          }
          isRequired
        />
        <Select
          label={t('form.audienceRoles')}
          options={audienceOptions}
          isMulti
          isClearable
          value={selectedAudience}
          onChange={(val) =>
            setForm((prev) => ({
              ...prev,
              audienceRoles: ((val as OptionTypeGlobal[] | null) ?? []).map(
                (opt) => opt.value
              )
            }))
          }
          placeholder={t('form.audiencePlaceholder')}
          isRequired
        />
        <p className="-mt-1 text-xs text-muted-foreground">
          {t('form.audienceHint')}
        </p>
        <InputField
          type="text"
          label={t('form.keywords')}
          value={form.keywords}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, keywords: e.target.value }))
          }
        />

        {form.contentType === 'VIDEO' ? (
          <InputField
            label={t('form.durationSeconds')}
            type="number"
            value={form.durationSeconds}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, durationSeconds: e.target.value }))
            }
          />
        ) : null}

        {form.contentType === 'SELF_GUIDED' ? (
          <>
            <InputField
              type="text"
              label={t('form.launchPath')}
              value={form.launchPath}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, launchPath: e.target.value }))
              }
            />
            <p className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
              {t('form.selfGuidedHint')}
            </p>
          </>
        ) : null}

        {needsFile ? (
          <>
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-sm font-semibold text-foreground">
                {form.contentType === 'VIDEO'
                  ? t('form.videoFileSection')
                  : t('form.resourceFileSection')}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {activeId
                  ? form.contentType === 'VIDEO'
                    ? t('form.videoAssetHint')
                    : t('form.resourceAssetHint')
                  : t('form.saveDraftFirst')}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('form.maxUploadSize')}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground">
                  {isUploading
                    ? t('form.uploading')
                    : form.contentType === 'VIDEO'
                      ? t('actions.uploadVideo')
                      : t('actions.uploadAsset')}
                  <input
                    type="file"
                    accept={assetAccept}
                    className="hidden"
                    onChange={(e) => void handleUpload(e, 'asset')}
                    disabled={isBusy}
                  />
                </label>
                {form.contentType === 'VIDEO' ? (
                  <label className="inline-flex cursor-pointer items-center rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground">
                    {t('actions.uploadCaption')}
                    <input
                      type="file"
                      accept={CAPTION_ACCEPT}
                      className="hidden"
                      onChange={(e) => void handleUpload(e, 'caption')}
                      disabled={isBusy}
                    />
                  </label>
                ) : null}
              </div>

              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                {pendingAsset ? (
                  <p className="flex flex-wrap items-center gap-2">
                    <span>
                      {t('form.pendingFile', { name: pendingAsset.name })}
                    </span>
                    <button
                      type="button"
                      className="cursor-pointer font-semibold text-dsp-hub-link hover:underline"
                      onClick={() => setPendingAsset(null)}
                    >
                      {t('form.clearPendingFile')}
                    </button>
                  </p>
                ) : hasAsset ? (
                  <p>
                    {t('form.currentAsset')}:{' '}
                    <span className="font-medium text-foreground">
                      {detail?.mediaFilename || t('form.fileAttached')}
                    </span>
                  </p>
                ) : null}
                {pendingCaption ? (
                  <p className="flex flex-wrap items-center gap-2">
                    <span>
                      {t('form.pendingFile', { name: pendingCaption.name })}
                    </span>
                    <button
                      type="button"
                      className="cursor-pointer font-semibold text-dsp-hub-link hover:underline"
                      onClick={() => setPendingCaption(null)}
                    >
                      {t('form.clearPendingFile')}
                    </button>
                  </p>
                ) : hasCaptions ? (
                  <p>
                    {t('form.currentCaptions')}:{' '}
                    <span className="font-medium text-foreground">
                      {t('form.fileAttached')}
                    </span>
                  </p>
                ) : null}
                {!publishReady ? (
                  <p className="font-medium text-amber-800 dark:text-amber-200">
                    {t('form.publishRequiresFile')}
                  </p>
                ) : detail?.status === 'DRAFT' ? (
                  <p className="font-medium text-amber-800 dark:text-amber-200">
                    {t('form.publishRequiredForLearners')}
                  </p>
                ) : null}
              </div>
            </div>

            <InputField
              type="url"
              label={t('form.externalUrlOptional')}
              value={form.externalUrl}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, externalUrl: e.target.value }))
              }
              placeholder="https://"
              error={externalUrlError}
            />
            <p className="-mt-1 text-xs text-muted-foreground">
              {t('form.externalUrlHint')}
            </p>
            <CheckboxField
              id="training-hub-allow-download"
              label={t('form.allowDownload')}
              isChecked={form.allowDownload}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  allowDownload: e.target.checked
                }))
              }
              labelClass="text-sm font-medium text-foreground"
              parentClassName="items-center"
            />
          </>
        ) : null}

        {detail ? (
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
            <p className="mb-1 font-semibold text-foreground">
              {t('form.audit')}
            </p>
            <p>
              {t('form.createdBy')}: {formatUserName(detail.createdBy)}
              {detail.createdAt
                ? ` · ${new Date(detail.createdAt).toLocaleString()}`
                : ''}
            </p>
            <p>
              {t('form.updatedBy')}: {formatUserName(detail.updatedBy)}
              {detail.contentUpdatedAt
                ? ` · ${new Date(detail.contentUpdatedAt).toLocaleString()}`
                : ''}
            </p>
            <p>
              {t('form.publishedBy')}: {formatUserName(detail.publishedBy)}
              {detail.publishedAt
                ? ` · ${new Date(detail.publishedAt).toLocaleString()}`
                : ''}
            </p>
          </div>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            title={t('actions.cancel')}
            onClick={onClose}
            className="cursor-pointer"
          />
          <Button
            type="button"
            variant="outline"
            title={t('actions.preview')}
            onClick={() => setIsPreviewOpen(true)}
            isDisabled={isBusy}
            className="cursor-pointer"
          />
          <Button
            type="button"
            variant="filled"
            title={t('actions.save')}
            onClick={() => void handleSave()}
            isDisabled={isBusy}
            isLoading={isBusy}
            className="cursor-pointer"
          />
        </div>
        {previewItem ? (
          <TrainingPreviewOverlay
            isOpen={isPreviewOpen}
            onBack={() => setIsPreviewOpen(false)}
            item={previewItem}
            media={previewMedia}
            isMediaLoading={isPreviewMediaLoading}
          />
        ) : null}
      </div>
    </Modal>
  );
};

export default TrainingContentModal;
