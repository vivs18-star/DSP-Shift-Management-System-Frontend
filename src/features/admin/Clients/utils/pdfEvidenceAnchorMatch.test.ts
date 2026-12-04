import { describe, expect, it } from 'vitest';

import {
  locateAnchorRect,
  normalizeEvidenceText,
  type PdfTextPiece
} from './pdfEvidenceAnchorMatch';

const PAGE_WIDTH = 600;
const PAGE_HEIGHT = 800;

const piece = (
  text: string,
  left: number,
  top: number,
  right: number,
  bottom: number
): PdfTextPiece => ({ text, left, top, right, bottom });

const pieces: PdfTextPiece[] = [
  piece('Support Needs', 60, 100, 200, 116),
  piece('Offer water every four hours', 60, 140, 320, 156),
  piece('and record intake in the shift note.', 60, 160, 380, 176)
];

describe('normalizeEvidenceText', () => {
  it('collapses whitespace and lowercases', () => {
    expect(normalizeEvidenceText('  Offer\nWATER   every\tday ')).toBe(
      'offer water every day'
    );
  });

  it('returns an empty string for blank input', () => {
    expect(normalizeEvidenceText('   \n ')).toBe('');
  });
});

describe('locateAnchorRect', () => {
  it('returns the bounding box of a match spanning multiple text runs', () => {
    const rect = locateAnchorRect(
      pieces,
      PAGE_WIDTH,
      PAGE_HEIGHT,
      'Offer water every four hours and record intake in the shift note.'
    );

    expect(rect).not.toBeNull();
    expect(rect!.x).toBeCloseTo(60 / PAGE_WIDTH - 0.006, 5);
    expect(rect!.y).toBeCloseTo(140 / PAGE_HEIGHT - 0.006, 5);
    expect(rect!.x + rect!.width).toBeGreaterThanOrEqual(380 / PAGE_WIDTH);
    expect(rect!.y + rect!.height).toBeGreaterThanOrEqual(176 / PAGE_HEIGHT);
  });

  it('matches despite differing whitespace and casing', () => {
    const rect = locateAnchorRect(
      pieces,
      PAGE_WIDTH,
      PAGE_HEIGHT,
      'offer   WATER\nevery four hours'
    );

    expect(rect).not.toBeNull();
    expect(rect!.y).toBeCloseTo(140 / PAGE_HEIGHT - 0.006, 5);
  });

  it('falls back to an excerpt prefix when the tail does not match', () => {
    const rect = locateAnchorRect(
      pieces,
      PAGE_WIDTH,
      PAGE_HEIGHT,
      'Offer water every four hours as tolerated by the individual each day'
    );

    expect(rect).not.toBeNull();
    expect(rect!.y).toBeCloseTo(140 / PAGE_HEIGHT - 0.006, 5);
  });

  it('returns null when the evidence is absent', () => {
    expect(
      locateAnchorRect(
        pieces,
        PAGE_WIDTH,
        PAGE_HEIGHT,
        'Administer medication before every meal without exception'
      )
    ).toBeNull();
  });

  it('returns null for blank evidence, empty pages, or unknown page size', () => {
    expect(locateAnchorRect(pieces, PAGE_WIDTH, PAGE_HEIGHT, '  ')).toBeNull();
    expect(
      locateAnchorRect([], PAGE_WIDTH, PAGE_HEIGHT, 'offer water')
    ).toBeNull();
    expect(
      locateAnchorRect(pieces, 0, 0, 'offer water every four hours')
    ).toBeNull();
  });

  it('clamps the rect inside the page bounds', () => {
    const rect = locateAnchorRect(
      [piece('Offer water every four hours', 0, 0, PAGE_WIDTH, PAGE_HEIGHT)],
      PAGE_WIDTH,
      PAGE_HEIGHT,
      'Offer water every four hours'
    );

    expect(rect).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});
