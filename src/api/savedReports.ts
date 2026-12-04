import { SAVED_REPORTS_QUERY_KEYS } from '@api/common/savedReports.queryKey';
import { savedReportsRepository } from '@api/repositories/savedReports';
import { useQueryClient } from '@tanstack/react-query';

import { useMutation, useQuery } from '.';

import type {
  PreviewReportPayload,
  ShareSavedReportPayload,
  UpsertSavedReportPayload
} from '@api/types/savedReport.dto';

const invalidateSavedReports = (
  queryClient: ReturnType<typeof useQueryClient>
) => {
  queryClient.invalidateQueries({ queryKey: SAVED_REPORTS_QUERY_KEYS.all });
};

export const useReportFolders = (enabled = true) =>
  useQuery({
    queryKey: SAVED_REPORTS_QUERY_KEYS.folders(),
    queryFn: () => savedReportsRepository.listFolders(),
    enabled
  });

export const useSavedReports = (folderId?: string, enabled = true) =>
  useQuery({
    queryKey: SAVED_REPORTS_QUERY_KEYS.list(folderId),
    queryFn: () => savedReportsRepository.listReports(folderId),
    enabled: enabled && Boolean(folderId)
  });

export const useSavedReport = (id?: string | null) =>
  useQuery({
    queryKey: SAVED_REPORTS_QUERY_KEYS.detail(id ?? ''),
    queryFn: () => savedReportsRepository.getReport(id!),
    enabled: Boolean(id)
  });

export const useReportCatalog = (enabled = true) =>
  useQuery({
    queryKey: SAVED_REPORTS_QUERY_KEYS.catalog(),
    queryFn: () => savedReportsRepository.getCatalog(),
    enabled
  });

export const useDashboardReportSummaries = (enabled = true) =>
  useQuery({
    queryKey: SAVED_REPORTS_QUERY_KEYS.dashboard(),
    queryFn: () => savedReportsRepository.dashboardSummaries(),
    enabled
  });

export const useCreateReportFolder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => savedReportsRepository.createFolder(name),
    showToast: true,
    onSuccess: () => invalidateSavedReports(queryClient)
  });
};

export const useDeleteReportFolder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => savedReportsRepository.deleteFolder(id),
    showToast: true,
    onSuccess: () => invalidateSavedReports(queryClient)
  });
};

export const useCreateSavedReport = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpsertSavedReportPayload) =>
      savedReportsRepository.createReport(payload),
    showToast: true,
    onSuccess: () => invalidateSavedReports(queryClient)
  });
};

export const useUpdateSavedReport = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: UpsertSavedReportPayload;
    }) => savedReportsRepository.updateReport(id, payload),
    showToast: true,
    onSuccess: () => invalidateSavedReports(queryClient)
  });
};

export const useDeleteSavedReport = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => savedReportsRepository.deleteReport(id),
    showToast: true,
    onSuccess: () => invalidateSavedReports(queryClient)
  });
};

export const useShareSavedReport = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: ShareSavedReportPayload;
    }) => savedReportsRepository.shareReport(id, payload),
    showToast: true,
    onSuccess: () => invalidateSavedReports(queryClient)
  });
};

export const usePreviewSavedReport = () =>
  useMutation({
    mutationFn: (payload: PreviewReportPayload) =>
      savedReportsRepository.preview(payload),
    showToast: false
  });

export const useExportSavedReport = () =>
  useMutation({
    mutationFn: (id: string) => savedReportsRepository.exportReport(id),
    showToast: false
  });
