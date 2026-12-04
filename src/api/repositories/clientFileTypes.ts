import { BaseApiClient } from '@api/BaseApiClient';
import {
  ClientFileTypeDTO,
  ClientFileTypesPageDTO,
  ClientFileTypesQueryDTO,
  ClientFileTypeWriteDTO,
  RequiredFileGapsDTO
} from '@api/types/clientFileType.dto';

type ApiEnvelope<T> = {
  data: T;
  message: string;
};

export class ClientFileTypesRepository extends BaseApiClient {
  private readonly basePath = '/client-file-types';

  constructor() {
    super();
  }

  async getAll(includeInactive = false) {
    const response = await this.get<ApiEnvelope<ClientFileTypeDTO[]>>(
      this.basePath,
      { params: includeInactive ? { includeInactive: true } : undefined }
    );
    return response.data;
  }

  async getPaginated(params: ClientFileTypesQueryDTO) {
    const response = await this.get<ApiEnvelope<ClientFileTypesPageDTO>>(
      this.basePath,
      { params }
    );
    return response.data;
  }

  async create(data: ClientFileTypeWriteDTO) {
    const response = await this.post<ApiEnvelope<ClientFileTypeDTO>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async update(id: string, data: Partial<ClientFileTypeWriteDTO>) {
    const response = await this.patch<ApiEnvelope<ClientFileTypeDTO>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async remove(id: string) {
    const response = await this.delete<ApiEnvelope<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getRequiredFileGaps(clientId: string) {
    const response = await this.get<ApiEnvelope<RequiredFileGapsDTO>>(
      `/patient/${clientId}/required-file-gaps`
    );
    return response.data;
  }
}

export const clientFileTypesRepository = new ClientFileTypesRepository();
