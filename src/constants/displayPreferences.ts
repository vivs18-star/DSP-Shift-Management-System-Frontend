export const UI_SCALE_VALUES = [100, 110, 125, 150, 175, 200] as const;

export type UiScaleValue = (typeof UI_SCALE_VALUES)[number];

export const UI_SCALE_OPTIONS: {
  value: UiScaleValue;
  labelKey: string;
}[] = [
  { value: 100, labelKey: 'default' },
  { value: 110, labelKey: 'medium' },
  { value: 125, labelKey: 'large' },
  { value: 150, labelKey: 'extraLarge' },
  { value: 175, labelKey: 'veryLarge' },
  { value: 200, labelKey: 'maximum' }
];

export function isUiScaleValue(value: unknown): value is UiScaleValue {
  return (UI_SCALE_VALUES as readonly unknown[]).includes(value);
}

export const CURATED_TIMEZONES: {
  id: string;
  label: string;
  labelKey: string;
}[] = [
  {
    id: 'America/New_York',
    label: 'Eastern Time',
    labelKey: 'eastern'
  },
  {
    id: 'America/Chicago',
    label: 'Central Time',
    labelKey: 'central'
  },
  {
    id: 'America/Denver',
    label: 'Mountain Time',
    labelKey: 'mountain'
  },
  {
    id: 'America/Phoenix',
    label: 'Mountain Time (AZ)',
    labelKey: 'mountainArizona'
  },
  {
    id: 'America/Los_Angeles',
    label: 'Pacific Time',
    labelKey: 'pacific'
  },
  {
    id: 'America/Anchorage',
    label: 'Alaska',
    labelKey: 'alaska'
  },
  {
    id: 'Pacific/Honolulu',
    label: 'Hawaii-Aleutian',
    labelKey: 'hawaiiAleutian'
  }
];

export function applyUiScaleToDocument(
  scale: UiScaleValue | null | undefined
): void {
  const factor = (scale ?? 100) / 100;
  const root = document.documentElement;
  root.style.zoom = String(factor);
  // Sidebar width divides by this so a zoomed DSP sidebar stays the same
  // on-screen size as the admin sidebar at 100%.
  root.style.setProperty('--ui-zoom', String(factor));
}
