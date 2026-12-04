export type ShiftEvidenceType = 'NOTEPAD' | 'VOICE' | 'IMAGE' | 'NOTE';

export interface ShiftEvidenceDTO {
  id: string;
  shiftId: string;
  type: ShiftEvidenceType;
  content: string | null;
  transcriptText: string | null;
  fileId: string | null;
  linkedItemId: string | null;
  createdByUserId: string;
  createdAt: string;
  createdByName?: string | null;
}

export interface CreateShiftEvidencePayload {
  id: string;
  shiftId: string;
  type: ShiftEvidenceType;
  content?: string;
  transcriptText?: string;
  fileId?: string;
  linkedItemId?: string;
}

export interface BulkUpsertShiftEvidencePayload {
  items: CreateShiftEvidencePayload[];
}
