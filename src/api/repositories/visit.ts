import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { BlurBlankDetectResponseDTO } from '@api/types/imageValidation.dto';
import {
  AllVisitsResponse,
  AiValidateSubmitPayload,
  AiValidationSubmitResult,
  type ApproveMileageClaimPayload,
  type ApproveVisitPayload,
  BillingExportResponseDTO,
  BillingReportRowDTO
} from '@api/types/visits.dto';
import { AxiosResponse } from 'axios';

import { getPreferredTimezone } from '@/helper/preferredTimezone';
import type { InfinitePageResponse, NewShiftSchemaType } from '@/types';

import type { FamilyShiftFreeformNote } from '@api/repositories/familyPortal';

const MY_ACTIVE_VISIT_TIMEOUT_MS = 10_000;

export interface VisitUpdatesPayload {
  modifiedVisits?: NewShiftSchemaType[];
  deletedVisits?: { id: string; deletedAt?: string | null }[];
  /** Server clock when the delta was evaluated — prefer over the device clock. */
  syncedAt?: string;
}

/** Shift history for a single client; not paginated by the endpoint. */
export interface ClientShiftHistory {
  rows: AllVisitsResponse[];
}

export class VisitRepository extends BaseApiClient {
  private readonly basePath = '/visit';

  constructor() {
    super(); // Inherits all interceptors and HTTP methods
  }

  async create(data: FormData): Promise<AxiosResponse> {
    return this.post(`${this.basePath}`, data);
  }

  async bulkUpsert(data: FormData): Promise<AxiosResponse> {
    return this.post(`${this.basePath}/bulk-upsert`, data);
  }

  /**
   * Returns a paginated page of visits; `T` lets callers narrow the row shape.
   * DSP callers get a different payload — every visit under `data`, no `rows` —
   * so DSP-capable callers must read it through `extractVisitListRows`.
   */
  async getAll<T = AllVisitsResponse>(
    params?: object
  ): Promise<ResponseData<InfinitePageResponse<T>>> {
    const response = await this.get<ResponseData<InfinitePageResponse<T>>>(
      this.basePath,
      {
        params: {
          ...params
        }
      }
    );

    return response.data;
  }

  async getUpdated(
    lastSyncEpoch: number
  ): Promise<ResponseData<VisitUpdatesPayload>> {
    const response = await this.get<ResponseData<VisitUpdatesPayload>>(
      `${this.basePath}/updated/${lastSyncEpoch}`
    );
    return response.data;
  }

  /**
   * The signed-in DSP's RUNNING visit, or `null` (`GET /visit/me/active`).
   * Small and fast, so the Clock In gate can settle without waiting for the
   * full offline sync (#1045).
   */
  async getMyActiveVisit(): Promise<
    ResponseData<Partial<NewShiftSchemaType> | null>
  > {
    const response = await this.get<
      ResponseData<Partial<NewShiftSchemaType> | null>
    >(`${this.basePath}/me/active`, { timeout: MY_ACTIVE_VISIT_TIMEOUT_MS });
    return response.data;
  }

