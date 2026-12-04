/** Extracts the filename from a Content-Disposition header, RFC 5987 form first. */
export const parseContentDispositionFilename = (
  header: unknown,
  fallback = 'download'
): string => {
  if (typeof header !== 'string') return fallback;

  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim());
    } catch {
      return utf8[1].trim();
    }
  }

  const quoted = /filename="([^"]+)"/i.exec(header);
  if (quoted?.[1]) {
    try {
      return decodeURIComponent(quoted[1]);
    } catch {
      return quoted[1];
    }
  }

  return fallback;
};
