import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  CreateFormSubmissionPayload,
  FormSubmissionDTO,
  FormEntityScope,
  FormSubmissionStatus
} from './types';

export interface ListFormSubmissionsFilters {
  page?: number;
  limit?: number;
  all?: boolean;
  templateId?: string;
  entityType?: FormEntityScope;
  entityId?: string;
  status?: FormSubmissionStatus;
}

export interface PaginatedFormSubmissions {
  data: FormSubmissionDTO[];
  total: number;
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

export class FormSubmissionRepository extends BaseApiClient {
  private readonly basePath = '/form-submission';

  constructor() {
    super();
  }

  async list(
    filters: ListFormSubmissionsFilters = {}
  ): Promise<ResponseData<PaginatedFormSubmissions>> {
    const response = await this.get<ResponseData<PaginatedFormSubmissions>>(
      this.basePath,
      { params: filters }
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<FormSubmissionDTO>> {
    const response = await this.get<ResponseData<FormSubmissionDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async create(
    payload: CreateFormSubmissionPayload | FormData
  ): Promise<ResponseData<FormSubmissionDTO>> {
    const response = await this.post<ResponseData<FormSubmissionDTO>>(
      this.basePath,
      payload
    );
    return response.data;
  }

  async getClientCarePlans(
    clientId: string
  ): Promise<ResponseData<FormSubmissionDTO[]>> {
    const response = await this.get<ResponseData<FormSubmissionDTO[]>>(
      `${this.basePath}/client/${clientId}/care-plans`
    );
    return response.data;
  }

  async getDspClientCarePlans(
    clientId: string
  ): Promise<ResponseData<FormSubmissionDTO[]>> {
    const response = await this.get<ResponseData<FormSubmissionDTO[]>>(
      `${this.basePath}/dsp/client/${clientId}/care-plans`
    );
    return response.data;
  }

  async update(
    id: string,
    payload: { data: FormSubmissionDTO['data'] } | FormData
  ): Promise<ResponseData<FormSubmissionDTO>> {
    const response = await this.patch<ResponseData<FormSubmissionDTO>>(
      `${this.basePath}/${id}`,
      payload
    );
    return response.data;
  }

  async remove(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }
}

export const formSubmissionRepository = new FormSubmissionRepository();
