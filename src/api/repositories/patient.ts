import { BaseApiClient } from '@api/BaseApiClient';
import { ApiResponse, ResponseData } from '@api/types';
import { isAxiosError, type AxiosRequestConfig } from 'axios';

import type { InfinitePageResponse } from '@/types';

import type { ClientDocumentPrefillResult } from '@api/types/clientDocumentPrefill.dto';
import type {
  AdjustPatientHoursPayload,
  AdjustPatientMilesPayload,
  ClientRelationsCallsHistoryResponse,
  CreateClientRelationsCallPayload,
  CreatePatientChecklistItemPayload,
  PatientChecklistState,
  PatientHoursBalanceSummary,
  PatientHoursHistoryResponse,
  PatientMilesBalanceSummary,
  PatientWritePayload,
  ReplacePatientChecklistPayload,
  UpdatePatientChecklistItemPayload
} from '@api/types/patient.admin.dto';
import type { IPatient } from '@api/types/patient.dto';
import type { PatientCarePlanDocumentsPayload } from '@api/types/patientCarePlanDocument.dto';
import type { PatientRiskPlansPayload } from '@api/types/patientRiskPlan.dto';

type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
};

export type GetPatientListParams = {
  page?: number;
  limit?: number;
  search?: string;
  columns?: string[];
  sortColumn?: string;
  sortOrder?: string;
  /** Filter patients assigned to this DSP user id (confirm backend param name). */
  caregiverId?: string;
  optionsOnly?: boolean;
};

export class PatientRepository extends BaseApiClient {
  private readonly basePath = '/patient';

  constructor() {
    super();
  }

  /** Returns a paginated page of clients; `T` lets callers narrow the row shape. */
  public async getPatientList<T = IPatient>(params?: GetPatientListParams) {
    const response = await this.get<ResponseData<InfinitePageResponse<T>>>(
      `${this.basePath}`,
      {
        params: params ?? {}
      }
    );
    return response;
  }

  public async createPatient(
    data: PatientWritePayload | Record<string, unknown>
  ) {
    const response = await this.post(`${this.basePath}`, data);
    return response;
  }

  /** Reads a document (PDF/DOCX/TXT/PNG/JPG) into client prefill fields; saves nothing. */
  public async extractFromDocument(
    file: File
  ): Promise<ClientDocumentPrefillResult> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await this.post<ApiEnvelope<ClientDocumentPrefillResult>>(
      `${this.basePath}/extract-from-document`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return response.data.data;
  }

  public async updatePatient(
    id: string,
    data: PatientWritePayload | Record<string, unknown>
  ) {
    const response = await this.put(`${this.basePath}/${id}`, data);
    return response;
  }

