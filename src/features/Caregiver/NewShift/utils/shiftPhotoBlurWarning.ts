import i18n from '@/i18n';

export const getShiftPhotoBlurWarning = (): string =>
  i18n.t('newShift.photoBlurWarning', { ns: 'dsp' });

/** @deprecated Use getShiftPhotoBlurWarning() for localized text. */
export const SHIFT_PHOTO_BLUR_WARNING =
  'Image is blurry. Please upload a new one';
