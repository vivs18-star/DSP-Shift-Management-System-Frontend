import { BaseApiClient } from '@api/BaseApiClient';
import {
  GeofenceNotificationBulkDTO,
  GeofenceNotificationSettingDTO,
  GeofenceNotificationSettingWriteDTO
} from '@api/types/geofenceNotification.dto';

type ApiEnvelope<T> = {
  data: T;
  message: string;
};

export class GeofenceNotificationRepository extends BaseApiClient {
  private readonly basePath = '/geofence-notifications';

  constructor() {
    super();
  }

  async getAll() {
    const response = await this.get<
      ApiEnvelope<GeofenceNotificationSettingDTO[]>
    >(this.basePath);
    return response.data;
  }

  async create(data: GeofenceNotificationSettingWriteDTO) {
    const response = await this.post<
      ApiEnvelope<GeofenceNotificationSettingDTO>
    >(this.basePath, data);
    return response.data;
  }

  async update(id: string, data: Partial<GeofenceNotificationSettingWriteDTO>) {
    const response = await this.patch<
      ApiEnvelope<GeofenceNotificationSettingDTO>
    >(`${this.basePath}/${id}`, data);
    return response.data;
  }

  async remove(id: string) {
    const response = await this.delete<ApiEnvelope<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async replaceAll(data: GeofenceNotificationBulkDTO) {
    const response = await this.put<
      ApiEnvelope<GeofenceNotificationSettingDTO[]>
    >(`${this.basePath}/bulk`, data);
    return response.data;
  }
}

export const geofenceNotificationRepository =
  new GeofenceNotificationRepository();
