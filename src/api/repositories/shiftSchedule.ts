import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { AxiosResponse } from 'axios';

import type {
  CancelMultipleShiftOccurrenceItemPayload,
  CalendarEventDTO,
  CreateShiftSchedulePayload,
  ShiftScheduleDTO,
  UpdateShiftSchedulePayload,
  RescheduleShiftOccurrencePayload
} from '@api/types/shiftSchedule.dto';

export class ShiftScheduleRepository extends BaseApiClient {
  private readonly basePath = '/shift-schedule';

  constructor() {
    super();
  }

  async create(payload: CreateShiftSchedulePayload): Promise<
    ResponseData<{
      schedule: ShiftScheduleDTO;
      materializedCount: number;
      occurrenceCount?: number;
      warnings?: string[];
      skippedDates?: string[];
    }>
  > {
    const res = await this.post(this.basePath, payload);
    return res.data as ResponseData<{
      schedule: ShiftScheduleDTO;
      materializedCount: number;
      occurrenceCount?: number;
      warnings?: string[];
      skippedDates?: string[];
    }>;
  }

  async update(
    id: string,
    payload: UpdateShiftSchedulePayload
  ): Promise<ResponseData<ShiftScheduleDTO>> {
    const res = await this.patch(`${this.basePath}/${id}`, payload);
    return res.data as ResponseData<ShiftScheduleDTO>;
  }

  async rescheduleOccurrence(
    scheduleId: string,
    payload: RescheduleShiftOccurrencePayload
  ): Promise<ResponseData<ShiftScheduleDTO>> {
    const res = await this.post(
      `${this.basePath}/${scheduleId}/reschedule-occurrence`,
      payload
    );
    return res.data as ResponseData<ShiftScheduleDTO>;
  }

  async list(params?: {
    dspId?: string;
    clientId?: string;
    status?: string;
  }): Promise<ResponseData<ShiftScheduleDTO[]>> {
    const res = await this.get(this.basePath, { params });
    return res.data as ResponseData<ShiftScheduleDTO[]>;
  }

  async getById(id: string): Promise<ResponseData<ShiftScheduleDTO>> {
    const res = await this.get(`${this.basePath}/${id}`);
    return res.data as ResponseData<ShiftScheduleDTO>;
  }

  async getCalendar(params: {
    start: string;
    end: string;
    dspId?: string;
    clientId?: string;
  }): Promise<ResponseData<CalendarEventDTO[]>> {
    const res = await this.get(`${this.basePath}/calendar`, { params });
    return res.data as ResponseData<CalendarEventDTO[]>;
  }

  async cancelOccurrence(
    scheduleId: string,
    occurrenceDate: string,
    reason?: string
  ): Promise<AxiosResponse> {
    return this.post(`${this.basePath}/${scheduleId}/cancel-occurrence`, {
      occurrenceDate,
      ...(reason ? { reason } : {})
    });
  }

  async cancelMultipleOccurrences(
    occurrences: CancelMultipleShiftOccurrenceItemPayload[]
  ): Promise<AxiosResponse> {
    return this.post(`${this.basePath}/cancel-multiple-occurrences`, {
      occurrences
    });
  }
}

export const shiftScheduleRepository = new ShiftScheduleRepository();
