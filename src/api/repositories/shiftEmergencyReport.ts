import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  CreateShiftEmergencyReportPayload,
  ShiftEmergencyActivationResultDTO
} from '@api/types/shiftEmergencyReport.dto';
import { AxiosResponse } from 'axios';

export class ShiftEmergencyReportRepository extends BaseApiClient {
  async create(
    payload: CreateShiftEmergencyReportPayload
  ): Promise<AxiosResponse<ResponseData<ShiftEmergencyActivationResultDTO>>> {
    return this.post('/shift-emergency-reports', payload);
  }
}

export const shiftEmergencyReportRepository =
  new ShiftEmergencyReportRepository();
