import type { FormTemplateDTO } from './types';

export interface FormFolderDTO {
  id: string;
  orgId: string;
  name: string;
  parentId: string | null;
  depth: number;
  roleIds: string[];
  isSystem: boolean;
  sortOrder: number;
  isActive: boolean;
  templateCount?: number;
  childCount?: number;
  children?: FormFolderDTO[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateFormFolderPayload {
  name: string;
  parentId?: string;
  roleIds?: string[];
}

export interface UpdateFormFolderPayload {
  name?: string;
  roleIds?: string[];
  sortOrder?: number;
}

export interface MoveTemplatePayload {
  folderId: string;
}

export interface BulkMoveTemplatePayload {
  templateIds: string[];
  folderId: string;
}

export interface FolderContentsTemplatesPage {
  rows: FormTemplateDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface FolderContentsResponse {
  folders: FormFolderDTO[];
  templates: FormTemplateDTO[] | FolderContentsTemplatesPage;
}
