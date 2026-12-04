import type { TagDto } from './tags.dto';
import type { UserDTO } from './user.dto';
import type { RoleDto } from '@api/repositories/roles';

export type EmailAlertFrequencyType = 'RECURRING' | 'SCHEDULED';
export type EmailAlertDeliveryStatus =
  | 'PENDING'
  | 'SENT'
  | 'FAILED'
  | 'SKIPPED';

export type EmailAlertFrequencyConfig = {
  frequencyConfigured?: boolean;
  startTime?: string;
  endTime?: string;
  daysOfWeek?: number[];
  intervalMinutes?: number;
  randomize?: boolean;
  randomizeMinMinutes?: number;
  randomizeMaxMinutes?: number;
  randomizeNextRunAt?: string;
  maxAttempts?: number;
  quietHours?: {
    enabled?: boolean;
    startTime?: string;
    endTime?: string;
  };
  preventDuplicates?: boolean;
  timeOfDay?: string;
  repeatType?: 'daily' | 'weekly' | 'monthly';
  dayOfMonth?: number;
  monthlyDays?: number[];
  monthlyLastDay?: boolean;
};

export interface EmailAlertDTO {
  id: string;
  orgId: string;
  name: string;
  templateId?: string | null;
  subject: string;
  body: string;
  manualUserIds: string[];
  manualRoleIds: string[];
  manualTagIds: string[];
  isActive: boolean;
  frequencyType: EmailAlertFrequencyType;
  frequencyConfig: EmailAlertFrequencyConfig;
  informationLeavingOrg?: boolean;
  /** Trigger alert if client available hours is <= this value. */
  lowHoursThreshold?: number | null;
  lastExecutedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CreateEmailAlertPayload = Omit<
  EmailAlertDTO,
  'id' | 'orgId' | 'createdAt' | 'updatedAt' | 'lastExecutedAt'
>;

export type UpdateEmailAlertPayload = Partial<CreateEmailAlertPayload>;

export interface EmailAlertRecipientOptionsDTO {
  users: Partial<UserDTO>[];
  roles: RoleDto[];
  tags: TagDto[];
  tagAssignments?: Array<{
    tagId: string;
    subjectType: string;
    subjectId: string;
    expiresAt: string | null;
  }>;
}
export interface EmailAlertDeliveryLogDTO {
  id: string;
  emailAlertConfigId: string;
  userId: string | null;
  user: UserDTO | null;
  email: string;
  status: EmailAlertDeliveryStatus;
  errorMessage: string | null;
  scheduledFor: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HardCodedEmailAlertDTO {
  key: string;
  name: string;
  subject: string;
  body: string;
  manualUserIds: string[];
  isActive: boolean;
  updatedAt?: string | null;
}

export type UpdateHardCodedEmailAlertPayload = {
  subject?: string;
  body?: string;
  manualUserIds?: string[];
  isActive?: boolean;
};

export interface HardCodedEmailAlertDeliveryLogDTO {
  id: string;
  orgId: string;
  alertKey: string;
  triggerBatchId: string;
  sourceType: string | null;
  sourceId: string | null;
  context: Record<string, string>;
  userId: string | null;
  user: UserDTO | null;
  email: string;
  status: EmailAlertDeliveryStatus;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}
