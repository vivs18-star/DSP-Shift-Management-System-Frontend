export type GeofenceNotificationChannel = 'IN_APP' | 'EMAIL';

export type GeofenceNotificationFrequencyKind =
  | 'ONCE_PER_SHIFT'
  | 'DAILY'
  | 'WEEKLY'
  | 'EVERY_N_HOURS'
  | 'N_TIMES_PER_DAY';

export interface GeofenceNotificationSettingDTO {
  id: string;
  orgId: string;
  name: string;
  dspIds: string[];
  userIds: string[];
  groupIds: string[];
  channels: GeofenceNotificationChannel[];
  frequencyKind: GeofenceNotificationFrequencyKind;
  intervalHours?: number | null;
  timesPerDay?: number | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface GeofenceNotificationRuleDTO {
  id?: string;
  dspId: string;
  userIds: string[];
  groupIds: string[];
  channels: GeofenceNotificationChannel[];
  frequencyKind: GeofenceNotificationFrequencyKind;
  intervalHours?: number | null;
  timesPerDay?: number | null;
}

export interface GeofenceNotificationBulkDTO {
  channels?: GeofenceNotificationChannel[];
  rules: GeofenceNotificationRuleDTO[];
}

export interface GeofenceNotificationSettingWriteDTO {
  name: string;
  dspIds: string[];
  userIds: string[];
  groupIds: string[];
  channels: GeofenceNotificationChannel[];
  frequencyKind: GeofenceNotificationFrequencyKind;
  intervalHours?: number | null;
  timesPerDay?: number | null;
  isActive?: boolean;
}
