/**
 * Contract for POST /patient/extract-from-document (UnityDspAPI
 * `ClientDocumentPrefillService`). The API reads the uploaded document,
 * returns client fields with found/confidence flags and stores nothing.
 */

export const CLIENT_PREFILL_FIELD_KEYS = [
  'firstName',
  'lastName',
  'phone',
  'address',
  'buildingNumber',
  'apartmentNumber',
  'county',
  'school',
  'primaryContactName',
  'primaryContactPhone',
  'monthlyHoursAllocation',
  'notes'
] as const;

export type ClientPrefillFieldKey = (typeof CLIENT_PREFILL_FIELD_KEYS)[number];

export interface ClientPrefillField {
  value: string | number | null;
  found: boolean;
  /** 0..1; 0 when not found. */
  confidence: number;
}

export type ClientPrefillFields = Record<
  ClientPrefillFieldKey,
  ClientPrefillField
>;

export interface ClientDocumentMeta {
  filename: string;
  mimeType: string | null;
  sizeBytes: number;
  kind: 'pdf' | 'docx' | 'txt' | 'image';
  textChars: number;
  truncated: boolean;
  provider: string;
  model: string;
}

export interface ClientDocumentPrefillResult {
  fields: ClientPrefillFields;
  missingFields: ClientPrefillFieldKey[];
  documentMeta?: ClientDocumentMeta;
}

/** Error codes the API sends alongside `message` on failure. */
export const CLIENT_DOCUMENT_ERROR_CODES = {
  UNCONFIGURED: 'CLIENT_DOC_AI_UNCONFIGURED',
  TIMEOUT: 'CLIENT_DOC_AI_TIMEOUT',
  UNAVAILABLE: 'CLIENT_DOC_AI_UNAVAILABLE',
  INVALID_RESPONSE: 'CLIENT_DOC_AI_INVALID_RESPONSE',
  UNREADABLE: 'CLIENT_DOC_UNREADABLE',
  UNSUPPORTED: 'CLIENT_DOC_UNSUPPORTED'
} as const;
