import { BaseApiClient } from '@api/BaseApiClient';
import {
  RemainingHoursAlertSettingDTO,
  UpsertRemainingHoursAlertSettingDTO
} from '@api/types/remainingHoursAlert.dto';

type ApiEnvelope<T> = {
  data: T;
  message: string;
};

export class RemainingHoursAlertRepository extends BaseApiClient {
  private readonly basePath = '/remaining-hours-alerts';

  constructor() {
    super();
  }

  async getForOrg() {
    const response = await this.get<
      ApiEnvelope<RemainingHoursAlertSettingDTO | null>
    >(this.basePath);
    return response.data;
  }

  async upsert(data: UpsertRemainingHoursAlertSettingDTO) {
    const response = await this.put<
      ApiEnvelope<RemainingHoursAlertSettingDTO>
    >(this.basePath, data);
    return response.data;
  }
}

export const remainingHoursAlertRepository = new RemainingHoursAlertRepository();
