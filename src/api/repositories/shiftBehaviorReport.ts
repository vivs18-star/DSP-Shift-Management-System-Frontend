import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  CreateShiftBehaviorReportPayload,
  ShiftBehaviorReportDTO,
  ShiftBehaviorReportResult
} from '@api/types/shiftBehaviorReport.dto';
import { AxiosResponse } from 'axios';

export class ShiftBehaviorReportRepository extends BaseApiClient {
  async create(
    payload: CreateShiftBehaviorReportPayload
  ): Promise<AxiosResponse<ResponseData<ShiftBehaviorReportResult>>> {
    return this.post('/shift-behavior-reports', payload);
  }

  async listForShift(
    shiftId: string
  ): Promise<AxiosResponse<ResponseData<ShiftBehaviorReportDTO[]>>> {
    return this.get('/shift-behavior-reports', { params: { shiftId } });
  }
}

export const shiftBehaviorReportRepository =
  new ShiftBehaviorReportRepository();
