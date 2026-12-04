import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  FormFolderDTO,
  CreateFormFolderPayload,
  UpdateFormFolderPayload,
  MoveTemplatePayload,
  BulkMoveTemplatePayload,
  FolderContentsResponse
} from './form-folder-types';
import type { FormTemplateDTO } from './types';

export class FormFolderRepository extends BaseApiClient {
  private readonly basePath = '/form-folder';

  constructor() {
    super();
  }

  async list(): Promise<ResponseData<FormFolderDTO[]>> {
    const response = await this.get<ResponseData<FormFolderDTO[]>>(
      this.basePath
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<FormFolderDTO>> {
    const response = await this.get<ResponseData<FormFolderDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async tree(): Promise<ResponseData<FormFolderDTO[]>> {
    const response = await this.get<ResponseData<FormFolderDTO[]>>(
      `${this.basePath}/tree`
    );
    return response.data;
  }

  async contents(
    id: string,
    params?: Record<string, string | number | boolean>
  ): Promise<ResponseData<FolderContentsResponse>> {
    const response = await this.get<ResponseData<FolderContentsResponse>>(
      `${this.basePath}/${id}/contents`,
      { params }
    );
    return response.data;
  }

  async create(
    payload: CreateFormFolderPayload
  ): Promise<ResponseData<FormFolderDTO>> {
    const response = await this.post<ResponseData<FormFolderDTO>>(
      this.basePath,
      payload
    );
    return response.data;
  }

  async update(
    id: string,
    payload: UpdateFormFolderPayload
  ): Promise<ResponseData<FormFolderDTO>> {
    const response = await this.patch<ResponseData<FormFolderDTO>>(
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

  async moveTemplate(
    templateId: string,
    payload: MoveTemplatePayload
  ): Promise<ResponseData<FormTemplateDTO>> {
    const response = await this.patch<ResponseData<FormTemplateDTO>>(
      `/form-template/${templateId}/move`,
      payload
    );
    return response.data;
  }

  async bulkMoveTemplates(
    payload: BulkMoveTemplatePayload
  ): Promise<ResponseData<{ movedCount: number }>> {
    const response = await this.patch<ResponseData<{ movedCount: number }>>(
      '/form-template/bulk-move',
      payload
    );
    return response.data;
  }
}

export const formFolderRepository = new FormFolderRepository();
