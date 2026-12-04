import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type { DspViewBlockId } from '@constant/dspViewBlockOrder';
import type {
  GeofenceDistanceUnit,
  CompletedShiftsLockUnit
} from '@constant/index';

export interface EffectiveClockOutReminderSettings {
  distanceValue: number;
  distanceUnit: GeofenceDistanceUnit;
  hours: number;
}

export interface ServerTimeMeta {
  nowEpochMs: number;
  timezoneOffsetMinutes: number;
}

export interface OrganizationData {
  geofenceTolerance: number;
  geofenceToleranceUnit?: GeofenceDistanceUnit;
  geofenceSuggestionClockInCount?: number;
  dataRetention: number;
  clockOutReminderDistanceValue?: number;
  clockOutReminderDistanceUnit?: GeofenceDistanceUnit;
  clockOutReminderHours?: number;
  effectiveClockOutReminder?: EffectiveClockOutReminderSettings;
  completedShiftsLockValue?: number | null;
  completedShiftsLockUnit?: CompletedShiftsLockUnit | null;
  carePlanRenewalEnabled?: boolean;
  carePlanRenewalDays?: number | null;
  carePlanRenewalCheckTime?: string | null;
  dspViewBlockOrder?: DspViewBlockId[] | null;
  familyCurrentShiftNotesVisible?: boolean;
  familyPreviousShiftNotesVisible?: boolean;
  mileageLowBalanceThreshold?: number | null;
  serverTimeMeta?: ServerTimeMeta;
}

export class OrganizationRepository extends BaseApiClient {
  private readonly basePath = '/organization';

  constructor() {
    super();
  }

  async getSettings(): Promise<ResponseData<OrganizationData>> {
    const response = await this.get<ResponseData<OrganizationData>>(
      `${this.basePath}/system-settings`
    );
    return response.data;
  }

  async updateSettings(
    data: Partial<OrganizationData>
  ): Promise<ResponseData<OrganizationData>> {
    const response = await this.post<ResponseData<OrganizationData>>(
      `${this.basePath}/system-settings`,
      data
    );
    return response.data;
  }
}

export const organizationRepository = new OrganizationRepository();
