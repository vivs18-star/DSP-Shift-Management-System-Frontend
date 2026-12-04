export const COORDINATOR_TYPES = [
  'CARE_SUPPORT',
  'CUSTODIAL',
  'CLINICAL',
  'ADMINISTRATIVE',
  'SUPER_DSP'
] as const;

export type CoordinatorType = (typeof COORDINATOR_TYPES)[number];

export const COORDINATOR_TYPE_LABELS: Record<CoordinatorType, string> = {
  CARE_SUPPORT: 'Care Support',
  CUSTODIAL: 'Custodial',
  CLINICAL: 'Clinical',
  ADMINISTRATIVE: 'Administrative',
  SUPER_DSP: 'Super DSP'
};

/**
 * Care coordinators are removed via soft delete only (`deletedAt` set server-side).
 * List/detail responses must omit soft-deleted rows unless explicitly requested.
 */
export interface CareCoordinatorDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  type: CoordinatorType;
  address?: string | null;
  city?: string | null;
  zipCode?: string | null;
  state?: string | null;
  county?: string | null;
  clientCount?: number;
  clientIds?: string[];
  createdAt?: string;
  updatedAt?: string;
  /** Present when the record has been soft-deleted (e.g. admin views with includeDeleted). */
  deletedAt?: string | null;
}

/** Query params for GET /care-coordinators — backend excludes soft-deleted rows by default. */
export interface CareCoordinatorListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortColumn?: string;
  sortOrder?: string;
  columns?: string[];
  type?: CoordinatorType;
  /** When true, include soft-deleted rows (admin tooling only). */
  includeDeleted?: boolean;
}

export interface CareCoordinatorCreatePayload {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  type: CoordinatorType;
  address: string;
  city: string;
  zipCode: string;
  state: string;
  county?: string;
  clientIds?: string[];
}

export type CareCoordinatorUpdatePayload =
  Partial<CareCoordinatorCreatePayload>;
