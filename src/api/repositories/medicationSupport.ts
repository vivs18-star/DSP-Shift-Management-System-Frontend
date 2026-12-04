import { BaseApiClient } from '@api/BaseApiClient';
import { BASE_URL } from '@constant/index';
import axios, { type AxiosRequestConfig } from 'axios';

import type {
  CreateMedicationLogEntryPayload,
  CreateMedSupportSessionPayload,
  MedicationLogDayDTO,
  MedicationLogEntryDTO,
  MedicationSupportAccessStatus,
  MedicationSupportGeneratedAccess,
  MedSupportSessionResponse
} from '@api/types/medicationSupport.dto';

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data: T;
};

export class MedicationSupportRepository extends BaseApiClient {
  private readonly basePath = '/medication-support';

  constructor() {
    super();
  }

  async getAccessStatus(
    patientId: string
  ): Promise<MedicationSupportAccessStatus> {
    const response = await this.get<ApiEnvelope<MedicationSupportAccessStatus>>(
      `${this.basePath}/patients/${patientId}/access`
    );
    return response.data.data;
  }

  async setEnabled(
    patientId: string,
    enabled: boolean
  ): Promise<MedicationSupportAccessStatus> {
    const response = await this.patch<
      ApiEnvelope<MedicationSupportAccessStatus>
    >(`${this.basePath}/patients/${patientId}/enabled`, { enabled });
    return response.data.data;
  }

  async generateAccess(
    patientId: string
  ): Promise<MedicationSupportGeneratedAccess> {
    const response = await this.post<
      ApiEnvelope<MedicationSupportGeneratedAccess>
    >(`${this.basePath}/patients/${patientId}/access`);
    return response.data.data;
  }

  async revokeAccess(patientId: string): Promise<{ revoked: boolean }> {
    const response = await this.delete<ApiEnvelope<{ revoked: boolean }>>(
      `${this.basePath}/patients/${patientId}/access`
    );
    return response.data.data;
  }

  async listEntries(
    patientId: string,
    date?: string
  ): Promise<MedicationLogDayDTO> {
    const response = await this.get<ApiEnvelope<MedicationLogDayDTO>>(
      `${this.basePath}/patients/${patientId}/entries`,
      { params: date ? { date } : undefined }
    );
    return response.data.data;
  }

  async createStaffEntry(
    patientId: string,
    payload: CreateMedicationLogEntryPayload
  ): Promise<MedicationLogEntryDTO> {
    const response = await this.post<ApiEnvelope<MedicationLogEntryDTO>>(
      `${this.basePath}/patients/${patientId}/entries`,
      payload
    );
    return response.data.data;
  }

  async updateStaffEntry(
    patientId: string,
    entryId: string,
    payload: CreateMedicationLogEntryPayload
  ): Promise<MedicationLogEntryDTO> {
    const response = await this.patch<ApiEnvelope<MedicationLogEntryDTO>>(
      `${this.basePath}/patients/${patientId}/entries/${encodeURIComponent(entryId)}`,
      payload
    );
    return response.data.data;
  }

  async deleteStaffEntry(
    patientId: string,
    entryId: string
  ): Promise<{ deleted: boolean }> {
    const response = await this.delete<ApiEnvelope<{ deleted: boolean }>>(
      `${this.basePath}/patients/${patientId}/entries/${encodeURIComponent(entryId)}`
    );
    return response.data.data;
  }

  async voidEntry(
    patientId: string,
    entryId: string,
    reason?: string
  ): Promise<MedicationLogEntryDTO> {
    const response = await this.post<ApiEnvelope<MedicationLogEntryDTO>>(
      `${this.basePath}/patients/${patientId}/entries/${entryId}/void`,
      { reason }
    );
    return response.data.data;
  }

  private publicClient(sessionToken?: string) {
    const instance = axios.create({ baseURL: `${BASE_URL}/api` });
    return {
      post: async <T>(
        url: string,
        data?: unknown,
        config?: AxiosRequestConfig
      ) => {
        const res = await instance.post<T>(url, data, {
          ...config,
          headers: {
            ...config?.headers,
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
          }
        });
        return res.data;
      },
      get: async <T>(url: string, config?: AxiosRequestConfig) => {
        const res = await instance.get<T>(url, {
          ...config,
          headers: {
            ...config?.headers,
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
          }
        });
        return res.data;
      },
      patch: async <T>(
        url: string,
        data?: unknown,
        config?: AxiosRequestConfig
      ) => {
        const res = await instance.patch<T>(url, data, {
          ...config,
          headers: {
            ...config?.headers,
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
          }
        });
        return res.data;
      },
      delete: async <T>(url: string, config?: AxiosRequestConfig) => {
        const res = await instance.delete<T>(url, {
          ...config,
          headers: {
            ...config?.headers,
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
          }
        });
        return res.data;
      }
    };
  }

  async createPublicSession(
    accessToken: string,
    payload: CreateMedSupportSessionPayload
  ): Promise<MedSupportSessionResponse> {
    const client = this.publicClient();
    const response = await client.post<ApiEnvelope<MedSupportSessionResponse>>(
      `${this.basePath}/public/${encodeURIComponent(accessToken)}/session`,
      payload
    );
    return response.data;
  }

  async getToday(
    accessToken: string,
    sessionToken: string,
    date?: string
  ): Promise<MedicationLogDayDTO> {
    const client = this.publicClient(sessionToken);
    const response = await client.get<ApiEnvelope<MedicationLogDayDTO>>(
      `${this.basePath}/public/${encodeURIComponent(accessToken)}/today`,
      { params: date ? { date } : undefined }
    );
    return response.data;
  }

  async createPublicEntry(
    accessToken: string,
    sessionToken: string,
    payload: CreateMedicationLogEntryPayload
  ): Promise<MedicationLogEntryDTO> {
    const client = this.publicClient(sessionToken);
    const response = await client.post<ApiEnvelope<MedicationLogEntryDTO>>(
      `${this.basePath}/public/${encodeURIComponent(accessToken)}/entries`,
      payload
    );
    return response.data;
  }

  async updatePublicEntry(
    accessToken: string,
    sessionToken: string,
    entryId: string,
    payload: CreateMedicationLogEntryPayload
  ): Promise<MedicationLogEntryDTO> {
    const client = this.publicClient(sessionToken);
    const response = await client.patch<ApiEnvelope<MedicationLogEntryDTO>>(
      `${this.basePath}/public/${encodeURIComponent(accessToken)}/entries/${encodeURIComponent(entryId)}`,
      payload
    );
    return response.data;
  }

  async deletePublicEntry(
    accessToken: string,
    sessionToken: string,
    entryId: string
  ): Promise<{ deleted: boolean }> {
    const client = this.publicClient(sessionToken);
    const response = await client.delete<ApiEnvelope<{ deleted: boolean }>>(
      `${this.basePath}/public/${encodeURIComponent(accessToken)}/entries/${encodeURIComponent(entryId)}`
    );
    return response.data;
  }
}

export const medicationSupportRepository = new MedicationSupportRepository();
