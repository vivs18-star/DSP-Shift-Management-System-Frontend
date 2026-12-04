import { getCurrentDateISO } from '@helper/dateUtils';
import { isAxiosError } from 'axios';

import type {
  CarePlanDocumentAnchor,
  CarePlanDocumentLink,
  CarePlanDocumentLinkType
} from '@api/types/carePlanDocumentLink.dto';
import type { ClientChecklistSuggestionDTO } from '@api/types/clientChecklistSuggestion.dto';
import type { FileListRowDTO } from '@api/types/file.dto';
import type { CarePlanItemFormRow } from '@features/admin/Clients/components/CarePlanFrequencyEditor';

export type ChecklistSourceDocumentOption = {
  id: string;
  label: string;
};

export const HIGH_CONFIDENCE_THRESHOLD = 0.8;

export const CLIENT_CHECKLIST_CATEGORY_COLORS: Record<string, string> = {
  DESIRED_OUTCOMES_GOALS: '#BFDBFE',
  SUPPORT_NEEDS_ADL_IADL: '#FFD6F5',
  CHECKLIST: '#DCFCE7'
};

export type ClientChecklistSuggestionDraft = ClientChecklistSuggestionDTO & {
  reviewId: string;
  selected: boolean;
  /** Highlight link confirmed by the reviewer; applied with the item. */
  documentLink: CarePlanDocumentLink | null;
};

type GeneratedCarePlanFormRow = CarePlanItemFormRow & {
  commentRequired: boolean;
  timeRequired: boolean;
  category: string;
  categoryColor: string;
  frequency: string;
};

const labelKey = (label: string): string => label.trim().toLocaleLowerCase();

function isExtractableDocument(file: FileListRowDTO): boolean {
  const mime = (file.mimeType ?? '').toLowerCase();
  const name = (file.originalFilename ?? '').toLowerCase();
  return (
    mime.includes('pdf') ||
    mime.includes('wordprocessingml') ||
    name.endsWith('.pdf') ||
    name.endsWith('.docx')
  );
}

function isExpiredDocument(file: FileListRowDTO, todayIso: string): boolean {
  const expiresAt = file.expiresAt ?? file.expirationDate;
  return Boolean(expiresAt && expiresAt < todayIso);
}

function isPdfFile(file: FileListRowDTO): boolean {
  const mime = (file.mimeType ?? '').toLowerCase();
  if (mime.includes('pdf')) return true;
  return (file.originalFilename ?? '').toLowerCase().endsWith('.pdf');
}

export function resolveClientFileCategory(
  file: FileListRowDTO | undefined,
  originalCategoryByTypeId?: ReadonlyMap<string, string>
): string {
  if (!file) return '';
  return (
    (file.clientFileTypeId
      ? originalCategoryByTypeId?.get(file.clientFileTypeId)
      : null) ??
    file.documentType ??
    ''
  ).trim();
}

/** PDF highlight review is supported for any checklist source document category. */
export function isReviewableChecklistSourcePdf(
  file: FileListRowDTO | undefined
): boolean {
  return Boolean(file && isPdfFile(file));
}

export function resolveChecklistEvidenceLinkType(
  sourceCategory: string
): CarePlanDocumentLinkType {
  if (sourceCategory.trim().toLowerCase() === 'care plan') {
    return 'CARE_PLAN';
  }
  return 'RISK_PLAN';
}

export function listChecklistSourceDocuments(
  files: FileListRowDTO[],
  originalCategoryByTypeId?: ReadonlyMap<string, string>,
  displayCategoryByTypeId?: ReadonlyMap<string, string>,
  todayIso: string = getCurrentDateISO()
): ChecklistSourceDocumentOption[] {
  return files
    .filter(
      (file) =>
        isExtractableDocument(file) && !isExpiredDocument(file, todayIso)
    )
    .map((file) => {
      const display =
        (file.clientFileTypeId
          ? (displayCategoryByTypeId?.get(file.clientFileTypeId) ??
            originalCategoryByTypeId?.get(file.clientFileTypeId))
          : null) ??
        file.documentType ??
        'Document';
      return {
        id: file.id,
        label: `${file.originalFilename} (${display})`
      };
    });
}

