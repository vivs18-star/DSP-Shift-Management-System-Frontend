import type { CarePlanFrequencyKind } from '@api/types/shiftCarePlan.dto';

export type ClientChecklistSuggestionCategory =
  | 'DESIRED_OUTCOMES_GOALS'
  | 'SUPPORT_NEEDS_ADL_IADL'
  | 'CHECKLIST';

export interface ClientChecklistSuggestionDTO {
  label: string;
  category: ClientChecklistSuggestionCategory;
  actionable: boolean;
  frequencyKind: CarePlanFrequencyKind;
  intervalHours: number | null;
  timesPerDay: number | null;
  commentRequired: boolean;
  timeRequired: boolean;
  confidence: number;
  sourceFileId: string;
  sourceFilename: string;
  sourceCategory: string;
  evidenceExcerpt: string;
  rationale: string;
}

export interface GenerateClientChecklistPayload {
  clientId: string;
  fileId: string;
}

export interface ClientChecklistDocumentUsedDTO {
  fileId: string;
  category: string;
  filename: string;
  status: 'used' | 'skipped';
  reason?: string;
  extractedChars?: number;
  truncated?: boolean;
}

export interface ClientChecklistResultDTO {
  suggestions: ClientChecklistSuggestionDTO[];
  documentsUsed: ClientChecklistDocumentUsedDTO[];
}

export type ClientChecklistJobStatus =
  | 'queued'
  | 'extracting'
  | 'generating'
  | 'completed'
  | 'failed';

export interface ClientChecklistJobDTO {
  id: string;
  clientId: string;
  clientName: string | null;
  fileId: string;
  filename: string;
  status: ClientChecklistJobStatus;
  processedPages: number;
  totalPages: number;
  suggestionCount: number | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
  reviewedAt: string | null;
  /** Present on single-job reads (detail, latest, inline completion). */
  result?: ClientChecklistResultDTO | null;
}

export interface GenerateClientChecklistResponse {
  mode: 'completed' | 'queued';
  job: ClientChecklistJobDTO;
}
