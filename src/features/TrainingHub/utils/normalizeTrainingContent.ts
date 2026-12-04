import type {
  TrainingContentDTO,
  TrainingContentType,
  TrainingMediaDTO
} from '@api/types/trainingHub.dto';

const CONTENT_TYPES: ReadonlySet<TrainingContentType> = new Set([
  'VIDEO',
  'SELF_GUIDED',
  'SOP_GUIDE',
  'QUICK_RESOURCE'
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * Learner catalog / recent rows the Training Hub can render (#1057).
 *
 * The landing page reads `items`, `recent`, `contentType`, `title` and
 * `contentUpdatedAt` straight off the API payload. A payload of another shape
 * (an envelope instead of a list, `null` rows, a row without an id or with an
 * unknown content type) used to throw during render and blank `/training`.
 * This keeps only rows the page can show and fills the string fields it
 * formats, so an odd payload degrades to fewer cards instead of a crash.
 */
export function toTrainingContentList(value: unknown): TrainingContentDTO[] {
  const list = Array.isArray(value)
    ? value
    : isRecord(value) && Array.isArray(value.items)
      ? value.items
      : [];

  const rows: TrainingContentDTO[] = [];
  for (const row of list) {
    if (!isRecord(row)) continue;
    const id = row.id;
    if ((typeof id !== 'string' && typeof id !== 'number') || id === '') {
      continue;
    }
    const contentType = row.contentType as TrainingContentType;
    if (!CONTENT_TYPES.has(contentType)) continue;
    rows.push({
      ...(row as unknown as TrainingContentDTO),
      id: String(id),
      contentType,
      title: typeof row.title === 'string' ? row.title : '',
      contentUpdatedAt:
        typeof row.contentUpdatedAt === 'string' ? row.contentUpdatedAt : '',
      launchPath: typeof row.launchPath === 'string' ? row.launchPath : null
    });
  }
  return rows;
}

const optionalString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value : null;

/**
 * Learner detail the video / resource page can render (#1108), or null.
 *
 * `/training/videos/:id` read `title`, `shortDescription`, `ownerName`,
 * `category`, `contentUpdatedAt` and the media URLs straight off the API
 * payload; a value of another type (a numeric or object `contentUpdatedAt`,
 * a `null` row, a row without an id) threw while rendering and left the
 * page blank. This keeps the payload's own values where they have the
 * expected type and fills safe defaults otherwise, so an odd payload shows
 * the video (or the "Content unavailable" state) instead of a crash.
 */
export function toTrainingContentDetail(
  value: unknown
): TrainingContentDTO | null {
  if (!isRecord(value)) return null;
  const id = value.id;
  if ((typeof id !== 'string' && typeof id !== 'number') || id === '') {
    return null;
  }
  const text = (field: unknown): string =>
    typeof field === 'string' ? field : '';
  return {
    ...(value as unknown as TrainingContentDTO),
    id: String(id),
    contentType: CONTENT_TYPES.has(value.contentType as TrainingContentType)
      ? (value.contentType as TrainingContentType)
      : 'VIDEO',
    category: (typeof value.category === 'string'
      ? value.category
      : '') as TrainingContentDTO['category'],
    title: text(value.title),
    shortDescription: text(value.shortDescription),
    ownerName: text(value.ownerName),
    contentUpdatedAt: text(value.contentUpdatedAt),
    launchPath: optionalString(value.launchPath),
    externalUrl: optionalString(value.externalUrl),
    mediaUrl: optionalString(value.mediaUrl),
    captionsUrl: optionalString(value.captionsUrl),
    mediaMimeType: optionalString(value.mediaMimeType)
  };
}

/** Media payload with only string URLs kept, or null when it is not one. */
export function toTrainingMedia(value: unknown): TrainingMediaDTO | null {
  if (!isRecord(value)) return null;
  return {
    ...(value as unknown as TrainingMediaDTO),
    url: optionalString(value.url),
    captionsUrl: optionalString(value.captionsUrl),
    downloadUrl: optionalString(value.downloadUrl),
    mimeType: optionalString(value.mimeType),
    filename: optionalString(value.filename),
    externalUrl: optionalString(value.externalUrl)
  };
}

/** `YYYY-MM-DD` part of `contentUpdatedAt`, or '' when it is missing. */
export const trainingUpdatedDay = (
  item: Pick<TrainingContentDTO, 'contentUpdatedAt'>
): string =>
  typeof item?.contentUpdatedAt === 'string'
    ? item.contentUpdatedAt.slice(0, 10)
    : '';
