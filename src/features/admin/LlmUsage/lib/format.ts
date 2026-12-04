const NA = '—';

const isMissing = (
  value: number | null | undefined
): value is null | undefined => value == null || Number.isNaN(value);

export const fmtInt = (value: number | null | undefined): string =>
  isMissing(value) ? NA : Math.trunc(value).toLocaleString('en-US');

export const fmtCost = (value: number | null | undefined): string =>
  isMissing(value)
    ? NA
    : `$${value.toLocaleString('en-US', {
        minimumFractionDigits: 4,
        maximumFractionDigits: 4
      })}`;

export const fmtMs = (value: number | null | undefined): string =>
  isMissing(value) ? NA : `${Math.round(value).toLocaleString('en-US')} ms`;

export const fmtPct = (value: number | null | undefined): string =>
  isMissing(value) ? NA : `${value.toFixed(1)}%`;

const MODEL_REGION_PREFIX = /^(us|eu|apac|global)\./;
const MODEL_VENDOR_PREFIX = /^(anthropic|amazon|meta|mistral|cohere|ai21)\./;
const MODEL_VERSION_SUFFIX = /-\d{8}(-v\d+(:\d+)?)?$|-v\d+(:\d+)?$|:\d+$/;

/** `us.anthropic.claude-haiku-4-5-20251001-v1:0` → `claude-haiku-4-5`. */
export const shortModelName = (modelId: string): string =>
  modelId
    .replace(MODEL_REGION_PREFIX, '')
    .replace(MODEL_VENDOR_PREFIX, '')
    .replace(MODEL_VERSION_SUFFIX, '') || modelId;

/** Splits an ISO timestamp into UTC date and time strings for two-line display. */
export const fmtDateTimeParts = (
  value: string
): { date: string; time: string } => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { date: value, time: '' };
  return {
    date: date.toLocaleDateString('en-US', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }),
    time: date.toLocaleTimeString('en-US', {
      timeZone: 'UTC',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit'
    })
  };
};
