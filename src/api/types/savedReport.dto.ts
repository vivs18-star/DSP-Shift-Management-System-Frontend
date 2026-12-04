/** Datasets exposed by `GET /saved-reports/catalog` (UnityDspAPI REPORT_SOURCE_KEYS). */
export const REPORT_SOURCE_KEYS = ['SHIFTS', 'CLIENTS', 'DSPS'] as const;

export type ReportSourceKey = (typeof REPORT_SOURCE_KEYS)[number];

/** Saved reports created before multi-dataset support have no source key. */
export const DEFAULT_REPORT_SOURCE: ReportSourceKey = 'SHIFTS';

export type ReportFilterOp = 'in' | 'eq' | 'between' | 'contains';

export interface ReportColumnRef {
  key: string;
  label?: string;
}

export interface ReportFilter {
  field: string;
  op: ReportFilterOp;
  value: unknown;
}

export interface ReportSort {
  field: string;
  dir: 'asc' | 'desc';
}

export interface ReportDefinition {
  /** Defaults to SHIFTS when missing (legacy saved reports). */
  source?: ReportSourceKey;
  columns: ReportColumnRef[];
  filters?: ReportFilter[];
  sort?: ReportSort[];
  groupBy?: string[];
  search?: string;
}

export interface ReportFieldDTO {
  key: string;
  label: string;
  type: 'string' | 'date' | 'datetime' | 'boolean' | 'number';
  rbacModule: string;
  filterable?: boolean;
  sortable?: boolean;
  dynamic?: boolean;
}

export interface ReportSourceDTO {
  key: ReportSourceKey;
  label: string;
  rbacModule: string;
  fields: ReportFieldDTO[];
}

export interface ReportFolderDTO {
  id: string;
  name: string;
  sortOrder: number;
  reportCount: number;
  createdBy?: string | null;
}

export interface SavedReportShareDTO {
  id: string;
  targetType: 'USER' | 'ROLE';
  targetId: string;
}

export interface SavedReportDTO {
  id: string;
  folderId: string;
  name: string;
  definition: ReportDefinition;
  showOnDashboard: boolean;
  dashboardColumnKeys: string[];
  createdBy?: string | null;
  updatedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
  shares: SavedReportShareDTO[];
}

export interface ReportRunColumnDTO {
  key: string;
  label: string;
}

export interface ReportPreviewDTO {
  columns: ReportRunColumnDTO[];
  rows: Record<string, string>[];
  total: number;
  page: number;
  limit: number;
  name?: string;
}

export interface DashboardReportSummaryDTO {
  id: string;
  name: string;
  folderId: string;
  columns: ReportRunColumnDTO[];
  rows: Record<string, string>[];
  total: number;
}

export interface UpsertSavedReportPayload {
  folderId?: string;
  name?: string;
  definition?: ReportDefinition;
  showOnDashboard?: boolean;
  dashboardColumnKeys?: string[];
}

export interface PreviewReportPayload {
  definition: ReportDefinition;
  page?: number;
  limit?: number;
  all?: boolean;
}

export interface ShareSavedReportPayload {
  userIds: string[];
  roleIds: string[];
}
