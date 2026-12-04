import {
  CLIENT_PREFILL_FIELD_KEYS,
  type ClientDocumentPrefillResult,
  type ClientPrefillField,
  type ClientPrefillFieldKey,
  type ClientPrefillFields
} from '@api/types/clientDocumentPrefill.dto';

/** Below this confidence an extracted value is highlighted for review. */
export const CLIENT_PREFILL_LOW_CONFIDENCE = 0.6;

/** Mirrors the API multipart limit (CLIENT_DOCUMENT_UPLOAD_MAX_BYTES). */
export const CLIENT_DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;
/** Mirrors the API image limit (CLIENT_DOCUMENT_MAX_IMAGE_BYTES). */
export const CLIENT_DOCUMENT_MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const CLIENT_DOCUMENT_ACCEPT = '.pdf,.docx,.txt,.png,.jpg,.jpeg';

const DOCUMENT_EXTENSIONS = ['.pdf', '.docx', '.txt'];
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg'];
const DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain'
];
const IMAGE_MIME_TYPES = ['image/png', 'image/jpeg'];

export type ClientDocumentFileError =
  | 'unsupported'
  | 'empty'
  | 'tooLarge'
  | 'imageTooLarge';

const extensionOf = (name: string): string => {
  const idx = name.lastIndexOf('.');
  return idx < 0 ? '' : name.slice(idx).toLowerCase();
};

/** Client-side pre-check matching what the API accepts. */
export function validateClientDocumentFile(file: {
  name: string;
  type?: string;
  size: number;
}): ClientDocumentFileError | null {
  const ext = extensionOf(file.name);
  const mime = (file.type ?? '').toLowerCase();
  const isImage =
    IMAGE_EXTENSIONS.includes(ext) || IMAGE_MIME_TYPES.includes(mime);
  const isDocument =
    DOCUMENT_EXTENSIONS.includes(ext) || DOCUMENT_MIME_TYPES.includes(mime);
  if (!isImage && !isDocument) return 'unsupported';
  if (file.size <= 0) return 'empty';
  if (file.size > CLIENT_DOCUMENT_MAX_BYTES) return 'tooLarge';
  if (isImage && !isDocument && file.size > CLIENT_DOCUMENT_MAX_IMAGE_BYTES) {
    return 'imageTooLarge';
  }
  return null;
}

/** Values the new-client form can take from an extraction result. */
export type ClientFormPrefillValues = Partial<{
  firstName: string;
  lastName: string;
  phone: string;
  primaryContactName: string;
  primaryContactPhone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  buildingNumber: string;
  apartmentNumber: string;
  county: string;
  school: string;
  notes: string;
  monthlyHoursAllocation: number;
}>;

export function isClientPrefillFieldFlagged(
  field: ClientPrefillField | null | undefined
): boolean {
  if (!field || !field.found) return true;
  if (field.value === null || field.value === undefined) return true;
  if (typeof field.value === 'string' && !field.value.trim()) return true;
  const confidence = Number(field.confidence);
  return (
    !Number.isFinite(confidence) || confidence < CLIENT_PREFILL_LOW_CONFIDENCE
  );
}

/** Fields that were not found or came back with low confidence. */
export function getFlaggedClientPrefillFields(
  fields: Partial<ClientPrefillFields> | null | undefined
): ClientPrefillFieldKey[] {
  return CLIENT_PREFILL_FIELD_KEYS.filter((key) =>
    isClientPrefillFieldFlagged(fields?.[key])
  );
}

/** `missing` when not found, `low` when found with low confidence, else null. */
export function getClientPrefillFieldStatus(
  field: ClientPrefillField | null | undefined
): 'missing' | 'low' | null {
  if (!isClientPrefillFieldFlagged(field)) return null;
  if (!field || !field.found) return 'missing';
  if (field.value === null || field.value === undefined) return 'missing';
  if (typeof field.value === 'string' && !field.value.trim()) return 'missing';
  return 'low';
}