  public async deleteClient(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  public async getPatientById(id: string, config?: AxiosRequestConfig) {
    const response = await this.get(`${this.basePath}/${id}`, config);
    return response;
  }

  /** Client Checklist tab: `GET /patient/:id/checklist-items`. */
  public async getChecklistItems(patientId: string) {
    const response = await this.get<ApiEnvelope<PatientChecklistState>>(
      `${this.basePath}/${patientId}/checklist-items`
    );
    return response.data;
  }

  /** Client Checklist tab save: `PUT /patient/:id/checklist-items` (whole list). */
  public async replaceChecklistItems(
    patientId: string,
    data: ReplacePatientChecklistPayload
  ) {
    const response = await this.put<ApiEnvelope<PatientChecklistState>>(
      `${this.basePath}/${patientId}/checklist-items`,
      data
    );
    return response.data;
  }

  /** `POST /patient/:id/checklist-items` — add one item. */
  public async addChecklistItem(
    patientId: string,
    data: CreatePatientChecklistItemPayload
  ) {
    const response = await this.post<ApiEnvelope<PatientChecklistState>>(
      `${this.basePath}/${patientId}/checklist-items`,
      data
    );
    return response.data;
  }

  /** `PUT /patient/:id/checklist-items/:itemId` — update one item (e.g. its document link). */
  public async updateChecklistItem(
    patientId: string,
    itemId: string,
    data: UpdatePatientChecklistItemPayload
  ) {
    const response = await this.put<ApiEnvelope<PatientChecklistState>>(
      `${this.basePath}/${patientId}/checklist-items/${itemId}`,
      data
    );
    return response.data;
  }

  /** `DELETE /patient/:id/checklist-items/:itemId?changeReason=` — remove one item. */
  public async removeChecklistItem(
    patientId: string,
    itemId: string,
    changeReason?: string
  ) {
    const response = await this.delete<ApiEnvelope<PatientChecklistState>>(
      `${this.basePath}/${patientId}/checklist-items/${itemId}`,
      changeReason ? { params: { changeReason } } : undefined
    );
    return response.data;
  }

  public async checkClientPhoneAvailable(
    phone: string,
    excludePatientId?: string
  ) {
    const response = await this.get<ApiEnvelope<{ available: boolean }>>(
      `${this.basePath}/check-phone`,
      {
        params: {
          phone,
          ...(excludePatientId ? { excludePatientId } : {})
        }
      }
    );
    return response.data;
  }

  public async listRiskPlans(patientId: string) {
    const response = await this.get<ApiEnvelope<PatientRiskPlansPayload>>(
      `${this.basePath}/${patientId}/risk-plans`
    );
    return response.data.data;
  }

  public async downloadRiskPlanToBlob(
    patientId: string,
    fileId: string
  ): Promise<{ blob: Blob; filename: string }> {
    const res = await this.getInstance().get<Blob>(
      `${this.basePath}/${patientId}/risk-plans/${fileId}/download`,
      { responseType: 'blob' }
    );
    let filename = 'download';
    const cd = res.headers['content-disposition'];
    if (typeof cd === 'string') {
      const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(cd);
      if (utf8?.[1]) {
        try {
          filename = decodeURIComponent(utf8[1].trim());
        } catch {
          filename = utf8[1].trim();
        }
      } else {
        const quoted = /filename="([^"]+)"/i.exec(cd);
        if (quoted?.[1]) {
          try {
            filename = decodeURIComponent(quoted[1]);
          } catch {
            filename = quoted[1];
          }
        }
      }
    }
    const blob = res.data;
    if (blob.type === 'application/json') {
      const text = await blob.text();
      let message = 'Could not download risk plan';
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (parsed?.message) message = parsed.message;
      } catch {
        /* not JSON */
      }
      throw new Error(message);
    }
    return { blob, filename };
  }

  public async listCarePlanDocuments(patientId: string) {
    const response = await this.get<
      ApiEnvelope<PatientCarePlanDocumentsPayload>
    >(`${this.basePath}/${patientId}/care-plan-documents`);
    return response.data.data;
  }

  public async downloadCarePlanDocumentToBlob(
    patientId: string,
    fileId: string
  ): Promise<{ blob: Blob; filename: string }> {
    const res = await this.getInstance().get<Blob>(
      `${this.basePath}/${patientId}/care-plan-documents/${fileId}/download`,
      { responseType: 'blob' }
    );
    let filename = 'download';
    const cd = res.headers['content-disposition'];
    if (typeof cd === 'string') {
      const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(cd);
      if (utf8?.[1]) {
        try {
          filename = decodeURIComponent(utf8[1].trim());
        } catch {
          filename = utf8[1].trim();
        }
      } else {
        const quoted = /filename="([^"]+)"/i.exec(cd);
        if (quoted?.[1]) {
          try {
            filename = decodeURIComponent(quoted[1]);
          } catch {
            filename = quoted[1];
          }
        }
      }
    }
    const blob = res.data;
    if (blob.type === 'application/json') {
      const text = await blob.text();
      let message = 'Could not download care supports document';
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (parsed?.message) message = parsed.message;
      } catch {
        /* not JSON */
      }
      throw new Error(message);
    }
    return { blob, filename };
  }

  public async downloadProfileImageToBlob(
    patientId: string
  ): Promise<{ blob: Blob; filename: string }> {
    const res = await this.getInstance().get<Blob>(
      `${this.basePath}/${patientId}/profile-image/download`,
      { responseType: 'blob' }
    );
    let filename = 'profile-image';
    const cd = res.headers['content-disposition'];
    if (typeof cd === 'string') {
      const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(cd);
      if (utf8?.[1]) {
        try {
          filename = decodeURIComponent(utf8[1].trim());
        } catch {
          filename = utf8[1].trim();
        }
      } else {
        const quoted = /filename="([^"]+)"/i.exec(cd);
        if (quoted?.[1]) {
          try {
            filename = decodeURIComponent(quoted[1]);
          } catch {
            filename = quoted[1];
          }
        }
      }
    }
    return { blob: res.data, filename };
  }

  public async getAvailableHoursHistory(
    id: string,
    page = 1,
    limit = 20,
    month?: string
  ) {
    const response = await this.get<ApiResponse<PatientHoursHistoryResponse>>(
      `${this.basePath}/${id}/available-hours/history`,
      { params: { page, limit, ...(month ? { month } : {}) } }
    );
    return response;
  }

  public async getAvailableHoursBalance(id: string, month?: string) {
    const response = await this.get<ApiResponse<PatientHoursBalanceSummary>>(
      `${this.basePath}/${id}/available-hours/balance`,
      { params: { ...(month ? { month } : {}) } }
    );
    return response;
  }

  public async addAvailableHours(id: string, data: AdjustPatientHoursPayload) {
    const response = await this.post(
      `${this.basePath}/${id}/available-hours/add`,
      data
    );
    return response;
  }

  public async removeAvailableHours(
    id: string,
    data: AdjustPatientHoursPayload
  ) {
    const response = await this.post(
      `${this.basePath}/${id}/available-hours/remove`,
      data
    );
    return response;
  }

  public async resetAvailableHours(id: string) {
    const response = await this.post(
      `${this.basePath}/${id}/available-hours/reset`,
      {}
    );
    return response;
  }

  public async getPoolBalances(id: string, month?: string) {
    const response = await this.get<
      ApiResponse<{
        pools: Array<{
          poolKey: string;
          allocated: number;
          used: number;
          remaining: number;
        }>;
        totalAvailable: number;
        totalUsedByRg: number;
        totalAvailableForRg: number;
      }>
    >(`${this.basePath}/${id}/available-hours/pool-balances`, {
      params: { ...(month ? { month } : {}) }
    });
    return response;
  }

  public async upsertPoolAllocations(
    id: string,
    allocations: Array<{ poolKey: string; monthlyAllocation: number }>
  ) {
    const response = await this.put(
      `${this.basePath}/${id}/available-hours/pool-allocations`,
      { allocations }
    );
    return response;
  }

  public async getAvailableMilesBalance(id: string, month?: string) {
    const response = await this.get<ApiResponse<PatientMilesBalanceSummary>>(
      `${this.basePath}/${id}/available-miles/balance`,
      { params: { ...(month ? { month } : {}) } }
    );
    return response;
  }

  public async addAvailableMiles(id: string, data: AdjustPatientMilesPayload) {
    const response = await this.post(
      `${this.basePath}/${id}/available-miles/add`,
      data
    );
    return response;
  }

  public async removeAvailableMiles(
    id: string,
    data: AdjustPatientMilesPayload
  ) {
    const response = await this.post(
      `${this.basePath}/${id}/available-miles/remove`,
      data
    );
    return response;
  }

  public async resetAvailableMiles(id: string) {
    const response = await this.post(
      `${this.basePath}/${id}/available-miles/reset`,
      {}
    );
    return response;
  }

  public async getClientRelationsCalls(id: string, page = 1, limit = 20) {
    const response = await this.get<
      ApiResponse<ClientRelationsCallsHistoryResponse>
    >(`${this.basePath}/${id}/relations-calls`, {
      params: { page, limit }
    });
    return response;
  }

  public async createClientRelationsCall(
    id: string,
    data: CreateClientRelationsCallPayload
  ) {
    const response = await this.post<
      ApiResponse<{ id: string; lastCallAt?: string }>
    >(`${this.basePath}/${id}/relations-calls`, data);
    return response;
  }

  public async sendShiftForm(id: string, data: { dspIds: string[] }) {
    const response = await this.post<
      ApiResponse<{
        clientId: string;
        clientName: string;
        sentCount: number;
        sentTo: string[];
      }>
    >(`${this.basePath}/${id}/shift-form/send`, data);
    return response;
  }

  private parseAuditExportFilename(
    contentDisposition: unknown,
    contentType: string
  ): string {
    const fallback = contentType.includes('zip') ? 'audit.zip' : 'audit.csv';
    if (typeof contentDisposition !== 'string') {
      return fallback;
    }
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
    if (utf8?.[1]) {
      try {
        return decodeURIComponent(utf8[1].trim());
      } catch {
        return utf8[1].trim();
      }
    }
    const quoted = /filename="([^"]+)"/i.exec(contentDisposition);
    if (quoted?.[1]) {
      try {
        return decodeURIComponent(quoted[1]);
      } catch {
        return quoted[1];
      }
    }
    return fallback;
  }

  private async parseAuditExportBlobError(
    blob: Blob,
    fallback: string
  ): Promise<never> {
    const text = await blob.text();
    let message = fallback;
    try {
      const parsed = JSON.parse(text) as { message?: string };
      if (parsed?.message) message = parsed.message;
    } catch {
      /* not JSON */
    }
    throw new Error(message);
  }

  public async exportClientAudit(
    id: string,
    data: {
      chats?: boolean;
      notes?: boolean;
      shifts?: boolean;
      files?: boolean;
      format?: 'zip' | 'csv';
    }
  ): Promise<{ blob: Blob; filename: string }> {
    try {
      const res = await this.getInstance().post<Blob>(
        `${this.basePath}/${id}/audit-export`,
        data,
        { responseType: 'blob' }
      );
      const contentType = String(res.headers['content-type'] ?? '');
      let filename = this.parseAuditExportFilename(
        res.headers['content-disposition'],
        contentType
      );
      const blob = res.data;
      // Guard: never save a ZIP payload with a .csv name (opens blank in Calc).
      if (
        (contentType.includes('zip') ||
          filename.toLowerCase().endsWith('.zip')) &&
        filename.toLowerCase().endsWith('.csv')
      ) {
        filename = filename.replace(/\.csv$/i, '.zip');
      }
      if (blob.type === 'application/json') {
        await this.parseAuditExportBlobError(
          blob,
          'Could not export client audit package'
        );
      }
      return { blob, filename };
    } catch (error) {
      if (isAxiosError(error) && error.response?.data instanceof Blob) {
        await this.parseAuditExportBlobError(
          error.response.data,
          'Could not export client audit package'
        );
      }
      throw error;
    }
  }

  public async exportBulkClientAudit(data: {
    clientIds: string[];
    chats?: boolean;
    notes?: boolean;
    shifts?: boolean;
    files?: boolean;
  }): Promise<{ blob: Blob; filename: string }> {
    try {
      const res = await this.getInstance().post<Blob>(
        `${this.basePath}/audit-export/bulk`,
        data,
        { responseType: 'blob' }
      );
      const contentType = String(res.headers['content-type'] ?? '');
      let filename = this.parseAuditExportFilename(
        res.headers['content-disposition'],
        contentType
      );
      if (!filename.toLowerCase().endsWith('.zip')) {
        filename = `${filename.replace(/\.[^.]+$/i, '')}.zip`;
      }
      const blob = res.data;
      if (blob.type === 'application/json') {
        await this.parseAuditExportBlobError(
          blob,
          'Could not export multi-client audit package'
        );
      }
      return { blob, filename };
    } catch (error) {
      if (isAxiosError(error) && error.response?.data instanceof Blob) {
        await this.parseAuditExportBlobError(
          error.response.data,
          'Could not export multi-client audit package'
        );
      }
      throw error;
    }
  }
}

export const patientRepository = new PatientRepository();
