/**
 * Client-side PDF gate for emergency plan uploads.
 * Browser `accept` is not security — always re-check before upload.
 *
 * Accepts:
 * - MIME application/pdf
 * - Empty MIME + .pdf extension (some browsers omit type)
 *
 * Rejects non-PDF MIME even if the filename ends in .pdf
 * (e.g. image renamed to .pdf).
 */
export function isEmergencyPlanPdfFile(file: File | null | undefined): boolean {
  if (!file) return false;
  const mime = (file.type ?? '').trim().toLowerCase();
  const name = (file.name ?? '').trim().toLowerCase();
  if (mime === 'application/pdf') return true;
  if (!mime && name.endsWith('.pdf')) return true;
  return false;
}
