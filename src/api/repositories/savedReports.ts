import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  DashboardReportSummaryDTO,
  PreviewReportPayload,
  ReportFolderDTO,
  ReportPreviewDTO,
  ReportSourceDTO,
  SavedReportDTO,
  ShareSavedReportPayload,
  UpsertSavedReportPayload
} from '@api/types/savedReport.dto';

export class SavedReportsRepository extends BaseApiClient {
  constructor() {
    super();
  }

  async listFolders(): Promise<ResponseData<ReportFolderDTO[]>> {
    const response =
      await this.get<ResponseData<ReportFolderDTO[]>>('/report-folders');
    return response.data;
  }

  async createFolder(name: string): Promise<ResponseData<ReportFolderDTO>> {
    const response = await this.post<ResponseData<ReportFolderDTO>>(
      '/report-folders',
      { name }
    );
    return response.data;
  }

  async updateFolder(
    id: string,
    name: string
  ): Promise<ResponseData<ReportFolderDTO>> {
    const response = await this.patch<ResponseData<ReportFolderDTO>>(
      `/report-folders/${id}`,
      { name }
    );
    return response.data;
  }

  async deleteFolder(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `/report-folders/${id}`
    );
    return response.data;
  }

  async listReports(
    folderId?: string
  ): Promise<ResponseData<SavedReportDTO[]>> {
    const response = await this.get<ResponseData<SavedReportDTO[]>>(
      '/saved-reports',
      { params: folderId ? { folderId } : undefined }
    );
    return response.data;
  }

  async getReport(id: string): Promise<ResponseData<SavedReportDTO>> {
    const response = await this.get<ResponseData<SavedReportDTO>>(
      `/saved-reports/${id}`
    );
    return response.data;
  }

  async createReport(
    payload: UpsertSavedReportPayload
  ): Promise<ResponseData<SavedReportDTO>> {
    const response = await this.post<ResponseData<SavedReportDTO>>(
      '/saved-reports',
      payload
    );
    return response.data;
  }

  async updateReport(
    id: string,
    payload: UpsertSavedReportPayload
  ): Promise<ResponseData<SavedReportDTO>> {
    const response = await this.patch<ResponseData<SavedReportDTO>>(
      `/saved-reports/${id}`,
      payload
    );
    return response.data;
  }

  async deleteReport(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `/saved-reports/${id}`
    );
    return response.data;
  }

  async shareReport(
    id: string,
    payload: ShareSavedReportPayload
  ): Promise<ResponseData<SavedReportDTO>> {
    const response = await this.post<ResponseData<SavedReportDTO>>(
      `/saved-reports/${id}/share`,
      payload
    );
    return response.data;
  }

  async getCatalog(): Promise<ResponseData<{ sources: ReportSourceDTO[] }>> {
    const response = await this.get<
      ResponseData<{ sources: ReportSourceDTO[] }>
    >('/saved-reports/catalog');
    return response.data;
  }

  async preview(
    payload: PreviewReportPayload
  ): Promise<ResponseData<ReportPreviewDTO>> {
    const response = await this.post<ResponseData<ReportPreviewDTO>>(
      '/saved-reports/preview',
      payload
    );
    return response.data;
  }

  async exportReport(id: string): Promise<ResponseData<ReportPreviewDTO>> {
    const response = await this.get<ResponseData<ReportPreviewDTO>>(
      `/saved-reports/${id}/export`
    );
    return response.data;
  }

  async dashboardSummaries(): Promise<
    ResponseData<DashboardReportSummaryDTO[]>
  > {
    const response = await this.get<ResponseData<DashboardReportSummaryDTO[]>>(
      '/saved-reports/dashboard'
    );
    return response.data;
  }
}

export const savedReportsRepository = new SavedReportsRepository();