  async getById(id: string, columns?: string[]): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/${id}`, {
      params: {
        columns
      }
    });
  }

  async getUserVisitStatistics(): Promise<AxiosResponse> {
    const timeZone = getPreferredTimezone();
    return this.get(`${this.basePath}/visit-statistics`, {
      params: {
        timeZone
      }
    });
  }

  async getOrgVisitStatistics(): Promise<AxiosResponse> {
    const timeZone = getPreferredTimezone();
    return this.get(`${this.basePath}/org-statistics`, {
      params: {
        timeZone
      }
    });
  }

  async getReportStatistics(params?: object): Promise<
    ResponseData<{
      totalShifts: number;
      totalHours: string;
      uniqueDsps: number;
      uniqueClients: number;
    }>
  > {
    const response = await this.get(`${this.basePath}/statistics`, {
      params: {
        ...params
      }
    });
    return response.data as ResponseData<{
      totalShifts: number;
      totalHours: string;
      uniqueDsps: number;
      uniqueClients: number;
    }>;
  }

  async getClientShiftHistory(params: {
    clientId: string;
    columns?: string[];
  }): Promise<ResponseData<ClientShiftHistory>> {
    const { clientId, ...rest } = params;
    const response = await this.get<ResponseData<ClientShiftHistory>>(
      `${this.basePath}/history/${clientId}`,
      { params: rest }
    );
    return response.data;
  }

  async getQueueForClient(clientId: string): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/queue/${clientId}`);
  }

  async getPendingHoursReport(
    startDate: string,
    endDate: string
  ): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/pending-hours-report`, {
      params: { startDate, endDate }
    });
  }

  async approveVisit(
    id: string,
    payload: ApproveVisitPayload
  ): Promise<AxiosResponse> {
    return this.post(`${this.basePath}/${id}/approve`, payload);
  }

  async rejectVisit(
    id: string,
    payload: { reason: string }
  ): Promise<AxiosResponse> {
    return this.post(`${this.basePath}/${id}/reject`, payload);
  }

  async approveMileageClaim(
    id: string,
    payload: ApproveMileageClaimPayload
  ): Promise<AxiosResponse> {
    return this.post(`${this.basePath}/${id}/mileage/approve`, payload);
  }

  async rejectMileageClaim(
    id: string,
    payload: { rejectionReason: string }
  ): Promise<AxiosResponse> {
    return this.post(`${this.basePath}/${id}/mileage/reject`, payload);
  }

  async getBillingReport(params?: object): Promise<
    ResponseData<{
      rows: BillingReportRowDTO[];
      total: number;
      page: number;
      limit: number;
      hasMore: boolean;
    }>
  > {
    const response = await this.get(`${this.basePath}/billing-report`, {
      params: {
        ...params
      }
    });
    return response.data as ResponseData<{
      rows: BillingReportRowDTO[];
      total: number;
      page: number;
      limit: number;
      hasMore: boolean;
    }>;
  }

  async exportBillingReport(payload: {
    visitIds: string[];
    filters?: Record<string, unknown>;
    excludeFlagged?: boolean;
  }): Promise<ResponseData<BillingExportResponseDTO>> {
    const response = await this.post(
      `${this.basePath}/billing-export`,
      payload
    );
    return response.data as ResponseData<BillingExportResponseDTO>;
  }

  async update(
    id: string,
    data: Partial<NewShiftSchemaType> | FormData
  ): Promise<AxiosResponse> {
    return this.put(`${this.basePath}/${id}`, data);
  }

  async validateAiSubmit(
    id: string,
    payload: AiValidateSubmitPayload = {}
  ): Promise<ResponseData<AiValidationSubmitResult>> {
    const response = await this.post(
      `${this.basePath}/${id}/ai-validate-submit`,
      payload
    );
    return response.data as ResponseData<AiValidationSubmitResult>;
  }

  async blurBlankDetect(
    imageBase64: string
  ): Promise<ResponseData<BlurBlankDetectResponseDTO>> {
    const response = await this.post(
      `${this.basePath}/image/blur-blank-detect`,
      {
        image_base64: imageBase64
      }
    );
    return response.data as ResponseData<BlurBlankDetectResponseDTO>;
  }

  async deleteVisit(id: string): Promise<AxiosResponse> {
    return this.delete(`${this.basePath}/${id}`);
  }

  async markClockOutReminderSent(
    visitId: string,
    reason: 'geofence' | 'hours' = 'hours'
  ): Promise<ResponseData<{ alreadySent: boolean }>> {
    const response = await this.post<ResponseData<{ alreadySent: boolean }>>(
      `${this.basePath}/${visitId}/clock-out-reminder-sent`,
      { reason }
    );
    return response.data;
  }

  async getFamilyFreeformNotes(
    visitId: string,
    params: { page?: number; limit?: number } = {}
  ) {
    const response = await this.get<
      ResponseData<{
        notes: FamilyShiftFreeformNote[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>
    >(`${this.basePath}/${visitId}/family-freeform-notes`, { params });
    return response.data.data;
  }
  async toggleExternalTwoToOne(
    visitId: string,
    on: boolean
  ): Promise<
    ResponseData<{ careSessionId: string; externalTwoToOne: boolean }>
  > {
    const response = await this.patch<
      ResponseData<{ careSessionId: string; externalTwoToOne: boolean }>
    >(`${this.basePath}/${visitId}/external-two-to-one`, { on });
    return response.data;
  }

  async getExternalTwoToOneStatus(visitId: string): Promise<
    ResponseData<{
      externalTwoToOne: boolean;
      internalTwoToOne?: boolean;
      intervals: { startedAt: string; endedAt: string | null }[];
    }>
  > {
    const response = await this.get<
      ResponseData<{
        externalTwoToOne: boolean;
        internalTwoToOne?: boolean;
        intervals: { startedAt: string; endedAt: string | null }[];
      }>
    >(`${this.basePath}/${visitId}/external-two-to-one`);
    return response.data;
  }

  async checkSafeZoneLocation(
    visitId: string,
    coords: { latitude: number; longitude: number }
  ): Promise<ResponseData<{ evaluated: boolean }>> {
    const response = await this.post<ResponseData<{ evaluated: boolean }>>(
      `${this.basePath}/${visitId}/geofence-check`,
      coords
    );
    return response.data;
  }
}

// Export singleton instance
export const visitRepository = new VisitRepository();
