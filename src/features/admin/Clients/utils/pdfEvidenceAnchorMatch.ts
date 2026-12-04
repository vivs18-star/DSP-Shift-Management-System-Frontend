import type { CarePlanDocumentRect } from '@api/types/carePlanDocumentLink.dto';

/** One extracted text run positioned in top-left origin page coordinates. */
export type PdfTextPiece = {
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** Shortest excerpt prefix still specific enough to trust as a match. */
const MIN_MATCH_CHARS = 24;
const RECT_PADDING = 0.006;

export function normalizeEvidenceText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Locate `evidence` inside extracted page text and return its bounding box as
 * page-relative ratios. Falls back to shorter excerpt prefixes because PDF text
 * extraction can differ from the wording the model quoted.
 */
export function locateAnchorRect(
  pieces: PdfTextPiece[],
  pageWidth: number,
  pageHeight: number,
  evidence: string
): CarePlanDocumentRect | null {
  if (pageWidth <= 0 || pageHeight <= 0) return null;

  const needle = normalizeEvidenceText(evidence);
  if (!needle) return null;

  let haystack = '';
  const ranges: Array<{ start: number; end: number; piece: PdfTextPiece }> = [];
  for (const piece of pieces) {
    const text = normalizeEvidenceText(piece.text);
    if (!text) continue;
    if (haystack) haystack += ' ';
    const start = haystack.length;
    haystack += text;
    ranges.push({ start, end: haystack.length, piece });
  }
  if (!haystack) return null;

  const minLength = Math.min(MIN_MATCH_CHARS, needle.length);
  const candidates = [needle];
  for (const length of [160, 80, 40, MIN_MATCH_CHARS]) {
    if (needle.length > length) candidates.push(needle.slice(0, length));
  }

  let matchStart = -1;
  let matchLength = 0;
  for (const candidate of candidates) {
    if (candidate.length < minLength) continue;
    const index = haystack.indexOf(candidate);
    if (index !== -1) {
      matchStart = index;
      matchLength = candidate.length;
      break;
    }
  }
  if (matchStart === -1) return null;

  const matchEnd = matchStart + matchLength;
  const hits = ranges.filter(
    (range) => range.start < matchEnd && range.end > matchStart
  );
  if (!hits.length) return null;

  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const { piece } of hits) {
    left = Math.min(left, piece.left);
    top = Math.min(top, piece.top);
    right = Math.max(right, piece.right);
    bottom = Math.max(bottom, piece.bottom);
  }

  const x = clamp01(left / pageWidth - RECT_PADDING);
  const y = clamp01(top / pageHeight - RECT_PADDING);
  const width = clamp01(right / pageWidth + RECT_PADDING - x);
  const height = clamp01(bottom / pageHeight + RECT_PADDING - y);
  if (width <= 0 || height <= 0) return null;

  return { x, y, width, height };
}
