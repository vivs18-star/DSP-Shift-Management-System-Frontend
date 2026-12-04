import {
  BULK_IMPORT_MAX_DOCUMENTS,
  BULK_IMPORT_MAX_FILE_BYTES,
  type BulkImportEntity,
  type BulkImportReport,
  type BulkImportRequest,
  type BulkImportRowResult
} from '@api/types/bulkImport.dto';

/** Entities whose import endpoint accepts `sendInvites` (DSPs / responsible parties). */
export const BULK_IMPORT_INVITE_ENTITIES: readonly BulkImportEntity[] = [
  'dsp',
  'responsible-party'
];

export const supportsBulkImportInvites = (entity: BulkImportEntity) =>
  BULK_IMPORT_INVITE_ENTITIES.includes(entity);

/** Multipart body for `POST /bulk-import/:entity`: `file` + repeatable `documents`. */
export const buildBulkImportFormData = (
  file: File,
  documents: File[] = []
): FormData => {
  const formData = new FormData();
  formData.append('file', file);
  for (const doc of documents) {
    formData.append('documents', doc);
  }
  return formData;
};

/** Query flags for `POST /bulk-import/:entity`. */
export const buildBulkImportParams = ({
  entity,
  dryRun,
  sendInvites
}: Pick<
  BulkImportRequest,
  'entity' | 'dryRun' | 'sendInvites'
>): Record<string, string> => {
  const params: Record<string, string> = { dryRun: String(dryRun) };
  if (sendInvites && supportsBulkImportInvites(entity)) {
    params.sendInvites = 'true';
  }
  return params;
};

export type BulkImportFileProblem =
  | 'csvRequired'
  | 'csvType'
  | 'tooManyDocuments'
  | 'fileTooLarge';

/** Client-side checks that mirror the backend's upload limits. */
export const validateBulkImportFiles = (
  file: File | null,
  documents: File[]
): BulkImportFileProblem | null => {
  if (!file) return 'csvRequired';
  if (!/\.csv$/i.test(file.name) && !/csv/i.test(file.type)) return 'csvType';
  if (documents.length > BULK_IMPORT_MAX_DOCUMENTS) return 'tooManyDocuments';
  if (
    file.size > BULK_IMPORT_MAX_FILE_BYTES ||
    documents.some((doc) => doc.size > BULK_IMPORT_MAX_FILE_BYTES)
  ) {
    return 'fileTooLarge';
  }
  return null;
};

export const rowHasIssues = (row: BulkImportRowResult) =>
  row.errors.length > 0 || row.warnings.length > 0;

/** True when a dry-run found at least one row the real import could create. */
export const canCommitBulkImport = (report: BulkImportReport | null) =>
  Boolean(report?.dryRun && report.valid > 0);
