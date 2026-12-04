import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { AxiosResponse } from 'axios';

import type {
  AiNoteReviewPayload,
  AiNoteReviewResult,
  BulkUpsertSnapshotPayload,
  CarePlanAlignResponse,
  ShiftAutofillCandidateResponse,
  ShiftCarePlanItemAuditLogDTO,
  ShiftCarePlanItemDTO,
  ShiftNoteGenerateMode,
  ShiftNoteGenerateResponse,
  UpdateShiftCarePlanItemPayload,
  VisitSnapshotResponse
} from '@api/types/shiftCarePlan.dto';

export class ShiftCarePlanRepository extends BaseApiClient {
  async bulkUpsertSnapshot(
    payload: BulkUpsertSnapshotPayload
  ): Promise<AxiosResponse<ResponseData<VisitSnapshotResponse>>> {
    return this.post('/shift-care-plan-snapshot/bulk-upsert', payload);
  }

  async getSnapshotForVisit(
    visitId: string
  ): Promise<AxiosResponse<ResponseData<VisitSnapshotResponse>>> {
    return this.get(`/visit/${visitId}/snapshot`);
  }

  async listPriorItems(params: {
    clientId: string;
    sinceIso?: string;
  }): Promise<AxiosResponse<ResponseData<ShiftCarePlanItemDTO[]>>> {
    return this.get('/shift-care-plan-item', { params });
  }

  async updateItem(
    itemId: string,
    payload: UpdateShiftCarePlanItemPayload
  ): Promise<AxiosResponse<ResponseData<ShiftCarePlanItemDTO>>> {
    return this.patch(`/shift-care-plan-item/${itemId}`, payload);
  }

  async listItemAuditLogs(
    itemId: string
  ): Promise<AxiosResponse<ResponseData<ShiftCarePlanItemAuditLogDTO[]>>> {
    return this.get(`/shift-care-plan-item/${itemId}/audit-logs`);
  }

  async alignCarePlanItem(params: {
    visitId: string;
    carePlanId: string;
    status?: string;
    comment?: string;
  }): Promise<AxiosResponse<ResponseData<CarePlanAlignResponse>>> {
    return this.post(`/visit/${params.visitId}/shift-care-plan-items/suggest`, {
      carePlanId: params.carePlanId,
      status: params.status,
      ...(params.comment !== undefined ? { comment: params.comment } : {})
    });
  }

  async generateShiftNote(params: {
    visitId: string;
    mode: ShiftNoteGenerateMode;
    existingNotes?: string;
  }): Promise<AxiosResponse<ResponseData<ShiftNoteGenerateResponse>>> {
    return this.post(`/visit/${params.visitId}/shift-notes/generate`, {
      mode: params.mode,
      ...(params.existingNotes ? { existingNotes: params.existingNotes } : {})
    });
  }

  async reviewShiftNote(params: {
    visitId: string;
    notes: string;
  }): Promise<AxiosResponse<ResponseData<AiNoteReviewResult>>> {
    const body: AiNoteReviewPayload = { notes: params.notes };
    return this.post(`/visit/${params.visitId}/ai-note-review`, body);
  }

  async getAutofillCandidate(
    visitId: string,
    options?: { rephraseNotes?: boolean }
  ): Promise<AxiosResponse<ResponseData<ShiftAutofillCandidateResponse>>> {
    return this.get('/shift-care-plan-snapshot/autofill-candidate', {
      params: {
        visitId,
        ...(options?.rephraseNotes ? { rephraseNotes: true } : {})
      }
    });
  }
}

export const shiftCarePlanRepository = new ShiftCarePlanRepository();
