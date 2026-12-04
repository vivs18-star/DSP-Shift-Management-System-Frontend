import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  TrainingContentDTO,
  TrainingContentListParams,
  TrainingContentListResponse,
  TrainingMediaDTO,
  UpsertTrainingContentPayload
} from '@api/types/trainingHub.dto';
import type { AxiosRequestConfig } from 'axios';

export class TrainingHubRepository extends BaseApiClient {
  private readonly basePath = '/training-hub';

  constructor() {
    super();
  }

  async listAdmin(
    params?: TrainingContentListParams
  ): Promise<ResponseData<TrainingContentListResponse>> {
    const response = await this.get<ResponseData<TrainingContentListResponse>>(
      this.basePath,
      { params }
    );
    return response.data;
  }

  async getAdmin(id: string): Promise<ResponseData<TrainingContentDTO>> {
    const response = await this.get<ResponseData<TrainingContentDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async create(
    data: UpsertTrainingContentPayload
  ): Promise<ResponseData<TrainingContentDTO>> {
    const response = await this.post<ResponseData<TrainingContentDTO>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async update(
    id: string,
    data: Partial<UpsertTrainingContentPayload>
  ): Promise<ResponseData<TrainingContentDTO>> {
    const response = await this.patch<ResponseData<TrainingContentDTO>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async publish(id: string): Promise<ResponseData<TrainingContentDTO>> {
    const response = await this.post<ResponseData<TrainingContentDTO>>(
      `${this.basePath}/${id}/publish`
    );
    return response.data;
  }

  async archive(id: string): Promise<ResponseData<TrainingContentDTO>> {
    const response = await this.post<ResponseData<TrainingContentDTO>>(
      `${this.basePath}/${id}/archive`
    );
    return response.data;
  }

  async uploadAsset(
    id: string,
    file: File,
    kind: 'asset' | 'caption' = 'asset'
  ): Promise<ResponseData<TrainingContentDTO>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('kind', kind);
    const response = await this.post<ResponseData<TrainingContentDTO>>(
      `${this.basePath}/${id}/asset`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 10 * 60 * 1000
      }
    );
    return response.data;
  }

  async listForMe(
    params?: TrainingContentListParams,
    config?: AxiosRequestConfig
  ): Promise<ResponseData<TrainingContentListResponse>> {
    const response = await this.get<ResponseData<TrainingContentListResponse>>(
      `${this.basePath}/me`,
      { ...config, params }
    );
    return response.data;
  }

  async listRecentForMe(
    limit = 8
  ): Promise<ResponseData<TrainingContentDTO[]>> {
    const response = await this.get<ResponseData<TrainingContentDTO[]>>(
      `${this.basePath}/me/recent`,
      { params: { limit } }
    );
    return response.data;
  }

  async getForMe(
    id: string,
    config?: AxiosRequestConfig
  ): Promise<ResponseData<TrainingContentDTO>> {
    const response = await this.get<ResponseData<TrainingContentDTO>>(
      `${this.basePath}/me/${id}`,
      config
    );
    return response.data;
  }

  async getMediaForMe(
    id: string,
    config?: AxiosRequestConfig
  ): Promise<ResponseData<TrainingMediaDTO>> {
    const response = await this.get<ResponseData<TrainingMediaDTO>>(
      `${this.basePath}/me/${id}/media`,
      config
    );
    return response.data;
  }

  /**
   * Admin preview: signed media URLs for content in any status (draft,
   * published, archived). Read-only — never publishes or records tracking.
   */
  async getPreviewMedia(id: string): Promise<ResponseData<TrainingMediaDTO>> {
    const response = await this.get<ResponseData<TrainingMediaDTO>>(
      `${this.basePath}/${id}/preview-media`
    );
    return response.data;
  }
}

export const trainingHubRepository = new TrainingHubRepository();
