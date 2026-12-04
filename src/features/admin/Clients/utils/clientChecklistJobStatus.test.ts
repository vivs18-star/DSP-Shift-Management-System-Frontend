import { describe, expect, it } from 'vitest';

import {
  checklistJobProgressPercent,
  checklistJobStatusKey
} from './clientChecklistJobStatus';

const job = (
  status: 'queued' | 'extracting' | 'generating' | 'completed' | 'failed',
  processedPages = 0,
  totalPages = 0
) => ({ status, processedPages, totalPages });

describe('checklistJobStatusKey', () => {
  it('uses the page-count label only while OCR pages are known', () => {
    expect(checklistJobStatusKey(job('extracting', 3, 12))).toBe(
      'checklistGenerator.jobStatus.extractingPages'
    );
    expect(checklistJobStatusKey(job('extracting'))).toBe(
      'checklistGenerator.jobStatus.extracting'
    );
  });

  it('maps other stages directly', () => {
    expect(checklistJobStatusKey(job('generating'))).toBe(
      'checklistGenerator.jobStatus.generating'
    );
    expect(checklistJobStatusKey(job('failed'))).toBe(
      'checklistGenerator.jobStatus.failed'
    );
  });
});

describe('checklistJobProgressPercent', () => {
  it('reports OCR page progress', () => {
    expect(checklistJobProgressPercent(job('extracting', 3, 12))).toBe(25);
    expect(checklistJobProgressPercent(job('extracting', 20, 12))).toBe(100);
  });

  it('has no percentage outside OCR or without a page count', () => {
    expect(checklistJobProgressPercent(job('extracting'))).toBeNull();
    expect(checklistJobProgressPercent(job('generating', 12, 12))).toBeNull();
  });
});
