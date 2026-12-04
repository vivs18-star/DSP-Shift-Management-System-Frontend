import { BASE_URL } from '@constant/index';

/** Normalize form/API filePaths into a clean string array. */
export const normalizeFilePathsArray = (
  filePaths: (string | undefined)[] | string | null | undefined
): string[] => {
  if (!filePaths) return [];
  const list = Array.isArray(filePaths) ? filePaths : [filePaths];
  return list.filter(
    (path): path is string => typeof path === 'string' && !!path.trim()
  );
};

/** Normalize a single path to a relative storage key (/uploads/...). */
export const toRelativeFilePath = (path: string): string => {
  const trimmed = path.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http')) {
      return new URL(trimmed).pathname;
    }
  } catch {
    // fall through
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
};

/** Compare paths regardless of full URL vs relative storage. */
export const filePathsEqual = (a: string, b: string): boolean => {
  if (a === b) return true;
  return toRelativeFilePath(a) === toRelativeFilePath(b);
};

/** Normalize and convert paths to relative form for API storage. */
export const toRelativeFilePathsArray = (
  filePaths: (string | undefined)[] | string | null | undefined
): string[] => {
  return normalizeFilePathsArray(filePaths)
    .map(toRelativeFilePath)
    .filter(Boolean);
};

/** Returns an array only when given one, so single-path callers get a `string`. */
export function getFilePaths(filePaths: string): string;
export function getFilePaths(filePaths: (string | undefined)[]): string[];
export function getFilePaths(
  filePaths: (string | undefined)[] | string | null | undefined
): string | string[];
export function getFilePaths(
  filePaths: (string | undefined)[] | string | null | undefined
): string | string[] {
  if (!filePaths) return '';
  if (Array.isArray(filePaths)) {
    return filePaths.map((filePath) => {
      if (filePath?.startsWith('http')) return filePath;
      return `${BASE_URL}${filePath}`;
    });
  }
  if (filePaths.startsWith('http')) return filePaths;
  return `${BASE_URL}${filePaths}`;
}
