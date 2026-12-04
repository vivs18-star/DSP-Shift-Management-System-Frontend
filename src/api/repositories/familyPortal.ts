import axiosInstance from '@api/axios';

export type FamilyShiftFreeformNoteScope = 'SHIFT' | 'CHECKLIST' | 'ITEM';

export type FamilyShiftFreeformNote = {
  id: string;
  noteScope?: FamilyShiftFreeformNoteScope;
  shiftCarePlanItemId: string | null;
  shiftCarePlanItemLabel: string | null;
  authorUserId?: string;
  authorName?: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type FamilyShiftNote = {
  visitId: string;
  dspId: string;
  dspName: string;
  clientId: string;
  clientName: string;
  status: string;
  startedAt: string | null;
  endedAt: string | null;
  address: string | null;
  notes: string | null;
  aiSummary: string | null;
};

export type FamilyShiftDetail = FamilyShiftNote & {
  lunchDurationSeconds: number;
  breakDurationSeconds: number;
  gpsAccuracy: string | null;
  filePaths: string[];
  clientPresent: boolean | null;
  clientPresentNote: string | null;
  medicationReviewed: boolean | null;
  medicationReviewedNote: string | null;
  safetyCheck: boolean | null;
  safetyCheckNote: string | null;
  followUp: boolean | null;
  followUpNote: string | null;
  attestation: boolean | null;
  attestationName: string | null;
  signature: string | null;
  documentationStatus: string | null;
  rejectionReason: string | null;
  careSessionId: string | null;
  hadTwoToOneCare: boolean;
  familyFreeformNotes: FamilyShiftFreeformNote[];
};

export type FamilyPortalContext = {
  clientId: string;
  clientName: string | null;
  currentVisit: FamilyShiftNote | null;
};

export type FamilyReportNotePayload = {
  message: string;
  visitId?: string;
};

export type UpsertFamilyShiftFreeformNotePayload = {
  content: string;
  noteScope?: 'SHIFT' | 'CHECKLIST';
  shiftCarePlanItemId?: string;
};

export type FamilyPortalSettings = {
  familyCurrentShiftNotesVisible: boolean;
  familyPreviousShiftNotesVisible: boolean;
};

export type FamilyClientMonthlyUsage = {
  clientId: string;
  clientName: string;
  month: string;
  availableHours: number;
  clientTotalAllocatedHours: number;
  hoursUsed: number;
  availableMiles: number;
  totalMileage: number;
  mileageAllowed: boolean;
};

export type FamilyReportedIssue = {
  id: string;
  dspName: string | null;
  clientName: string | null;
  message: string;
  createdAt: string;
  status: string;
};

const familyPortalRepository = {
  getContext: async () => {
    const { data } = await axiosInstance.get<{
      success: boolean;
      data: FamilyPortalContext;
    }>('/family-portal/context');
    return data.data;
  },
  getCurrentShift: async () => {
    const { data } = await axiosInstance.get<{
      success: boolean;
      data: { shift: FamilyShiftNote | null };
    }>('/family-portal/shifts/current');
    return data.data.shift;
  },
  getPreviousShifts: async (
    params: {
      page?: number;
      limit?: number;
      shiftType?: 'current' | 'previous' | 'all';
    } = {}
  ) => {
    const { data } = await axiosInstance.get<{
      success: boolean;
      data: {
        shifts: FamilyShiftNote[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
    }>('/family-portal/shifts/previous', { params });
    return data.data;
  },
  getShiftDetail: async (visitId: string) => {
    const { data } = await axiosInstance.get<{
      success: boolean;
      data: { shift: FamilyShiftDetail };
    }>(`/family-portal/shifts/${visitId}`);
    return data.data.shift;
  },
  getPortalSettings: async () => {
    const { data } = await axiosInstance.get<{
      success: boolean;
      data: FamilyPortalSettings;
    }>('/family-portal/portal-settings');
    return data.data;
  },
  getClientMonthlyUsage: async () => {
    const { data } = await axiosInstance.get<{
      success: boolean;
      data: FamilyClientMonthlyUsage;
    }>('/family-portal/client-monthly-usage');
    return data.data;
  },
  submitReportNote: async (payload: FamilyReportNotePayload) => {
    const { data } = await axiosInstance.post(
      '/family-portal/report-note',
      payload
    );
    return data;
  },
  getReportedIssues: async (params: { page?: number; limit?: number } = {}) => {
    const { data } = await axiosInstance.get<{
      success: boolean;
      data: {
        issues: FamilyReportedIssue[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
    }>('/family-portal/reported-issues', { params });
    return data.data;
  },
  upsertShiftFreeformNote: async (
    visitId: string,
    payload: UpsertFamilyShiftFreeformNotePayload
  ) => {
    const { data } = await axiosInstance.put<{
      success: boolean;
      data: { note: FamilyShiftFreeformNote | null };
    }>(`/family-portal/shifts/${visitId}/freeform-notes`, payload);
    return data.data.note;
  }
};

export default familyPortalRepository;
