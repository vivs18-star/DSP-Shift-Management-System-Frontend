export type RemainingHoursAlertChannel = 'IN_APP' | 'EMAIL';

export type RemainingHoursAlertFrequencyKind =
  | 'ONCE_PER_SHIFT'
  | 'DAILY'
  | 'WEEKLY'
  | 'EVERY_N_HOURS'
  | 'N_TIMES_PER_DAY';

export interface RemainingHoursAlertSettingDTO {
  id: string;
  orgId: string;
  warningThresholds: number[];
  channels: RemainingHoursAlertChannel[];
  frequencyKind: RemainingHoursAlertFrequencyKind;
  intervalHours?: number | null;
  timesPerDay?: number | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpsertRemainingHoursAlertSettingDTO {
  warningThresholds: number[];
  channels: RemainingHoursAlertChannel[];
  frequencyKind: RemainingHoursAlertFrequencyKind;
  intervalHours?: number | null;
  timesPerDay?: number | null;
  isActive?: boolean;
}