/** Case-insensitive match of an extracted value against select options. */
export function matchPrefillOption(
  value: string | null | undefined,
  options: { value: string | number }[]
): string | null {
  const needle = String(value ?? '')
    .trim()
    .toLowerCase();
  if (!needle) return null;
  const match = options.find(
    (option) => String(option.value).trim().toLowerCase() === needle
  );
  return match ? String(match.value) : null;
}

const readString = (field: ClientPrefillField | undefined): string => {
  if (!field?.found) return '';
  const { value } = field;
  if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
};

const readNumber = (field: ClientPrefillField | undefined): number | null => {
  if (!field?.found) return null;
  const { value } = field;
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /\d/.test(value)
        ? Number(value.replace(/[^0-9.]/g, ''))
        : NaN;
  return Number.isFinite(num) && num >= 0 ? num : null;
};

const COUNTRY_SUFFIX_RE = /^(u\.?s\.?a?\.?|united states(?: of america)?)$/i;
const STATE_ZIP_RE = /^([A-Za-z][A-Za-z .]*?)\s+(\d{5})(?:-\d{4})?$/;
const ZIP_ONLY_RE = /^(\d{5})(?:-\d{4})?$/;

/** Splits "street, city, ST 12345[, USA]" into the form's address parts. */
export function splitPrefillAddress(full: string): {
  address: string;
  city: string;
  state: string;
  pincode: string;
} {
  const raw = full.replace(/\s+/g, ' ').trim();
  const result = { address: '', city: '', state: '', pincode: '' };
  if (!raw) return result;

  const parts = raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > 1 && COUNTRY_SUFFIX_RE.test(parts[parts.length - 1])) {
    parts.pop();
  }

  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    const stateZip = STATE_ZIP_RE.exec(last);
    const zipOnly = ZIP_ONLY_RE.exec(last);
    if (stateZip) {
      result.state = stateZip[1].trim();
      result.pincode = stateZip[2];
      parts.pop();
    } else if (zipOnly) {
      result.pincode = zipOnly[1];
      parts.pop();
      if (parts.length > 2 && !/\d/.test(parts[parts.length - 1])) {
        result.state = parts.pop() ?? '';
      }
    } else if (parts.length > 2 && !/\d/.test(last)) {
      result.state = last;
      parts.pop();
    }
  }

  if (parts.length > 1) {
    result.city = parts.pop() ?? '';
  }
  result.address = parts.join(', ') || raw;
  return result;
}

/** Maps the API's extracted fields onto new-client form values. */
export function buildClientFormPrefill(
  fields: Partial<ClientPrefillFields> | null | undefined
): ClientFormPrefillValues {
  const values: ClientFormPrefillValues = {};
  if (!fields) return values;

  const stringKeys = [
    'firstName',
    'lastName',
    'phone',
    'primaryContactName',
    'primaryContactPhone',
    'buildingNumber',
    'apartmentNumber',
    'county',
    'school',
    'notes'
  ] as const;
  for (const key of stringKeys) {
    const value = readString(fields[key]);
    if (value) values[key] = value;
  }

  const fullAddress = readString(fields.address);
  if (fullAddress) {
    const parts = splitPrefillAddress(fullAddress);
    if (parts.address) values.address = parts.address;
    if (parts.city) values.city = parts.city;
    if (parts.state) values.state = parts.state;
    if (parts.pincode) values.pincode = parts.pincode;
  }

  const hours = readNumber(fields.monthlyHoursAllocation);
  if (hours !== null) values.monthlyHoursAllocation = hours;

  return values;
}

export type PendingClientDocumentPrefill = {
  result: ClientDocumentPrefillResult;
  fileName: string;
};

/**
 * Hands the extraction result from the client list to the create form in
 * memory only, so document-derived PHI never lands in browser history.
 */
let pendingPrefill: PendingClientDocumentPrefill | null = null;

export function setPendingClientDocumentPrefill(
  prefill: PendingClientDocumentPrefill | null
): void {
  pendingPrefill = prefill;
}

export function peekPendingClientDocumentPrefill(): PendingClientDocumentPrefill | null {
  return pendingPrefill;
}

export function clearPendingClientDocumentPrefill(): void {
  pendingPrefill = null;
}
