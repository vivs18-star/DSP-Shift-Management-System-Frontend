import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  CreateClockOutTimeChangePayload,
  CreateTimeCardAdjustmentPayload,
  EligibleShiftOptionDTO,
  TimeCardAdjustmentResolveDTO
} from '@api/types/timeCardAdjustment.dto';

export class TimeCardAdjustmentRepository extends BaseApiClient {
  private readonly basePath = '/time-card-adjustments';

  constructor() {
    super();
  }

  async getEligibleShifts(): Promise<ResponseData<EligibleShiftOptionDTO[]>> {
    const response = await this.get<ResponseData<EligibleShiftOptionDTO[]>>(
      `${this.basePath}/eligible-shifts`
    );
    return response.data;
  }

  async getPendingVisitIds(
    visitIds?: string[],
    requestSource?: 'MANUAL' | 'CLOCK_OUT'
  ): Promise<ResponseData<string[]>> {
    const response = await this.get<ResponseData<string[]>>(
      `${this.basePath}/pending-visit-ids`,
      {
        params: {
          ...(visitIds?.length ? { visitIds: visitIds.join(',') } : {}),
          ...(requestSource ? { requestSource } : {})
        }
      }
    );
    return response.data;
  }

  async create(
    payload: CreateTimeCardAdjustmentPayload
  ): Promise<ResponseData<{ id: string; visitId: string }>> {
    const response = await this.post<
      ResponseData<{ id: string; visitId: string }>
    >(this.basePath, payload);
    return response.data;
  }

  async createClockOutTimeChange(
    payload: CreateClockOutTimeChangePayload
  ): Promise<ResponseData<{ id: string; visitId: string }>> {
    const response = await this.post<
      ResponseData<{ id: string; visitId: string }>
    >(`${this.basePath}/clock-out`, payload);
    return response.data;
  }

  async approveClockOutTimeChange(
    id: string,
    payload: { approvedEndedAt?: string }
  ): Promise<ResponseData<{ id: string; status: string }>> {
    const response = await this.post<
      ResponseData<{ id: string; status: string }>
    >(`${this.basePath}/${id}/action-center/approve`, payload);
    return response.data;
  }

  async rejectClockOutTimeChange(
    id: string,
    payload: { denialReason: string }
  ): Promise<ResponseData<{ id: string; status: string }>> {
    const response = await this.post<
      ResponseData<{ id: string; status: string }>
    >(`${this.basePath}/${id}/action-center/reject`, payload);
    return response.data;
  }

  async getResolveDetails(
    token: string
  ): Promise<ResponseData<TimeCardAdjustmentResolveDTO>> {
    const response = await this.get<ResponseData<TimeCardAdjustmentResolveDTO>>(
      `${this.basePath}/resolve/${token}`
    );
    return response.data;
  }

  async deny(
    token: string,
    denialReason: string
  ): Promise<ResponseData<{ id: string; status: string }>> {
    const response = await this.post<
      ResponseData<{ id: string; status: string }>
    >(`${this.basePath}/resolve/${token}/deny`, { denialReason });
    return response.data;
  }

  async implement(
    token: string
  ): Promise<ResponseData<{ id: string; status: string }>> {
    const response = await this.post<
      ResponseData<{ id: string; status: string }>
    >(`${this.basePath}/resolve/${token}/implement`);
    return response.data;
  }
}

export const timeCardAdjustmentRepository = new TimeCardAdjustmentRepository();
