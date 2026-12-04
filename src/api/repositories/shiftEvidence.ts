import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { AxiosResponse } from 'axios';

import type {
  BulkUpsertShiftEvidencePayload,
  CreateShiftEvidencePayload,
  ShiftEvidenceDTO
} from '@api/types/shiftEvidence.dto';

export class ShiftEvidenceRepository extends BaseApiClient {
  async create(
    payload: CreateShiftEvidencePayload
  ): Promise<AxiosResponse<ResponseData<ShiftEvidenceDTO>>> {
    return this.post('/shift-evidence', payload);
  }

  async bulkUpsert(
    payload: BulkUpsertShiftEvidencePayload
  ): Promise<AxiosResponse<ResponseData<ShiftEvidenceDTO[]>>> {
    return this.post('/shift-evidence/bulk-upsert', payload);
  }

  async listForShift(
    shiftId: string
  ): Promise<AxiosResponse<ResponseData<ShiftEvidenceDTO[]>>> {
    return this.get('/shift-evidence', { params: { shiftId } });
  }
}

export const shiftEvidenceRepository = new ShiftEvidenceRepository();
