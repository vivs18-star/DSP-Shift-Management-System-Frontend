/** Matches backend `FileListRow` / file list API rows. */
export type FileListRowDTO = {
  id: string;
  originalFilename: string;
  byteSize: number;
  mimeType: string | null;
  documentType: string | null;
  clientFileTypeId: string | null;
  effectiveDate: string | null;
  expirationDate: string | null;
  expiresAt: string | null;
  versionLabel: string | null;
  tags?: string[];
  uploadedByUserId: string | null;
  uploadedByName: string | null;
  relatedEntityType: string;
  relatedEntityId: string;
  relatedDisplayName: string;
  relatedRoleLabel: string;
  uploadDate?: string | null;
  createdAt: string;
  updatedAt: string;
};

/** One row from GET /files/:id/versions */
export type FileVersionRowDTO = {
  id: string;
  versionNumber: number;
  versionLabel: string | null;
  originalFilename: string;
  byteSize: number;
  mimeType: string | null;
  uploadedByUserId: string | null;
  uploadedByName: string | null;
  createdAt: string;
  isCurrent: boolean;
};

export type FilesListPayload = {
  data: FileListRowDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore?: boolean;
};

/** GET /files/:id — signed download URL plus audit metadata. */
export type FileSignedDownloadDTO = {
  id: string;
  originalFilename: string;
  mimeType: string | null;
  byteSize: number;
  signedUrl: string;
  expiresAt: string;
  contentDisposition: 'inline' | 'attachment';
  uploadedByUserId: string | null;
  relatedEntityType: string;
  relatedEntityId: string;
  documentType: string | null;
  versionLabel: string | null;
  tags: string[];
  createdAt: string;
};

/** Shared filters for the admin file list and the related-record buckets. */
export type FileListFilters = {
  search?: string;
  documentType?: string;
  relatedPatientId?: string;
  relatedDspId?: string;
  relatedCareCoordinatorId?: string;
  uploadedByUserId?: string;
  uploadDateFrom?: string;
  uploadDateTo?: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  /** SYSTEM buckets. Empty string is the unnamed Organization bucket. */
  systemRecordName?: string;
};

/** Query params for admin GET /files (matches backend ListFilesQueryDto). */
export type ListFilesAdminParams = FileListFilters & {
  page: number;
  limit: number;
  sortColumn?: string;
  sortOrder?: string;
};

export type FileTypeBucketDTO = {
  relatedEntityType: string;
  fileCount: number;
  recordCount: number;
};

export type FileRecordBucketMatch = 'name' | 'file' | 'both';

export type FileRecordBucketDTO = {
  relatedEntityType: string;
  relatedEntityId: string;
  systemRecordName: string | null;
  displayName: string;
  roleLabel: string;
  fileCount: number;
  lastUpdatedAt: string | null;
  matchedBy: FileRecordBucketMatch;
};

export type FileRecordBucketsPayload = {
  data: FileRecordBucketDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore?: boolean;
};
