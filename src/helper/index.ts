import { base64ToFile } from '@api/newShift';
import { showCustomToast } from '@lib/Common/Toast';
import { AxiosError, isAxiosError } from 'axios';
import _ from 'lodash';

import { normalizeApiErrorMessage, toErrorToastText } from './errorToastText';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True when id is a server visit UUID (not a local IndexedDB numeric key). */
export const isValidVisitUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_RE.test(value);

export { formatRoleDisplayName } from './roleDisplayName';
export {
  BlackoutClockInError,
  extractApiErrorMessage,
  extractBlackoutRejection,
  isImmutableSnapshotConflict,
  isPermanentVisitSyncRejection,
  matchesPermanentVisitSyncMessage
} from './permanentSyncRejection';
export type { BlackoutRejectionDetails } from './permanentSyncRejection';
export {
  CareChangeClockInError,
  extractCareChangeRejection,
  notifyCareChangeAckRequired,
  CARE_CHANGE_ACK_REQUIRED_CODE,
  CARE_CHANGE_ACK_REQUIRED_EVENT
} from './careChangeRejection';
export type { CareChangeRejectionDetails } from './careChangeRejection';

export interface ErrorResponse {
  message: string;
  success: boolean;
}
export const jsonStringify = <T>(value: T, defaultValue: ''): string => {
  try {
    return JSON.stringify(value);
  } catch {
    return defaultValue;
  }
};

export const jsonParse = <T>(jsonString: string, defaultValue: T): T => {
  try {
    return JSON.parse(jsonString) as T;
  } catch {
    return defaultValue;
  }
};

export const storageHelper = (type: 'local' | 'session' = 'local') => {
  const storage = type === 'session' ? sessionStorage : localStorage;
  // Store data
  return {
    setItem: <T>(key: string, data: T, storageType = 'local'): void => {
      try {
        const jsonData = jsonStringify(data, '');
        if (storageType === 'local') storage.setItem(key, jsonData);
      } catch {
        // Handle storage errors silently or log them
      }
    },

    // Retrieve data with optional default value
    getItem: <T>(key: string, defaultValue: T) => {
      const storedData = storage.getItem(key);
      if (!storedData) {
        return defaultValue; // Return the default value if no data is found
      }
      return jsonParse(storedData?.toString(), defaultValue);
    },

    // Remove data
    removeItem: (key: string): void => {
      try {
        storage.removeItem(key);
      } catch {
        // Handle errors silently
      }
    }
  };
};

// generateYears function moved to CommonConstant.ts to avoid circular dependency

export { normalizeApiErrorMessage } from './errorToastText';

export const showToast = (
  value: AxiosError<ErrorResponse> | string,
  KEY: 'ERROR' | 'SUCCESS' | 'SAVED_ON_DEVICE' | 'WARNING' | 'INFO' = 'SUCCESS'
) => {
  if (
    KEY == 'ERROR' &&
    (isAxiosError<ErrorResponse>(value) || typeof value === 'string')
  ) {
    const raw = isAxiosError<ErrorResponse>(value)
      ? value?.response?.data?.message
      : value;
    const message = toErrorToastText(
      typeof raw === 'string' ? raw : undefined,
      isAxiosError(value) && !value.response
        ? 'Network error. Please try again.'
        : 'Something went wrong'
    );
    showCustomToast(message, 'ERROR');
    return null;
  }

  if (typeof value === 'string' && value.trim()) {
    showCustomToast(value, KEY);
  }
};

interface CustomBackendError {
  success: false;
  message: string;
}

/**
 * Extracts the error message from an AxiosError and shows an error toast.
 */
export const handleAxiosError = (error: unknown): string => {
  const axiosError = error as AxiosError;
  const responseData = axiosError.response?.data as CustomBackendError;
  const message = normalizeApiErrorMessage(
    responseData?.message || 'Something went wrong'
  );
  showToast(message, 'ERROR');
  return message;
};

export const formatTitleCase = (input: string): string => {
  return _.startCase(_.toLower(input));
};

