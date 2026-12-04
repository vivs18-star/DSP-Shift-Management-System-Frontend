import i18n from '@/i18n';

function tAiAssist(key: string, defaultValue?: string) {
  return i18n.t(key, { ns: 'aiAssist', defaultValue });
}

const normalizeKey = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, '_');

export const getSuggestionStatusLabel = (status?: string | null): string => {
  if (!status) return '';
  const key = normalizeKey(status);
  return tAiAssist(`statusValues.${key}`, status);
};

export const getConfidenceLabel = (confidence?: string | null): string => {
  if (!confidence) return '';
  const key = normalizeKey(confidence);
  return tAiAssist(`confidenceValues.${key}`, confidence);
};

export const getIncidentSeverityLabel = (severity?: string | null): string => {
  if (!severity) return '';
  const key = normalizeKey(severity);
  return tAiAssist(`severityValues.${key}`, severity);
};

export const getActivityStatusLabel = (status?: string | null): string => {
  if (!status) return '';
  const key = normalizeKey(status);
  return tAiAssist(`activityStatusValues.${key}`, status);
};
