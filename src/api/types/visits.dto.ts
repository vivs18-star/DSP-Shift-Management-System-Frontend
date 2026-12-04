import { SHIFT_STATUS } from '@constant/index';

import { IOrg } from './org.dto';
import { IPatient } from './patient.dto';
import { IUser } from './user.dto';

export type eXPRESServiceClassification = 'ZC' | 'ZE' | 'NA' | 'R3' | 'RB';
export type eXPRESMileageClassification = 'WE' | 'WD';

export interface ApproveVisitPayload {
  classification?: eXPRESServiceClassification;
}

export interface ApproveMileageClaimPayload {
  classification: eXPRESMileageClassification;
}

export interface AllVisitsResponse {
  id: string;
  serviceType: string;
  startedAt: string;
  endedAt: string;
  submittedAt: string;
  notes: string;
  address: string;
  latitude: string;
  longitude: string;
  gpsAccuracy?: string | number | null;
  attestation: string;
  attestationName: string;
  clientPresent: string;
  clientPresentNote: string | null;
  followUp: string;
  followUpNote: string | null;
  medicationReviewed: string;
  medicationReviewedNote: string | null;
  medicationSupportProvided?: boolean;
  safetyCheck: string;
  safetyCheckNote: string | null;
  lunchDurationSeconds?: number;
  breakDurationSeconds?: number;
  adminDurationSeconds?: number;
  lunchCount?: number;
  breakCount?: number;
  adminCount?: number;
  breakIntervals?: {
    id: string;
    type: 'LUNCH' | 'BREAK' | 'ADMIN';
    startedAt: string;
    endedAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string;
  draft: boolean;
  status: keyof typeof SHIFT_STATUS;
  documentationStatus?: 'COMPLETE' | 'INCOMPLETE';
  careSessionId?: string | null;
  /** True only when this visit overlapped a TWO_TO_ONE staffing interval. */
  hadTwoToOneCare?: boolean;
  /** True when the DSP submitted via Add Time Entry (manual form submission). */
  isManualTimeEntry?: boolean;
  /** Unity Admin / full-shift Admin Time. */
  isAdminOnly?: boolean;
  adminTimeReason?: string | null;
  hasTimeOverlap?: boolean;
  scheduledStartAt?: string;
  scheduledEndAt?: string;
  dateOfService?: string;
  organization: IOrg;
  dsp: IUser;
  patient: IPatient;
  supervisor?: IUser;
  mileageAmount?: number | string | null;
  mileageDestinations?: string | null;
  mileageSupportedNeed?: string | null;
  mileageReviewStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  mileageRejectionReason?: string | null;
  eXPRESServiceClassification?: eXPRESServiceClassification | null;
  /** NA / ZC / ZE from care-staffing intervals; display when classification not set at approval. */
  derivedEXPRESServiceClassification?: eXPRESServiceClassification | null;
  eXPRESMileageClassification?: eXPRESMileageClassification | null;
  endedAtEditedAt?: string | null;
}

export interface DashboardStatisticsDTO {
  today: number;
  thisWeek: number;
  thisMonth: number;
  totalVisits: number;
  totalCompleted: number;
}

export interface BillingReportRowDTO {
  visitId: string;
  dspName: string;
  clientName: string;
  shiftStartDate: string | null;
  geoIn: string;
  geoOut: string;
  clockInTime: string | null;
  clockOutTime: string | null;
  totalTime: string;
  notes: string;
  readyToBill: boolean;
  /** 'Ready to bill' | 'Not ready', from the shared billing readiness rule. */
  billingStatus?: string;
  /** Readiness issues for this timesheet; empty when it is ready to bill. */
  flags?: BillingReadinessIssueDTO[];
  exportCount: number;
  lastExportedAt: string | null;
  previouslyExported: boolean;
}

export interface BillingReadinessIssueDTO {
  code: string;
  message: string;
}

/** One flagged timesheet in the billing export 422 payload / excluded list. */
export interface FlaggedTimesheetDTO {
  visitId: string;
  dspName: string;
  clientName: string;
  date: string | null;
  reasons: BillingReadinessIssueDTO[];
}

/** Body of the 422 BILLING_NOT_READY response of the billing exports. */
export interface BillingNotReadyErrorDTO {
  code: 'BILLING_NOT_READY';
  message: string;
  flagged: FlaggedTimesheetDTO[];
  validCount: number;
  flaggedCount: number;
}

export interface BillingExportResponseDTO {
  exportId: string;
  exportedAt: string;
  rowCount: number;
  rows: BillingReportRowDTO[];
  previouslyExportedRows: BillingReportRowDTO[];
  excludedCount?: number;
  excluded?: FlaggedTimesheetDTO[];
}

export type AiValidationStatus =
  | 'PENDING'
  | 'PASSED'
  | 'FAILED'
  | 'BYPASSED'
  | 'ERROR';

export type AiValidateSubmitPayload = {
  notes?: string;
  attestation?: boolean;
  attestationName?: string;
};

export type AiValidationSubmitResult = {
  status: AiValidationStatus;
  missingCarePlans: string[];
  canForceSubmit: boolean;
  errorType: 'timeout' | 'unavailable' | 'http' | null;
};