export const removeHtmlTag = (value: string) => {
  if (!value) return '';
  const textWithoutTags = value?.replace(/<[^>]+>/g, '');
  return textWithoutTags.trim();
};

export const extractNumber = (value: string): number | null => {
  const match = value.match(/\d+/);
  return match ? Number(match[0]) : null;
};

export const formatLabel = (value: string): string => {
  if (!value) return '';

  return value
    .split('_')

    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

export const formatStatusLabel = (text: string): string => {
  if (!text) return '';

  // Insert space before each capital letter (except the first one)
  const withSpaces = text.replace(/([a-z])([A-Z])/g, '$1 $2');

  // Capitalize the first letter of each word
  return withSpaces.replace(/\b\w/g, (char) => char.toUpperCase());
};

export const formatFileSize = (bytes: number) => {
  if (bytes < 1000) return `${bytes} B`;
  const kb = bytes / 1000;
  if (kb < 1000) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1000;
  return `${mb.toFixed(1)} MB`;
};

export const normalizeText = (text: string): string => {
  if (!text) return '';

  // Convert to lowercase → then startCase → remove extra spaces
  return _.startCase(_.toLower(text.trim()));
};

export function toEpochSeconds(isoString: string) {
  try {
    const time = new Date(isoString);
    if (!time) return 0;
    return Math.floor(time.getTime() / 1000);
  } catch {
    return 0;
  }
}

export const combineName = ({
  names
}: {
  names: (string | undefined | null)[];
}) => {
  if (!names.length) return '-';

  return names.filter((name) => name).join(' ') || '-';
};

export interface SerializableFile {
  data: number[]; // Uint8Array converted to JSON-friendly number[]
  type: string; // mime type
  name: string; // original file name
}
export type DBValue =
  | string
  | number
  | boolean
  | null
  | Blob
  | SerializableFile
  | object;
export async function formDataToDBObject<T extends Record<string, DBValue>>(
  formData: FormData
): Promise<T> {
  const result: Record<string, DBValue> = {};

  for (const [key, value] of formData.entries()) {
    if (value instanceof File) {
      const arrayBuffer = await value.arrayBuffer();
      const dataArray = Array.from(new Uint8Array(arrayBuffer));

      const fileObj = {
        data: dataArray,
        type: value.type,
        name: value.name
      };

      if (result[key]) {
        if (Array.isArray(result[key])) {
          (result[key] as DBValue[]).push(fileObj);
        } else {
          result[key] = [result[key], fileObj];
        }
      } else {
        result[key] = [fileObj];
      }
    } else if (value === 'true' || value === 'false') {
      result[key] = value === 'true';
    } else {
      const strValue = String(value);
      if (result[key]) {
        if (Array.isArray(result[key])) {
          (result[key] as DBValue[]).push(strValue);
        } else {
          result[key] = [result[key], strValue];
        }
      } else {
        result[key] = strValue;
      }
    }
  }

  return result as T;
}
/**
 * Convert DB object → FormData (Blob → File)
 */
/**
 * Converts IndexedDB object → FormData
 * Handles Blob → File restoration.
 */

export interface SerializableFile {
  data: number[];
  type: string;
}

export type DBRecord = Record<string, DBValue>;

// export async function dbObjectToFormData(record: DBRecord): Promise<FormData> {
//   const formData = new FormData();

//   for (const key of Object.keys(record)) {
//     const value = record[key];

//     // Skip metadata keys
//     if (key.endsWith('_name') || key === 'id') continue;

//     // -------------------------------------
//     // CASE 1: Value is an actual Blob
//     // -------------------------------------
//     const rawName = record[`${key}_name`];
//     const fileName = typeof rawName === 'string' ? rawName : 'file.bin';
//     if (value instanceof Blob) {
//       // const fileName = (record as DBRecord)[`${key}_name`] || 'file.bin';

//       const file = new File([await value.arrayBuffer()], 'file', {
//         type: value.type
//       });

//       formData.append(key, file);
//       continue;
//     }

//     // -------------------------------------
//     // CASE 2: SerializableFile → { data, type }
//     // -------------------------------------
//     if (
//       typeof value === 'object' &&
//       value !== null &&
//       'data' in value &&
//       'type' in value
//     ) {
//       const uint8 = new Uint8Array(value.data);
//       const blob = new Blob([uint8], { type: value.type });

//       // const fileName = (record as DBRecord)[`${key}_name`] || 'file.bin';

//       const file = new File(
//         [blob],
//         typeof value.name === 'string' ? value.name : 'file',
//         { type: value.type }
//       );

//       formData.append(key, file);
//       continue;
//     }

//     // -------------------------------------
//     // CASE 3: Normal string
//     // -------------------------------------
//     if (
//       typeof value === 'string' ||
//       typeof value === 'number' ||
//       typeof value === 'boolean'
//     ) {
//       formData.append(key, value);
//       continue;
//     }

//     // Should never happen
//     console.warn('Unhandled field:', key, value);
//   }

//   return formData;
// }
export async function dbObjectToFormData(record: DBRecord): Promise<FormData> {
  const formData = new FormData();

  for (const key of Object.keys(record)) {
    const value = record[key];

    // Skip metadata keys
    if (key === 'id') {
      if (isValidVisitUuid(value)) formData.append('id', value as string);
      continue;
    }

    // Device-local bookkeeping with no server counterpart. The API runs
    // forbidNonWhitelisted, so sending it would 400 the whole row.
    if (key === 'syncRejection' || key === 'syncWarning') continue;

    // -------------------------------------
    // CASE 1: Actual Blob
    // -------------------------------------
    if (value instanceof Blob) {
      const file = new File(
        [await value.arrayBuffer()],
        'file', // browser will infer extension from mime
        { type: value.type }
      );

      formData.append(key, file);
      continue;
    }

    // -------------------------------------
    // CASE 2: Stored File object
    // shape: { data, type, name }
    // -------------------------------------
    if (
      value &&
      typeof value === 'object' &&
      'data' in value &&
      'type' in value
    ) {
      const uint8 = new Uint8Array(value.data);
      const file = new File(
        [uint8],
        typeof value.name === 'string' ? value.name : 'file',
        { type: value.type }
      );

      formData.append(key, file);
      continue;
    }

    // -------------------------------------
    // CASE 3: Primitives
    // -------------------------------------
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      formData.append(key, String(value));
      continue;
    }

    // -------------------------------------
    // CASE 4: Arrays (e.g. filePaths)
    // -------------------------------------
    if (Array.isArray(value)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const v of value as any[]) {
        if (v && typeof v === 'object' && 'data' in v && 'type' in v) {
          const uint8 = new Uint8Array(v.data);
          const file = new File(
            [uint8],
            typeof v.name === 'string' ? v.name : 'file',
            { type: v.type }
          );
          formData.append(key, file);
        } else if (key === 'image') {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const fileData = (v as any)?.file || v;
          if (typeof fileData === 'string') {
            const blob = await base64ToFile(fileData, 'file');
            const file = new File([blob], 'file', { type: blob.type });
            formData.append(key, file);
          } else if (fileData instanceof Blob) {
            const file = new File(
              [await fileData.arrayBuffer()],
              'file', // browser will infer extension from mime
              { type: fileData.type }
            );

            formData.append(key, file);
          }
        } else {
          formData.append(key, String(v));
        }
      }
      continue;
    }

    console.warn('Unhandled field:', key, value);
  }

  return formData;
}
export const isDefined = (value: unknown) => {
  return !_.isNil(value);
};

