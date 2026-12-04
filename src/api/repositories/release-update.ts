import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  CreateReleasePayload,
  DismissReleaseUpdatesPayload,
  MarkReleaseUpdateViewedPayload,
  ReleaseAdminDTO,
  ReleaseUpdateAdminListParams,
  ReleaseUpdateAdminListResponse,
  ReleaseDTO,
  ReleaseUpdateAdminItemDTO,
  UpdateReleasePayload
} from '@api/types/release-update.dto';

export class ReleaseUpdateRepository extends BaseApiClient {
  private readonly basePath = '/release-updates';

  constructor() {
    super();
  }

  async listUnseen(): Promise<ResponseData<ReleaseDTO[]>> {
    const response = await this.get<ResponseData<ReleaseDTO[]>>(
      `${this.basePath}/unseen`
    );
    return response.data;
  }

  async listAll(): Promise<ResponseData<ReleaseDTO[]>> {
    const response = await this.get<ResponseData<ReleaseDTO[]>>(this.basePath);
    return response.data;
  }

  async listAdmin(
    params?: ReleaseUpdateAdminListParams
  ): Promise<ResponseData<ReleaseUpdateAdminListResponse>> {
    const response = await this.get<
      ResponseData<ReleaseUpdateAdminListResponse>
    >(`${this.basePath}/admin`, { params });
    return response.data;
  }

  async getAdmin(id: string): Promise<ResponseData<ReleaseAdminDTO>> {
    const response = await this.get<ResponseData<ReleaseAdminDTO>>(
      `${this.basePath}/admin/${id}`
    );
    return response.data;
  }

  async createAdmin(
    data: CreateReleasePayload
  ): Promise<ResponseData<ReleaseAdminDTO>> {
    const response = await this.post<ResponseData<ReleaseAdminDTO>>(
      `${this.basePath}/admin`,
      data
    );
    return response.data;
  }

  async updateAdmin(
    id: string,
    data: UpdateReleasePayload
  ): Promise<ResponseData<ReleaseAdminDTO>> {
    const response = await this.patch<ResponseData<ReleaseAdminDTO>>(
      `${this.basePath}/admin/${id}`,
      data
    );
    return response.data;
  }

  async deleteAdmin(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/admin/${id}`
    );
    return response.data;
  }

  async uploadVideo(
    id: string,
    video: File
  ): Promise<ResponseData<ReleaseUpdateAdminItemDTO>> {
    const body = new FormData();
    body.append('video', video);
    const response = await this.post<ResponseData<ReleaseUpdateAdminItemDTO>>(
      `${this.basePath}/admin/updates/${id}/video`,
      body
    );
    return response.data;
  }

  async removeVideo(
    id: string
  ): Promise<ResponseData<ReleaseUpdateAdminItemDTO>> {
    const response = await this.delete<ResponseData<ReleaseUpdateAdminItemDTO>>(
      `${this.basePath}/admin/updates/${id}/video`
    );
    return response.data;
  }

  async getUploadedVideoBlob(id: string): Promise<Blob> {
    const response = await this.get<Blob>(`${this.basePath}/${id}/video`, {
      responseType: 'blob'
    });
    return response.data;
  }

  /**
   * Admin preview read path: streams an uploaded video for any release,
   * published or not. Writes no read receipt and sends no notification.
   */
  async getAdminPreviewVideoBlob(updateId: string): Promise<Blob> {
    const response = await this.get<Blob>(
      `${this.basePath}/admin/updates/${updateId}/video`,
      { responseType: 'blob' }
    );
    return response.data;
  }

  async markViewed(
    id: string,
    data: MarkReleaseUpdateViewedPayload = {}
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}/viewed`,
      data
    );
    return response.data;
  }

  async dismiss(
    data: DismissReleaseUpdatesPayload = {}
  ): Promise<ResponseData<{ dismissed: number }>> {
    const response = await this.post<ResponseData<{ dismissed: number }>>(
      `${this.basePath}/dismiss`,
      data
    );
    return response.data;
  }
}

export const releaseUpdateRepository = new ReleaseUpdateRepository();
