import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  NotificationDTO,
  NotificationIDBSchema
} from '@api/types/notification.dto';

export class NotificationRepository extends BaseApiClient {
  private readonly basePath = '/notification';

  constructor() {
    super();
  }

  async createNotification(
    notification: NotificationIDBSchema
  ): Promise<ResponseData<Notification[]>> {
    const response = await this.post<ResponseData<Notification[]>>(
      `${this.basePath}`,
      notification
    );
    return response.data;
  }

  async getAllNotifications(params?: {
    page?: number;
    limit?: number;
    all?: boolean;
    event?: string;
    status?: string;
  }): Promise<ResponseData<Notification[]>> {
    const response = await this.get<ResponseData<Notification[]>>(
      `${this.basePath}`,
      {
        params: params ?? { page: 1, limit: 20 }
      }
    );
    return response.data;
  }

  async getEventGroupSummaries(): Promise<
    ResponseData<
      Array<{
        id: string;
        total: number;
        unread: number;
        mostRecentAt: string | null;
      }>
    >
  > {
    const response = await this.get<
      ResponseData<
        Array<{
          id: string;
          total: number;
          unread: number;
          mostRecentAt: string | null;
        }>
      >
    >(`${this.basePath}/event-groups`);
    return response.data;
  }

  async getUnreadCount(): Promise<ResponseData<{ count: number }>> {
    const response = await this.get<ResponseData<{ count: number }>>(
      `${this.basePath}/unread-count`
    );
    return response.data;
  }

  async getNotificationsAfterTime(
    timestamp: number
  ): Promise<ResponseData<Notification[]>> {
    const response = await this.get<ResponseData<Notification[]>>(
      `${this.basePath}/${timestamp}`
    );
    return response.data;
  }

  async updateNotifications(
    notifications: NotificationDTO[]
  ): Promise<ResponseData<Notification[]>> {
    const response = await this.put<ResponseData<Notification[]>>(
      `${this.basePath}/update`,
      notifications
    );
    return response.data;
  }

  async markAsRead(ids: string[]): Promise<ResponseData<Notification[]>> {
    const response = await this.put<ResponseData<Notification[]>>(
      `${this.basePath}/mark-as-read`,
      { ids }
    );
    return response.data;
  }

  async markAllAsRead(): Promise<ResponseData<Notification[]>> {
    const response = await this.put<ResponseData<Notification[]>>(
      `${this.basePath}/mark-all-as-read`
    );
    return response.data;
  }

  async markAllAsCleared(): Promise<ResponseData<Notification[]>> {
    const response = await this.put<ResponseData<Notification[]>>(
      `${this.basePath}/mark-all-as-cleared`
    );
    return response.data;
  }
}

export const notificationRepository = new NotificationRepository();
