import * as pdfjs from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

import {
  locateAnchorRect,
  normalizeEvidenceText,
  type PdfTextPiece
} from './pdfEvidenceAnchorMatch';

import type { CarePlanDocumentAnchor } from '@api/types/carePlanDocumentLink.dto';

pdfjs.GlobalWorkerOptions.workerSrc = pdfjsWorker;

type RawTextItem = {
  str?: unknown;
  width?: unknown;
  height?: unknown;
  transform?: unknown;
};

function toPiece(
  item: RawTextItem,
  viewportTransform: number[]
): PdfTextPiece | null {
  if (typeof item.str !== 'string' || !item.str.trim()) return null;
  if (!Array.isArray(item.transform) || item.transform.length < 6) return null;

  const transform = pdfjs.Util.transform(
    viewportTransform,
    item.transform as number[]
  );
  const baselineX = transform[4];
  const baselineY = transform[5];
  const glyphHeight =
    Math.hypot(transform[2], transform[3]) ||
    (typeof item.height === 'number' ? item.height : 0);
  const runWidth =
    (typeof item.width === 'number' ? item.width : 0) ||
    Math.hypot(transform[0], transform[1]);

  return {
    text: item.str,
    left: baselineX,
    top: baselineY - glyphHeight,
    right: baselineX + runWidth,
    bottom: baselineY
  };
}

/**
 * Locate every excerpt in one pass over the document, returning anchors aligned
 * to the input order (null where an excerpt was not found). Excerpts are
 * resolved together so the PDF is parsed once per document, not once per item.
 */
export async function findEvidenceAnchorsInPdf(
  pdfUrl: string,
  excerpts: readonly string[]
): Promise<Array<CarePlanDocumentAnchor | null>> {
  const anchors: Array<CarePlanDocumentAnchor | null> = excerpts.map(
    () => null
  );
  let pending = excerpts
    .map((evidence, index) => ({ evidence, index }))
    .filter((entry) => normalizeEvidenceText(entry.evidence));
  if (!pending.length) return anchors;

  const response = await fetch(pdfUrl);
  const data = await response.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data }).promise;

  try {
    for (
      let pageNum = 1;
      pageNum <= pdf.numPages && pending.length > 0;
      pageNum += 1
    ) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const pieces = (content.items as RawTextItem[])
        .map((item) => toPiece(item, viewport.transform as number[]))
        .filter((piece): piece is PdfTextPiece => piece !== null);

      pending = pending.filter((entry) => {
        const rect = locateAnchorRect(
          pieces,
          viewport.width,
          viewport.height,
          entry.evidence
        );
        if (!rect) return true;
        anchors[entry.index] = { page: pageNum, rect };
        return false;
      });
    }
    return anchors;
  } finally {
    void pdf.destroy();
  }
}
