import type { ColumnLayoutItem } from '../eXPRESPoC';
import type { FlaggedTimesheetDTO } from '@api/types/visits.dto';

export interface eXPRESExportRow {
  visitId: string;
  rowType: 'service' | 'mileage';
  clientId: string;
  clientName: string;
  dspId: string;
  dspName: string;
  date: string;
  externalValue: string;
  internalValue: string;
  units: number;
  gpsIn?: string;
  gpsOut?: string;
  clockIn?: string;
  clockOut?: string;
}

export interface eXPRESExportRowsResponse {
  rows: eXPRESExportRow[];
  unclassifiedCount: number;
}

export interface eXPRESExportFilters {
  'clientId[]'?: string[];
  'dspId[]'?: string[];
  startDate?: string;
  endDate?: string;
}

export interface eXPRESTemplateFileMetadata {
  name: string;
  path: string;
  mimeType: string;
  size: number;
}

export interface eXPRESTemplate {
  id: string;
  name: string;
  displayOnBilling: boolean;
  archivedAt?: string | null;
  file: eXPRESTemplateFileMetadata | null;
  fieldMappings: Record<string, string>;
  columnLayout: ColumnLayoutItem[];
}

export interface SaveeXPRESTemplatePayload {
  name: string;
  fieldMappings: Record<string, string>;
  columnLayout: ColumnLayoutItem[];
  displayOnBilling?: boolean;
  /** When true on update, removes the stored blank partner file. */
  clearFile?: boolean;
}

export interface BillingExportTarget {
  partnerKey: 'eXPRES';
  displayName: string;
  templateId: string;
}

export interface eXPRESBillingCsvPayload {
  visitIds: string[];
  clientId?: string[];
  dspId?: string[];
  startDate?: string;
  endDate?: string;
  /** Export only valid timesheets and skip flagged ones. */
  excludeFlagged?: boolean;
}

export interface eXPRESBillingCsvResponse {
  partnerKey: 'eXPRES';
  displayName: string;
  filename: string;
  csv: string;
  rowCount: number;
  unclassifiedCount: number;
  excludedCount?: number;
  excluded?: FlaggedTimesheetDTO[];
}
