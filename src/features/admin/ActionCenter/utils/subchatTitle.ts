/** Max visible characters for subchat dropdown labels (excluding ellipsis). */
export const SUBCHAT_TITLE_MAX_LENGTH = 48;

export function subchatTitleFromFirstMessage(
  raw: string,
  maxLength = SUBCHAT_TITLE_MAX_LENGTH
): string {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}
