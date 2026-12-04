export interface ClientFileTypeDTO {
  id: string;
  orgId: string;
  name: string;
  effectiveDate: string;
  expirationDate: string | null;
  isRequired: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClientFileTypesPageDTO {
  rows: ClientFileTypeDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface ClientFileTypesQueryDTO {
  includeInactive?: boolean;
  page?: number;
  limit?: number;
  search?: string;
}

export interface ClientFileTypeWriteDTO {
  name: string;
  effectiveDate: string;
  hasExpirationDate?: boolean;
  expirationDate?: string;
  isRequired?: boolean;
  isActive?: boolean;
}

export interface RequiredFileGapCategoryDTO {
  id: string;
  name: string;
  isSatisfied: boolean;
  reason: 'CATEGORY_EXPIRED' | 'MISSING_FILE' | null;
}

export interface RequiredFileGapsDTO {
  requiredCategories: RequiredFileGapCategoryDTO[];
  missingCategories: string[];
  canProceed: boolean;
}
