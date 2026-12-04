import type { ShiftImageValue } from '@/types';

/**
 * Reduces a stored shift image to something `@lib/Common/Image` can render.
 * Visits loaded from IndexedDB hold a list of image records rather than a
 * single path, so the first renderable entry is used.
 */
export const resolveShiftImagePath = (
  image: ShiftImageValue | undefined
): string | File => {
  if (!image) return '';
  if (typeof image === 'string' || image instanceof File) return image;

  if (typeof FileList !== 'undefined' && image instanceof FileList) {
    return image[0] ?? '';
  }

  if (Array.isArray(image)) {
    for (const record of image) {
      const { file } = record;
      if (typeof file === 'string' || file instanceof File) return file;
    }
  }

  return '';
};
