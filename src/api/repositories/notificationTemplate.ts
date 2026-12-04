import { BaseApiClient } from '@api/BaseApiClient';
import { PaginatedData, ResponseData } from '@api/types';
import {
  CreateNotificationTemplatePayload,
  NotificationBuilderOptionsDTO,
  NotificationBuilderOptionsParams,
  NotificationCatalogModuleDTO,
  NotificationTemplateAvailabilityDTO,
  NotificationTemplateDTO,
  UpdateNotificationTemplatePayload,
  UpsertNotificationTemplateAvailabilityPayload
} from '@api/types/notificationTemplate.dto';

export class NotificationTemplateRepository extends BaseApiClient {
  private readonly basePath = '/notification-templates';

  async getNotificationTemplate(
    id: string
  ): Promise<ResponseData<NotificationTemplateDTO>> {
    const response = await this.get<ResponseData<NotificationTemplateDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getCatalog(): Promise<ResponseData<NotificationCatalogModuleDTO[]>> {
    const response = await this.get<
      ResponseData<NotificationCatalogModuleDTO[]>
    >(`${this.basePath}/catalog`);
    return response.data;
  }

  async getBuilderOptions(
    params: NotificationBuilderOptionsParams
  ): Promise<ResponseData<NotificationBuilderOptionsDTO>> {
    const response = await this.get<
      ResponseData<NotificationBuilderOptionsDTO>
    >(`${this.basePath}/builder-options`, { params });
    return response.data;
  }

  async getNotificationTemplates(
    params?: object
  ): Promise<ResponseData<PaginatedData<NotificationTemplateDTO>>> {
    const response = await this.get<
      ResponseData<PaginatedData<NotificationTemplateDTO>>
    >(this.basePath, { params });
    return response.data;
  }

  async createNotificationTemplate(
    data: CreateNotificationTemplatePayload
  ): Promise<ResponseData<NotificationTemplateDTO>> {
    const response = await this.post<ResponseData<NotificationTemplateDTO>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async getAvailability(): Promise<
    ResponseData<NotificationTemplateAvailabilityDTO[]>
  > {
    const response = await this.get<
      ResponseData<NotificationTemplateAvailabilityDTO[]>
    >(`${this.basePath}/availability/list`);
    return response.data;
  }

  async upsertAvailability(
    data: UpsertNotificationTemplateAvailabilityPayload
  ): Promise<ResponseData<NotificationTemplateAvailabilityDTO>> {
    const response = await this.put<
      ResponseData<NotificationTemplateAvailabilityDTO>
    >(`${this.basePath}/availability`, data);
    return response.data;
  }

  async updateNotificationTemplate(
    id: string,
    data: UpdateNotificationTemplatePayload
  ): Promise<ResponseData<NotificationTemplateDTO>> {
    const response = await this.put<ResponseData<NotificationTemplateDTO>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async updateNotificationTemplateStatus(
    id: string,
    isActive: boolean
  ): Promise<ResponseData<NotificationTemplateDTO>> {
    const response = await this.put<ResponseData<NotificationTemplateDTO>>(
      `${this.basePath}/${id}/status`,
      { isActive }
    );
    return response.data;
  }

  async deleteNotificationTemplate(
    id: string
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }
}

export const notificationTemplateRepository =
  new NotificationTemplateRepository();
