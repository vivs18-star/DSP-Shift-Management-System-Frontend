import { BaseApiClient } from '@api/BaseApiClient';
import { PaginatedData, ResponseData } from '@api/types';
import {
  CareCoordinatorCreatePayload,
  CareCoordinatorDTO,
  CareCoordinatorUpdatePayload
} from '@api/types/careCoordinator.dto';

/**
 * Care coordinators use soft delete only: DELETE sets `deletedAt` and preserves the row.
 */
export class CareCoordinatorRepository extends BaseApiClient {
  private readonly basePath = '/care-coordinators';

  constructor() {
    super();
  }

  async getList<T = CareCoordinatorDTO>(
    params: object
  ): Promise<ResponseData<PaginatedData<T>>> {
    const response = await this.get<ResponseData<PaginatedData<T>>>(
      `${this.basePath}`,
      { params }
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<CareCoordinatorDTO>> {
    const response = await this.get<ResponseData<CareCoordinatorDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async checkCareCoordinatorPhoneAvailable(
    phone: string,
    excludeCareCoordinatorId?: string
  ): Promise<ResponseData<{ available: boolean }>> {
    const response = await this.get<ResponseData<{ available: boolean }>>(
      `${this.basePath}/check-phone`,
      {
        params: {
          phone,
          ...(excludeCareCoordinatorId ? { excludeCareCoordinatorId } : {})
        }
      }
    );
    return response.data;
  }

  async create(
    data: CareCoordinatorCreatePayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      `${this.basePath}`,
      data
    );
    return response.data;
  }

  async update(
    id: string,
    data: CareCoordinatorUpdatePayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.put<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  /**
   * Soft-deletes the care coordinator (HTTP DELETE — backend sets `deletedAt`, no hard remove).
   */
  async softDelete(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async uploadFiles(
    id: string,
    formData: FormData
  ): Promise<ResponseData<unknown>> {
    const response = await this.post<ResponseData<unknown>>(
      `${this.basePath}/${id}/files`,
      formData
    );
    return response.data;
  }
}

export const careCoordinatorRepository = new CareCoordinatorRepository();
