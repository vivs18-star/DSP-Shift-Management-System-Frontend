/**
 * Client-side file signature (magic byte) validation.
 * Defense-in-depth; backend must still validate uploads.
 */

export const FILE_MAGIC_PROFILE = {
  documentsAndImages: 'documentsAndImages',
  shiftPhotos: 'shiftPhotos',
  pdfOnly: 'pdfOnly',
  releaseVideo: 'releaseVideo'
} as const;

export type FileMagicProfile =
  (typeof FILE_MAGIC_PROFILE)[keyof typeof FILE_MAGIC_PROFILE];

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const READ_BYTES = 16;

export async function readFileHead(
  file: File,
  byteCount: number
): Promise<Uint8Array> {
  const n = Math.min(byteCount, Math.max(0, file.size));
  if (n === 0) {
    return new Uint8Array(0);
  }
  const buf = await file.slice(0, n).arrayBuffer();
  return new Uint8Array(buf);
}

function bytesMatch(
  head: Uint8Array,
  signature: readonly number[],
  offset = 0
): boolean {
  if (head.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (head[offset + i] !== signature[i]) return false;
  }
  return true;
}

function isJpeg(head: Uint8Array): boolean {
  return (
    head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
  );
}

function isPng(head: Uint8Array): boolean {
  return bytesMatch(head, PNG_SIG);
}

function isGif(head: Uint8Array): boolean {
  if (head.length < 6) return false;
  const sig = String.fromCharCode(
    head[0],
    head[1],
    head[2],
    head[3],
    head[4],
    head[5]
  );
  return sig === 'GIF87a' || sig === 'GIF89a';
}

function isWebp(head: Uint8Array): boolean {
  if (head.length < 12) return false;
  if (!bytesMatch(head, [0x52, 0x49, 0x46, 0x46], 0)) return false;
  return bytesMatch(head, [0x57, 0x45, 0x42, 0x50], 8);
}

function isPdf(head: Uint8Array): boolean {
  if (head.length < 4) return false;
  return (
    head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46
  );
}

function isZipLocalHeader(head: Uint8Array): boolean {
  return (
    head.length >= 4 &&
    head[0] === 0x50 &&
    head[1] === 0x4b &&
    head[2] === 0x03 &&
    head[3] === 0x04
  );
}

function isZipSpanOrEocd(head: Uint8Array): boolean {
  if (head.length < 4 || head[0] !== 0x50 || head[1] !== 0x4b) return false;
  const a = head[2];
  const b = head[3];
  return (
    (a === 0x05 && b === 0x06) ||
    (a === 0x07 && b === 0x08) ||
    (a === 0x03 && b === 0x08)
  );
}

function isZipFamily(head: Uint8Array): boolean {
  return isZipLocalHeader(head) || isZipSpanOrEocd(head);
}

/** Legacy Excel / Word (.xls, .doc) — OLE compound document. */
function isOleCompoundDocument(head: Uint8Array): boolean {
  const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const;
  return bytesMatch(head, OLE);
}

function matchesDocumentsAndImages(head: Uint8Array): boolean {
  return (
    isJpeg(head) ||
    isPng(head) ||
    isGif(head) ||
    isWebp(head) ||
    isPdf(head) ||
    isZipFamily(head) ||
    isOleCompoundDocument(head)
  );
}

function matchesShiftPhotos(head: Uint8Array): boolean {
  return isJpeg(head) || isPng(head);
}

function matchesReleaseVideo(head: Uint8Array): boolean {
  const isoBaseMedia =
    head.length >= 12 && bytesMatch(head, [0x66, 0x74, 0x79, 0x70], 4);
  const webm = bytesMatch(head, [0x1a, 0x45, 0xdf, 0xa3], 0);
  return isoBaseMedia || webm;
}

const REJECT_EMPTY = 'File is empty.';
const REJECT_UNKNOWN =
  'File type is not allowed. Use PDF, images (PNG, JPEG, GIF, WebP), ZIP, Excel/Word (XLSX, XLS, DOCX, DOC), or other allowed types.';
const REJECT_SHIFT =
  'File type is not allowed. Only JPG or PNG images are accepted.';
const REJECT_PDF = 'File type is not allowed. Only PDF files are accepted.';
const REJECT_VIDEO =
  'File type is not allowed. Only MP4, WebM, or MOV videos are accepted.';

export type ValidateMagicResult = { ok: true } | { ok: false; message: string };

export async function validateFileMagicBytes(
  file: File,
  profile: FileMagicProfile
): Promise<ValidateMagicResult> {
  if (file.size === 0) {
    return { ok: false, message: REJECT_EMPTY };
  }

  const head = await readFileHead(file, READ_BYTES);

  const ok =
    profile === FILE_MAGIC_PROFILE.documentsAndImages
      ? matchesDocumentsAndImages(head)
      : profile === FILE_MAGIC_PROFILE.shiftPhotos
        ? matchesShiftPhotos(head)
        : profile === FILE_MAGIC_PROFILE.pdfOnly
          ? isPdf(head)
          : profile === FILE_MAGIC_PROFILE.releaseVideo
            ? matchesReleaseVideo(head)
            : false;

  if (!ok) {
    return {
      ok: false,
      message:
        profile === FILE_MAGIC_PROFILE.shiftPhotos
          ? REJECT_SHIFT
          : profile === FILE_MAGIC_PROFILE.pdfOnly
            ? REJECT_PDF
            : profile === FILE_MAGIC_PROFILE.releaseVideo
              ? REJECT_VIDEO
              : REJECT_UNKNOWN
    };
  }

  return { ok: true };
}

export async function validateFilesMagicBytes(
  files: File[],
  profile: FileMagicProfile
): Promise<{
  accepted: File[];
  rejected: { file: File; message: string }[];
}> {
  const accepted: File[] = [];
  const rejected: { file: File; message: string }[] = [];

  for (const file of files) {
    const result = await validateFileMagicBytes(file, profile);
    if (result.ok) {
      accepted.push(file);
    } else {
      rejected.push({ file, message: result.message });
    }
  }

  return { accepted, rejected };
}
