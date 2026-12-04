export type ReleaseUpdateCategory =
  | 'New Feature'
  | 'Enhancement'
  | 'Bug Fix'
  | 'Important Update';

export interface ReleaseUpdateDTO {
  id: string;
  releaseId: string;
  featureKey: string;
  title: string;
  summary: string;
  category: ReleaseUpdateCategory | string;
  module: string | null;
  videoUrl: string | null;
  hasVideo: boolean;
  videoUploaded: boolean;
  docsUrl: string | null;
  sortOrder: number;
  viewed: boolean;
  watched: boolean;
}

export interface ReleaseDTO {
  id: string;
  version: string;
  title: string | null;
  releasedAt: string;
  updates: ReleaseUpdateDTO[];
}

export interface MarkReleaseUpdateViewedPayload {
  watched?: boolean;
}

export interface DismissReleaseUpdatesPayload {
  releaseIds?: string[];
}

export interface ReleaseUpdateAdminItemDTO extends ReleaseUpdateDTO {
  videoOriginalName: string | null;
  videoByteSize: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseAdminDTO extends Omit<ReleaseDTO, 'updates'> {
  targetAllUsers: boolean;
  roleIds: string[];
  createdAt: string;
  updatedAt: string;
  updates: ReleaseUpdateAdminItemDTO[];
}

export interface ReleaseUpdateAdminListResponse {
  rows: ReleaseAdminDTO[];
  total: number;
  currentPage: number;
  pageSize: number;
}

export interface ReleaseUpdateAdminListParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: ReleaseUpdateCategory | '';
}

export interface ReleaseUpdateInput {
  id?: string;
  title: string;
  summary: string;
  category: ReleaseUpdateCategory;
  module?: string | null;
  videoUrl?: string | null;
  docsUrl?: string | null;
}

export interface CreateReleasePayload {
  version: string;
  title?: string | null;
  releasedAt: string;
  targetAllUsers?: boolean;
  roleIds?: string[];
  updates: ReleaseUpdateInput[];
}

export type UpdateReleasePayload = CreateReleasePayload;