export type ColumnItem = string | { [key: string]: string | string[] };

export const transformedColumns = (
  columns: ColumnItem[],
  prefix = 'columns'
): Record<string, string> => {
  return columns.reduce<Record<string, string>>((acc, curr, index) => {
    if (typeof curr === 'string') {
      acc[`${prefix}[${index}]`] = curr;
    } else {
      Object.entries(curr).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          value.forEach((item, subIndex) => {
            acc[`${prefix}[${key}][${subIndex}]`] = item;
          });
        } else {
          acc[`${prefix}[${key}]`] = value;
        }
      });
    }
    return acc;
  }, {});
};

/**
 * Formats a phone number into the standard US 3-3-4 format: +1 XXX-XXX-XXXX
 * Default country code is +1.
 */
export const formatPhoneNumber = (value: string | null | undefined): string => {
  if (!value) return '';
  const digits = value.replace(/\D/g, '');
  if (digits.length === 0) return '';

  // If the number is exactly 10 digits, format as US: +1 XXX-XXX-XXXX
  if (digits.length === 10) {
    return `+1 ${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }
  // If 11 digits and starts with 1, format as US: +1 XXX-XXX-XXXX
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 ${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7, 11)}`;
  }
  // For other lengths, extract the last 10 digits as the national part, and the rest as country code
  if (digits.length > 10) {
    const ccLen = digits.length - 10;
    const cc = digits.slice(0, ccLen);
    const rest = digits.slice(ccLen);
    return `+${cc} ${rest.slice(0, 3)}-${rest.slice(3, 6)}-${rest.slice(6, 10)}`;
  }

  // If less than 10 digits, prefix with '+' if it originally had it, or return raw
  return value.startsWith('+') ? value : `+${digits}`;
};

