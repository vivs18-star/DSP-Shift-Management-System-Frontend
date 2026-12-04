import type {
  TrainingContentDTO,
  TrainingMediaDTO,
  UpsertTrainingContentPayload
} from '@api/types/trainingHub.dto';

/** A file picked in the form but not uploaded yet, with its local object URL. */
export type PendingPreviewFile = {
  file: File;
  url: string;
};

type MediaInput = {
  /** Response of GET /training-hub/:id/preview-media for the saved content. */
  savedMedia?: TrainingMediaDTO | null;
  /** The saved content has an uploaded asset file (preview-media url is that file). */
  savedHasAsset: boolean;
  pendingAsset?: PendingPreviewFile | null;
  pendingCaption?: PendingPreviewFile | null;
  /** Current (possibly unsaved) form values. */
  externalUrl: string | null;
  allowDownload: boolean;
};

/**
 * Media the learner pages would get once the form is saved: a newly picked
 * file wins over the saved upload, the saved upload wins over the external URL
 * (the backend resolves `asset ?? externalUrl` the same way), and the external
 * URL comes from the form so unsaved edits show up.
 */
export const buildTrainingPreviewMedia = ({
  savedMedia,
  savedHasAsset,
  pendingAsset,
  pendingCaption,
  externalUrl,
  allowDownload
}: MediaInput): TrainingMediaDTO | null => {
  const savedAssetUrl = savedHasAsset ? (savedMedia?.url ?? null) : null;
  const url = pendingAsset?.url ?? savedAssetUrl ?? externalUrl ?? null;
  const captionsUrl = pendingCaption?.url ?? savedMedia?.captionsUrl ?? null;
  if (!url && !captionsUrl) return null;

  const mimeType = pendingAsset
    ? pendingAsset.file.type || null
    : savedAssetUrl
      ? (savedMedia?.mimeType ?? null)
      : null;
  const filename = pendingAsset
    ? pendingAsset.file.name
    : savedAssetUrl
      ? (savedMedia?.filename ?? null)
      : null;

  return {
    url,
    captionsUrl,
    downloadUrl: allowDownload ? url : null,
    mimeType,
    filename,
    allowDownload,
    externalUrl,
    expiresAt: savedMedia?.expiresAt ?? new Date().toISOString()
  };
};

/**
 * The learner-facing item built from the current form values over the saved
 * record, so the preview shows unsaved edits exactly as learners will see them.
 */
export const buildTrainingPreviewItem = (
  payload: UpsertTrainingContentPayload,
  detail?: TrainingContentDTO | null,
  media?: TrainingMediaDTO | null,
  now: string = new Date().toISOString()
): TrainingContentDTO => ({
  id: detail?.id ?? 'preview',
  orgId: detail?.orgId ?? '',
  contentType: payload.contentType,
  category: payload.category,
  title: payload.title,
  shortDescription: payload.shortDescription,
  audienceRoles: payload.audienceRoles ?? [],
  ownerName: payload.ownerName,
  keywords: payload.keywords ?? [],
  status: detail?.status ?? 'DRAFT',
  durationSeconds: payload.durationSeconds ?? null,
  launchPath: payload.launchPath ?? null,
  assetFileId: detail?.assetFileId ?? null,
  captionFileId: detail?.captionFileId ?? null,
  externalUrl: payload.externalUrl ?? null,
  allowDownload: payload.allowDownload ?? false,
  publishedAt: detail?.publishedAt ?? null,
  contentUpdatedAt: now,
  createdAt: detail?.createdAt ?? now,
  updatedAt: now,
  createdBy: detail?.createdBy ?? null,
  updatedBy: detail?.updatedBy ?? null,
  publishedBy: detail?.publishedBy ?? null,
  mediaUrl: media?.url ?? null,
  captionsUrl: media?.captionsUrl ?? null,
  downloadUrl: media?.downloadUrl ?? null,
  mediaMimeType: media?.mimeType ?? null,
  mediaFilename: media?.filename ?? null
});

/** The learner CTA label key (trainingHubLearner namespace) for a content type. */
export const trainingPreviewCtaKey = (
  contentType: TrainingContentDTO['contentType']
) => {
  if (contentType === 'VIDEO') return 'actions.watch';
  if (contentType === 'SELF_GUIDED') return 'actions.start';
  return 'actions.open';
};
