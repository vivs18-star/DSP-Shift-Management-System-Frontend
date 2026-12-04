import { toTrustedVideoEmbedUrl } from '@/lib/releaseVideo';

import type { ReleaseVideoSource } from '@/schema/releaseUpdateSchema';
import type {
  ReleaseDTO,
  ReleaseUpdateDTO
} from '@api/types/release-update.dto';

export type ReleasePreviewFormUpdate = {
  id?: string;
  title?: string | null;
  summary?: string | null;
  category?: string | null;
  module?: string | null;
  videoSource?: ReleaseVideoSource | null;
  videoUrl?: string | null;
  embedCode?: string | null;
  docsUrl?: string | null;
};

export type ReleasePreviewFormValues = {
  version?: string | null;
  title?: string | null;
  releasedAt?: string | null;
  updates?: ReleasePreviewFormUpdate[] | null;
};

export type ReleasePreviewUpdateMeta = {
  /** useFieldArray key; used as the preview id of unsaved rows. */
  fieldKey: string;
  /** A video file picked for this row but not uploaded yet. */
  selectedVideo?: File;
  /** The saved row has an uploaded video that was not removed. */
  hasExistingUpload: boolean;
};

export const PREVIEW_UPDATE_ID_PREFIX = 'preview-';

/**
 * Builds the learner-facing release from the current (possibly unsaved)
 * form values so the preview renders exactly what learners will see.
 * Rows are marked unseen so the "New" pill shows the way it does on first view.
 */
export const buildReleasePreview = (
  values: ReleasePreviewFormValues,
  meta: ReleasePreviewUpdateMeta[],
  releaseId?: string | null
): { release: ReleaseDTO; filesById: Record<string, File> } => {
  const filesById: Record<string, File> = {};
  const id = releaseId || `${PREVIEW_UPDATE_ID_PREFIX}release`;
  const releasedAt = values.releasedAt
    ? new Date(`${values.releasedAt.slice(0, 10)}T12:00:00`).toISOString()
    : new Date().toISOString();

  const updates: ReleaseUpdateDTO[] = (values.updates ?? []).map(
    (update, index) => {
      const rowMeta = meta[index];
      const updateId =
        update.id ||
        `${PREVIEW_UPDATE_ID_PREFIX}${rowMeta?.fieldKey ?? String(index)}`;
      const source = update.videoSource ?? 'none';
      let videoUrl: string | null = null;
      let videoUploaded = false;

      if (source === 'url') {
        videoUrl = update.videoUrl?.trim() || null;
      } else if (source === 'embed') {
        videoUrl = toTrustedVideoEmbedUrl(update.embedCode ?? '') || null;
      } else if (source === 'upload') {
        if (rowMeta?.selectedVideo) {
          filesById[updateId] = rowMeta.selectedVideo;
          videoUploaded = true;
        } else if (rowMeta?.hasExistingUpload && update.id) {
          videoUploaded = true;
        }
      }

      return {
        id: updateId,
        releaseId: id,
        featureKey: '',
        title: update.title?.trim() || 'Untitled update',
        summary: update.summary ?? '',
        category: update.category || 'New Feature',
        module: update.module?.trim() || null,
        videoUrl,
        hasVideo: videoUploaded || Boolean(videoUrl),
        videoUploaded,
        docsUrl: update.docsUrl?.trim() || null,
        sortOrder: index,
        viewed: false,
        watched: false
      };
    }
  );

  return {
    release: {
      id,
      version: values.version?.trim() || '0.0.0',
      title: values.title?.trim() || null,
      releasedAt,
      updates
    },
    filesById
  };
};
