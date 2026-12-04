import { UserDTO } from './user.dto';

export interface CertificationLicenseRowDto {
  id: string;
  orgId: string;
  dspUserId: string;
  submissionDate: string;
  description: string;
  supportingFileId: string | null;
  expirationDate: string;
  createdAt: string;
  updatedAt: string;
  dspUser?: Partial<UserDTO> | null;
}

/** One list row per DSP; `certifications` are already search-filtered by the API. */
export interface CertificationLicenseDspGroupDto {
  dspUserId: string;
  dspUser?: Partial<UserDTO> | null;
  certificationCount: number;
  certifications: CertificationLicenseRowDto[];
}

export interface ContinuingEducationRowDto {
  id: string;
  orgId: string;
  dspUserId: string;
  submissionDate: string;
  description: string;
  hours: string;
  supportingFileId: string | null;
  expirationDate: string;
  createdAt: string;
  updatedAt: string;
  dspUser?: Partial<UserDTO> | null;
}

/** One list row per DSP; `records` are already search-filtered by the API. */
export interface ContinuingEducationDspGroupDto {
  dspUserId: string;
  dspUser?: Partial<UserDTO> | null;
  recordCount: number;
  records: ContinuingEducationRowDto[];
}

export interface ComplianceListResponse<T> {
  rows: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface UpsertCertificationLicenseDto {
  dspUserId: string;
  submissionDate: string;
  description: string;
  supportingFileId?: string;
  expirationDate: string;
}

export interface UpsertContinuingEducationDto {
  dspUserId: string;
  submissionDate: string;
  description: string;
  hours: number;
  supportingFileId?: string;
  expirationDate: string;
}
