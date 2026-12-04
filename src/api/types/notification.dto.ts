import { NOTIFICATION_EVENTS, NOTIFICATION_STATUS } from '@constant/index';

export interface NotificationDTO {
  id: string;
  title: string;
  message: string;
  event: keyof typeof NOTIFICATION_EVENTS;
  status: (typeof NOTIFICATION_STATUS)[keyof typeof NOTIFICATION_STATUS];
  channel?: string;
  createdAt: string;
  visitId?: string | null;
}

export interface NotificationIDBSchema {
  id: string;
  title: string;
  message: string;
  event: keyof typeof NOTIFICATION_EVENTS;
  status: (typeof NOTIFICATION_STATUS)[keyof typeof NOTIFICATION_STATUS];
  isChanged: number;
  channel?: string;
  createdAt: string;
  visitId?: string | null;
}
