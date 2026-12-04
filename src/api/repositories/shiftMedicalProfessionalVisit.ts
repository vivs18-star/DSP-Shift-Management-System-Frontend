import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { AxiosResponse } from 'axios';

import type {
  BulkUpsertShiftMedicalProfessionalVisitPayload,
  CreateShiftMedicalProfessionalVisitPayload,
  ShiftMedicalProfessionalVisitDTO
} from '@api/types/shiftMedicalProfessionalVisit.dto';

export class ShiftMedicalProfessionalVisitRepository extends BaseApiClient {
  private readonly basePath = '/shift-medical-professional-visits';

  async create(
    payload: CreateShiftMedicalProfessionalVisitPayload
  ): Promise<AxiosResponse<ResponseData<ShiftMedicalProfessionalVisitDTO>>> {
    return this.post(this.basePath, payload);
  }

  async bulkUpsert(
    payload: BulkUpsertShiftMedicalProfessionalVisitPayload
  ): Promise<AxiosResponse<ResponseData<ShiftMedicalProfessionalVisitDTO[]>>> {
    return this.post(`${this.basePath}/bulk-upsert`, payload);
  }

  async listForShift(
    shiftId: string
  ): Promise<AxiosResponse<ResponseData<ShiftMedicalProfessionalVisitDTO[]>>> {
    return this.get(this.basePath, { params: { shiftId } });
  }
}

export const shiftMedicalProfessionalVisitRepository =
  new ShiftMedicalProfessionalVisitRepository();
