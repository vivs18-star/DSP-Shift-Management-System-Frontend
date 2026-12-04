export interface ShiftEmergencyReportDTO {
  id: string;
  orgId: string;
  visitId: string;
  clientId: string | null;
  dspId: string | null;
  whatHappened: string;
  emergencyCategory?: string | null;
  emergencyPlanId?: string | null;
  emergencyPlanName?: string | null;
  planTemplateVersion?: number | null;
  staffNotified?: boolean;
  notificationStatus?: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface ShiftEmergencyDisplayedPlanDTO {
  id: string;
  name: string;
  planTemplateVersion: number | null;
  template?: { id: string; name: string } | null;
  formSubmission?: {
    id: string;
    data?: Record<string, unknown>;
    templateVersion?: { schema?: unknown; version?: number } | null;
  } | null;
}

export interface ShiftEmergencyQualifiedPlanDTO {
  id: string;
  name: string;
  matchPercent: number;
}

export interface ShiftEmergencyQualifiedPlanOptionDTO {
  matchPercent: number;
  plan: ShiftEmergencyDisplayedPlanDTO;
}

export interface ShiftEmergencyActivationResultDTO {
  report: ShiftEmergencyReportDTO;
  emergencyCategoryIdentified: string | null;
  planMatched: boolean;
  planMatchPercent: number | null;
  qualifiedPlans?: ShiftEmergencyQualifiedPlanOptionDTO[];
  otherQualifiedPlans: ShiftEmergencyQualifiedPlanDTO[];
  displayedPlan: ShiftEmergencyDisplayedPlanDTO | null;
  staffNotified: boolean;
}

export interface CreateShiftEmergencyReportPayload {
  visitId: string;
  whatHappened: string;
}
