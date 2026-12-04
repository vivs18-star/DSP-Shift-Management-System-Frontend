import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  CreateShiftIncidentPayload,
  ShiftIncidentDTO
} from '@api/types/shiftIncident.dto';
import { AxiosResponse } from 'axios';

export class ShiftIncidentRepository extends BaseApiClient {
  async create(
    payload: CreateShiftIncidentPayload
  ): Promise<AxiosResponse<ResponseData<ShiftIncidentDTO>>> {
    return this.post('/shift-incidents', payload);
  }

  async listForShift(
    shiftId: string
  ): Promise<AxiosResponse<ResponseData<ShiftIncidentDTO[]>>> {
    return this.get('/shift-incidents', { params: { shiftId } });
  }
}

export const shiftIncidentRepository = new ShiftIncidentRepository();