/**
 * Formats phone numbers in real-time as the user types
 */
export const formatPhoneInput = (value: string): string => {
  if (!value) return '';

  const hasPlus = value.startsWith('+');

  // If there's an explicit space typed by the user, use it as a delimiter for the country code
  const firstSpaceIndex = value.indexOf(' ');

  if (hasPlus && firstSpaceIndex > 0) {
    const ccPart = value.slice(0, firstSpaceIndex).replace(/\D/g, '');
    const restPart = value.slice(firstSpaceIndex + 1).replace(/\D/g, '');

    if (!ccPart) return '+';

    const formatted = `+${ccPart} `;
    if (restPart.length === 0) {
      return formatted;
    }

    if (restPart.length <= 3) {
      return `${formatted}${restPart}`;
    } else if (restPart.length <= 6) {
      return `${formatted}${restPart.slice(0, 3)}-${restPart.slice(3)}`;
    } else {
      return `${formatted}${restPart.slice(0, 3)}-${restPart.slice(3, 6)}-${restPart.slice(6, 10)}`;
    }
  }

  // Otherwise, clean to digits only
  let digits = value.replace(/\D/g, '');
  if (digits.length === 0) {
    return hasPlus ? '+' : '';
  }

  // If not starting with +, default to US (+1)
  if (!hasPlus) {
    if (digits.startsWith('1')) {
      // starts with 1 already
    } else {
      digits = `1${digits}`;
    }
  }

  // Now format based on digits list
  if (hasPlus) {
    if (digits.length <= 10) {
      return `+${digits}`;
    }

    // More than 10 digits: last 10 digits are the national number, prefix is the country code
    const cc = digits.slice(0, digits.length - 10);
    const rest = digits.slice(digits.length - 10);

    let formatted = `+${cc} `;
    if (rest.length <= 3) {
      formatted += rest;
    } else if (rest.length <= 6) {
      formatted += `${rest.slice(0, 3)}-${rest.slice(3)}`;
    } else {
      formatted += `${rest.slice(0, 3)}-${rest.slice(3, 6)}-${rest.slice(6, 10)}`;
    }
    return formatted;
  } else {
    // Defaulted to US (+1)
    const rest = digits.slice(1);
    if (rest.length === 0) {
      return '+1';
    } else if (rest.length <= 3) {
      return `+1 ${rest}`;
    } else if (rest.length <= 6) {
      return `+1 ${rest.slice(0, 3)}-${rest.slice(3)}`;
    } else {
      return `+1 ${rest.slice(0, 3)}-${rest.slice(3, 6)}-${rest.slice(6, 10)}`;
    }
  }
};
