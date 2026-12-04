import familyPortalRepository, {
  type FamilyReportNotePayload,
  type UpsertFamilyShiftFreeformNotePayload
} from '@api/repositories/familyPortal';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const FAMILY_PORTAL_KEYS = {
  context: ['family-portal', 'context'] as const,
  currentShift: ['family-portal', 'current-shift'] as const,
  previousShifts: (page: number, limit: number, shiftType: string) =>
    ['family-portal', 'previous-shifts', page, limit, shiftType] as const,
  shiftDetail: (visitId: string) =>
    ['family-portal', 'shift-detail', visitId] as const,
  portalSettings: ['family-portal', 'portal-settings'] as const,
  clientMonthlyUsage: ['family-portal', 'client-monthly-usage'] as const,
  reportedIssues: (page: number, limit: number) =>
    ['family-portal', 'reported-issues', page, limit] as const
};

export const useFamilyPortalContext = (enabled = true) =>
  useQuery({
    queryKey: FAMILY_PORTAL_KEYS.context,
    queryFn: () => familyPortalRepository.getContext(),
    enabled
  });

export const useFamilyCurrentShift = (enabled = true) =>
  useQuery({
    queryKey: FAMILY_PORTAL_KEYS.currentShift,
    queryFn: () => familyPortalRepository.getCurrentShift(),
    enabled
  });

export const useFamilyPreviousShifts = (
  page = 1,
  limit = 10,
  shiftType: 'current' | 'previous' | 'all' = 'all',
  enabled = true
) =>
  useQuery({
    queryKey: FAMILY_PORTAL_KEYS.previousShifts(page, limit, shiftType),
    queryFn: () =>
      familyPortalRepository.getPreviousShifts({ page, limit, shiftType }),
    enabled,
    placeholderData: (prev) => prev
  });

export const useFamilyShiftDetail = (visitId: string | null, enabled = true) =>
  useQuery({
    queryKey: FAMILY_PORTAL_KEYS.shiftDetail(visitId ?? ''),
    queryFn: () => familyPortalRepository.getShiftDetail(visitId!),
    enabled: enabled && Boolean(visitId)
  });

export const useFamilyPortalSettings = (enabled = true) =>
  useQuery({
    queryKey: FAMILY_PORTAL_KEYS.portalSettings,
    queryFn: () => familyPortalRepository.getPortalSettings(),
    enabled,
    staleTime: 5 * 60 * 1000
  });

export const useFamilyClientMonthlyUsage = (enabled = true) =>
  useQuery({
    queryKey: FAMILY_PORTAL_KEYS.clientMonthlyUsage,
    queryFn: () => familyPortalRepository.getClientMonthlyUsage(),
    enabled,
    staleTime: 60 * 1000
  });

export const useSubmitFamilyReportNote = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: FamilyReportNotePayload) =>
      familyPortalRepository.submitReportNote(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['family-portal', 'reported-issues']
      });
    }
  });
};

export const useFamilyReportedIssues = (page = 1, limit = 10, enabled = true) =>
  useQuery({
    queryKey: FAMILY_PORTAL_KEYS.reportedIssues(page, limit),
    queryFn: () => familyPortalRepository.getReportedIssues({ page, limit }),
    enabled,
    placeholderData: (prev) => prev
  });

export const useUpsertFamilyShiftFreeformNote = (visitId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpsertFamilyShiftFreeformNotePayload) =>
      familyPortalRepository.upsertShiftFreeformNote(visitId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: FAMILY_PORTAL_KEYS.shiftDetail(visitId)
      });
    }
  });
};
