/**
 * Bulk CSV import contract — mirrors UnityDspAPI `src/modules/bulk-import`
 * (`bulk-import.controller.ts`, `bulk-import.service.ts`, `import-templates.ts`).
 */

/** Entities that can be bulk imported, in the order they must be imported. */
export const BULK_IMPORT_ENTITIES = [
  'dsp',
  'care-coordinator',
  'client',
  'responsible-party'
] as const;

export type BulkImportEntity = (typeof BULK_IMPORT_ENTITIES)[number];

/** Backend limits (`import-templates.ts`). */
export const BULK_IMPORT_MAX_ROWS = 5000;
export const BULK_IMPORT_MAX_DOCUMENTS = 100;
export const BULK_IMPORT_MAX_FILE_BYTES = 25 * 1024 * 1024;

export type BulkImportRowStatus = 'valid' | 'created' | 'skipped' | 'error';

export interface BulkImportRowResult {
  /** Record number in the CSV, counting the header as row 1. */
  row: number;
  status: BulkImportRowStatus;
  /** Email (people) or phone (clients) used to match duplicates. */
  identifier: string | null;
  id?: string;
  documentsAttached?: number;
  errors: string[];
  warnings: string[];
}

export interface BulkImportReport {
  entity: BulkImportEntity;
  dryRun: boolean;
  totalRows: number;
  valid: number;
  created: number;
  skipped: number;
  failed: number;
  /** File-level warnings (e.g. unknown columns that were ignored). */
  warnings: string[];
  rows: BulkImportRowResult[];
}

export interface BulkImportRequest {
  entity: BulkImportEntity;
  file: File;
  documents?: File[];
  dryRun: boolean;
  /** DSPs / responsible parties only. */
  sendInvites?: boolean;
}
