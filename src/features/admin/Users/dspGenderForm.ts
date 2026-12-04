export const DSP_GENDER_VALUES = ['MALE', 'FEMALE', 'OTHER'] as const;
export type DspGenderValue = (typeof DSP_GENDER_VALUES)[number];
export type DspGenderFormValue = '' | DspGenderValue;

const GENDER_SET = new Set<string>([...DSP_GENDER_VALUES, '']);

/** Normalize API / form text to the gender union expected by yup + invite payloads. */
export function parseDspGenderFormValue(
  raw: string | null | undefined
): DspGenderFormValue {
  const normalized = (raw ?? '').trim().toUpperCase();
  if (GENDER_SET.has(normalized)) {
    return normalized as DspGenderFormValue;
  }
  return '';
}
