export type TrainingContentType =
  | 'VIDEO'
  | 'SELF_GUIDED'
  | 'SOP_GUIDE'
  | 'QUICK_RESOURCE';

export type TrainingContentCategory =
  | 'PLATFORM_BASICS'
  | 'SCHEDULING'
  | 'CLINICAL_NOTES'
  | 'TELEHEALTH_SESSIONS'
  | 'INTAKE'
  | 'INSURANCE_BILLING'
  | 'COMPLIANCE'
  | 'SUPPORT';

export type TrainingContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type TrainingContentUserSummary = {
  id: string;
  firstName: string | null;
  lastName: string | null;
};

export type TrainingContentDTO = {
  id: string;
  orgId: string;
  contentType: TrainingContentType;
  category: TrainingContentCategory;
  title: string;
  shortDescription: string;
  audienceRoles: string[];
  ownerName: string;
  keywords: string[];
  status: TrainingContentStatus;
  durationSeconds: number | null;
  launchPath: string | null;
  assetFileId: string | null;
  captionFileId: string | null;
  externalUrl: string | null;
  allowDownload: boolean;
  publishedAt: string | null;
  contentUpdatedAt: string;
  createdAt: string;
  updatedAt: string;
  createdBy: TrainingContentUserSummary | null;
  updatedBy: TrainingContentUserSummary | null;
  publishedBy: TrainingContentUserSummary | null;
  mediaUrl?: string | null;
  captionsUrl?: string | null;
  downloadUrl?: string | null;
  mediaMimeType?: string | null;
  mediaFilename?: string | null;
};

export type TrainingContentListResponse = {
  items: TrainingContentDTO[];
  total: number;
  page: number;
  limit: number;
};

export type TrainingContentListParams = {
  page?: number | string;
  limit?: number | string;
  q?: string;
  contentType?: TrainingContentType;
  category?: TrainingContentCategory;
  status?: TrainingContentStatus;
};

export type UpsertTrainingContentPayload = {
  contentType: TrainingContentType;
  category: TrainingContentCategory;
  title: string;
  shortDescription: string;
  audienceRoles?: string[];
  ownerName: string;
  keywords?: string[];
  durationSeconds?: number | null;
  launchPath?: string | null;
  externalUrl?: string | null;
  allowDownload?: boolean;
  assetFileId?: string | null;
  captionFileId?: string | null;
};

export type TrainingMediaDTO = {
  url: string | null;
  captionsUrl: string | null;
  downloadUrl: string | null;
  mimeType: string | null;
  filename: string | null;
  allowDownload: boolean;
  externalUrl: string | null;
  expiresAt: string;
};
