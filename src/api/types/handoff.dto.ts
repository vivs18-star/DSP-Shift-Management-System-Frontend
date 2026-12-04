import type { ShiftCarePlanItemStatus } from '@api/types/shiftCarePlan.dto';

export type HandoffEvidenceType = 'NOTEPAD' | 'NOTE' | 'VOICE' | 'IMAGE';

export interface HandoffSourceDspDTO {
  id: string;
  firstName: string;
  lastName: string;
}

export interface HandoffShiftWindowDTO {
  startedAt: string;
  endedAt: string | null;
}

export interface HandoffCarePlanItemDTO {
  id: string;
  label: string;
  status: ShiftCarePlanItemStatus;
  comment?: string | null;
}

export interface HandoffCarePlanSummaryDTO {
  total: number;
  completed: number;
  skipped: number;
  pending: number;
  items: HandoffCarePlanItemDTO[];
}

export interface HandoffNoteDTO {
  id: string;
  type: HandoffEvidenceType;
  content: string | null;
  transcriptText: string | null;
  createdAt: string;
}

export interface HandoffBreakLogEntryDTO {
  event: string;
  timestamp: string;
}

export interface HandoffRecapDTO {
  targetVisitId: string;
  sourceVisitId: string;
  clientId: string;
  clientName: string;
  sourceDsp: HandoffSourceDspDTO;
  shiftWindow: HandoffShiftWindowDTO;
  carePlanSummary: HandoffCarePlanSummaryDTO;
  notes: HandoffNoteDTO[];
  breakLog: HandoffBreakLogEntryDTO[];
  acknowledgedAt: string | null;
  generatedAt: string;
}

export interface HandoffAcknowledgeResponseDTO {
  acknowledgedAt: string;
}
