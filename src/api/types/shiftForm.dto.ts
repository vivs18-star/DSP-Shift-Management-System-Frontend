export type ShiftFormFileNameDTO = {
  name: string;
};

export type ShiftFormFilesPayload = {
  files: ShiftFormFileNameDTO[];
};

export type ShiftFormExtractionState =
  | 'observed'
  | 'blank'
  | 'unreadable'
  | 'not_present'
  | 'ambiguous'
  | 'conflicting';

export type ExtractedShiftFormFieldDTO = {
  key: string;
  value: unknown;
  values: Record<string, unknown> | null;
  state: ShiftFormExtractionState;
  confidence: number;
  source: string;
};

export type ShiftFormExtractionSummaryDTO = {
  page_count: number;
  definition_hash: string | null;
  review_required: boolean;
  warnings: string[];
};

export type ShiftFormExtractionDTO = {
  schema_version: '2.0';
  dsp_id: string;
  client_id: string;
  summary: ShiftFormExtractionSummaryDTO;
  fields: ExtractedShiftFormFieldDTO[];
  usage?: Record<string, unknown>;
};

export type ExtractShiftFormResponse = {
  dspId: string;
  clientId: string;
  definitionHash: string;
  extraction: ShiftFormExtractionDTO;
};

export type CreateVisitFromShiftFormPayload = {
  clientId: string;
  extraction: ShiftFormExtractionDTO;
  timezone?: string;
  serviceType?: string;
  overrides?: Record<string, unknown>;
  confirmReviewRequired?: boolean;
};

export type CreateVisitFromShiftFormResponse = {
  visitId: string;
  dspId: string;
  clientId: string;
  reviewRequired: boolean;
  warnings: string[];
};
