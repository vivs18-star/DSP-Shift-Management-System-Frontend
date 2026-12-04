import { BaseApiClient } from '@api/BaseApiClient';
import {
  CreateVisitFromShiftFormPayload,
  CreateVisitFromShiftFormResponse,
  ExtractShiftFormResponse,
  ShiftFormFilesPayload
} from '@api/types/shiftForm.dto';
import { getPreferredTimezone } from '@/helper/preferredTimezone';

type ApiEnvelope<T> = {
  data: T;
  message: string;
};

export class ShiftFormRepository extends BaseApiClient {
  private readonly basePath = '/shift-forms';

  constructor() {
    super();
  }

  async listForDsp(dspId: string) {
    const response = await this.get<ApiEnvelope<ShiftFormFilesPayload>>(
      `${this.basePath}/${dspId}`
    );
    return response.data.data;
  }

  async extractForDsp(
    dspId: string,
    params: { clientId: string; file: File; timezone?: string }
  ) {
    const formData = new FormData();
    formData.append('file', params.file);
    formData.append('clientId', params.clientId);
    formData.append('timezone', params.timezone ?? getPreferredTimezone());

    const response = await this.post<ApiEnvelope<ExtractShiftFormResponse>>(
      `${this.basePath}/${dspId}/extract`,
      formData
    );
    return response.data;
  }

  async createVisitFromExtraction(
    dspId: string,
    payload: CreateVisitFromShiftFormPayload
  ) {
    const response = await this.post<
      ApiEnvelope<CreateVisitFromShiftFormResponse>
    >(`${this.basePath}/${dspId}/create-visit`, payload);
    return response.data;
  }
}

export const shiftFormRepository = new ShiftFormRepository();