/** Build the PDF highlight link stored on a reviewed checklist suggestion. */
export function buildChecklistEvidenceDocumentLink(
  fileId: string,
  filename: string,
  sourceCategory: string,
  anchor: CarePlanDocumentAnchor,
  adminNotes?: string
): CarePlanDocumentLink {
  const notes = adminNotes?.trim();
  const linkType = resolveChecklistEvidenceLinkType(sourceCategory);
  const trimmedName = filename.trim();
  const documentTitle =
    trimmedName ||
    (linkType === 'CARE_PLAN'
      ? 'Care Supports'
      : sourceCategory.trim() || 'Document');
  return {
    type: linkType,
    fileId,
    anchor,
    ...(notes ? { adminNotes: notes } : {}),
    documentTitle
  };
}

export function createClientChecklistSuggestionDrafts(
  suggestions: ClientChecklistSuggestionDTO[]
): ClientChecklistSuggestionDraft[] {
  return suggestions.map((suggestion, index) => ({
    ...suggestion,
    reviewId: `${suggestion.sourceFileId}-${index}`,
    selected: suggestion.confidence >= HIGH_CONFIDENCE_THRESHOLD,
    documentLink: null
  }));
}

export function mapSelectedClientChecklistSuggestions(
  drafts: ClientChecklistSuggestionDraft[],
  existingItems: Pick<CarePlanItemFormRow, 'label'>[],
  idFactory: () => string = () => crypto.randomUUID(),
  categoryColorByKey?: ReadonlyMap<string, string>
): { rows: GeneratedCarePlanFormRow[]; duplicateCount: number } {
  const knownLabels = new Set(
    existingItems.map((item) => labelKey(item.label))
  );
  const rows: GeneratedCarePlanFormRow[] = [];
  let duplicateCount = 0;

  drafts
    .filter((draft) => draft.selected && draft.label.trim())
    .forEach((draft) => {
      const key = labelKey(draft.label);
      if (knownLabels.has(key)) {
        duplicateCount += 1;
        return;
      }
      knownLabels.add(key);
      rows.push({
        id: idFactory(),
        label: draft.label.trim(),
        actionable: draft.actionable,
        frequencyKind: draft.frequencyKind,
        intervalHours:
          draft.frequencyKind === 'EVERY_N_HOURS'
            ? draft.intervalHours
            : undefined,
        timesPerDay:
          draft.frequencyKind === 'N_TIMES_PER_DAY'
            ? draft.timesPerDay
            : undefined,
        commentRequired: draft.commentRequired,
        timeRequired: draft.timeRequired,
        category: draft.category,
        categoryColor:
          categoryColorByKey?.get(draft.category) ??
          CLIENT_CHECKLIST_CATEGORY_COLORS[draft.category] ??
          '#E5E7EB',
        frequency: '',
        ...(draft.documentLink ? { documentLink: draft.documentLink } : {})
      });
    });

  return { rows, duplicateCount };
}

export type ChecklistGenerateErrorDetails = {
  message: string;
  code?: string;
  auditLogId?: string;
};

type ChecklistGenerateErrorPayload = {
  message?: string | string[];
  code?: string;
  auditLogId?: string;
};

export const getChecklistGenerateErrorDetails = (
  error: unknown,
  fallback: string
): ChecklistGenerateErrorDetails => {
  if (!isAxiosError(error)) {
    return { message: fallback };
  }
  const data = error.response?.data as
    | ChecklistGenerateErrorPayload
    | undefined;
  const rawMessage = data?.message;
  const message = Array.isArray(rawMessage)
    ? String(rawMessage[0] || fallback)
    : typeof rawMessage === 'string' && rawMessage.trim()
      ? rawMessage.trim()
      : fallback;
  const code = typeof data?.code === 'string' ? data.code.trim() : '';
  const auditLogId =
    typeof data?.auditLogId === 'string' ? data.auditLogId.trim() : '';
  return {
    message,
    ...(code ? { code } : {}),
    ...(auditLogId ? { auditLogId } : {})
  };
};
