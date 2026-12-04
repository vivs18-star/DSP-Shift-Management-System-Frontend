import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  FormTemplateDTO,
  FormTemplateVersionDTO,
  FormTemplateVersionSnapshotDTO,
  DiscardDraftVersionResponse,
  FormTemplateDetailResponse,
  CreateFormTemplatePayload,
  UpdateFormTemplatePayload,
  UpdateVersionPayload,
  CreateNewVersionResponse,
  ListFormTemplatesFilters,
  PaginatedFormTemplates
} from './types';

export class FormTemplateRepository extends BaseApiClient {
  private readonly basePath = '/form-template';

  constructor() {
    super();
  }

  async list(
    filters: ListFormTemplatesFilters = {}
  ): Promise<ResponseData<FormTemplateDTO[]>> {
    const response = await this.get<ResponseData<FormTemplateDTO[]>>(
      this.basePath,
      { params: filters }
    );
    return response.data;
  }

  async listPaginated(
    filters: ListFormTemplatesFilters = {}
  ): Promise<ResponseData<PaginatedFormTemplates>> {
    const response = await this.get<ResponseData<PaginatedFormTemplates>>(
      this.basePath,
      { params: filters }
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<FormTemplateDetailResponse>> {
    const response = await this.get<ResponseData<FormTemplateDetailResponse>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async listCarePlansForClient(
    clientId: string
  ): Promise<ResponseData<FormTemplateDTO[]>> {
    const response = await this.get<ResponseData<FormTemplateDTO[]>>(
      `${this.basePath}/care-plans`,
      { params: { clientId } }
    );
    return response.data;
  }

  async listEmergencyPlanTemplates(): Promise<ResponseData<FormTemplateDTO[]>> {
    const response = await this.get<ResponseData<FormTemplateDTO[]>>(
      `${this.basePath}/emergency-plans`
    );
    return response.data;
  }

  async create(
    data: CreateFormTemplatePayload
  ): Promise<ResponseData<FormTemplateDTO>> {
    const response = await this.post<ResponseData<FormTemplateDTO>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async update(
    id: string,
    data: UpdateFormTemplatePayload
  ): Promise<ResponseData<FormTemplateDTO>> {
    const response = await this.patch<ResponseData<FormTemplateDTO>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async publish(
    id: string,
    notes?: string
  ): Promise<ResponseData<FormTemplateDTO>> {
    const response = await this.patch<ResponseData<FormTemplateDTO>>(
      `${this.basePath}/${id}/publish`,
      { notes }
    );
    return response.data;
  }

  async retire(id: string): Promise<ResponseData<FormTemplateDTO>> {
    const response = await this.patch<ResponseData<FormTemplateDTO>>(
      `${this.basePath}/${id}/retire`
    );
    return response.data;
  }

  async createNewVersion(
    id: string
  ): Promise<ResponseData<CreateNewVersionResponse>> {
    const response = await this.post<ResponseData<CreateNewVersionResponse>>(
      `${this.basePath}/${id}/new-version`
    );
    return response.data;
  }

  async getVersions(
    id: string
  ): Promise<ResponseData<FormTemplateVersionDTO[]>> {
    const response = await this.get<ResponseData<FormTemplateVersionDTO[]>>(
      `${this.basePath}/${id}/versions`
    );
    return response.data;
  }

  async getVersion(
    id: string,
    version: number
  ): Promise<ResponseData<FormTemplateVersionDTO>> {
    const response = await this.get<ResponseData<FormTemplateVersionDTO>>(
      `${this.basePath}/${id}/versions/${version}`
    );
    return response.data;
  }

  async getVersionSnapshot(
    id: string,
    version: number
  ): Promise<ResponseData<FormTemplateVersionSnapshotDTO>> {
    const response = await this.get<
      ResponseData<FormTemplateVersionSnapshotDTO>
    >(`${this.basePath}/${id}/versions/${version}/snapshot`);
    return response.data;
  }

  async discardDraftVersion(
    id: string,
    version: number
  ): Promise<ResponseData<DiscardDraftVersionResponse>> {
    const response = await this.delete<
      ResponseData<DiscardDraftVersionResponse>
    >(`${this.basePath}/${id}/versions/${version}`);
    return response.data;
  }

  async updateVersion(
    id: string,
    version: number,
    data: UpdateVersionPayload
  ): Promise<ResponseData<FormTemplateVersionDTO>> {
    const response = await this.patch<ResponseData<FormTemplateVersionDTO>>(
      `${this.basePath}/${id}/versions/${version}`,
      data
    );
    return response.data;
  }

  async publishVersion(
    id: string,
    version: number,
    notes?: string
  ): Promise<ResponseData<FormTemplateDTO>> {
    const response = await this.patch<ResponseData<FormTemplateDTO>>(
      `${this.basePath}/${id}/versions/${version}/publish`,
      { notes }
    );
    return response.data;
  }
}

export const formTemplateRepository = new FormTemplateRepository();
